import {
  ChatAttachment,
  detectAttachmentKind,
  isTextPreviewable,
} from '../utils/chatPayloads';
import { supabaseAuth } from './supabase';

const STORAGE_MAX_BYTES = 50 * 1024 * 1024; // 50 MB on Cloudflare R2 (zero egress)
let r2UnavailableWarningLogged = false;
let r2PutErrorWarningLogged = false;

export type R2UploadCategory =
  | 'chat'
  | 'avatar'
  | 'banner'
  | 'pulse'
  | 'story'
  | 'server';

export function dataUrlToFile(dataUrl: string, baseName: string): File {
  const [header = '', b64 = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
  const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'webp';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], `${baseName}.${ext}`, { type: mime });
}

async function compressStaticImageIfNeeded(file: File): Promise<Blob> {
  const mime = file.type.toLowerCase();
  if (
    mime === 'image/gif' ||
    mime === 'image/svg+xml' ||
    file.size <= 450 * 1024
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1440;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size < file.size) {
            resolve(blob);
          } else {
            resolve(file);
          }
        },
        'image/webp',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

async function uploadToCloudflareR2Strict(
  body: Blob,
  filename: string,
  contentType: string,
  category: R2UploadCategory
): Promise<string> {
  const session = await supabaseAuth.ensureFreshSession();
  if (!session?.access_token) {
    throw new Error('Please sign in again before uploading.');
  }

  let presignRes: Response;
  try {
    presignRes = await fetch('/api/r2/presign', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        filename,
        contentType: contentType || 'application/octet-stream',
        size: body.size,
        category,
      }),
    });
  } catch {
    throw new Error(
      'Unable to reach Cloudflare R2 upload service. Check your connection and try again.'
    );
  }

  if (!presignRes.ok) {
    if (presignRes.status === 503 && !r2UnavailableWarningLogged) {
      r2UnavailableWarningLogged = true;
      console.warn(
        'Cloudflare R2 is not configured on the server. Supabase Storage and inline DB fallbacks are disabled to prevent Supabase egress.'
      );
    }
    const errText = await presignRes
      .json()
      .then((d: { error?: string }) => d?.error || '')
      .catch(() => '');
    throw new Error(
      errText ||
        (presignRes.status === 503
          ? 'Cloudflare R2 storage is not configured on the server yet.'
          : `Cloudflare R2 upload could not start (${presignRes.status}).`)
    );
  }

  const presign = (await presignRes.json()) as {
    uploadUrl?: string;
    publicUrl?: string;
    contentType?: string;
  };
  if (!presign.uploadUrl || !presign.publicUrl) {
    throw new Error('Cloudflare R2 returned an invalid upload URL.');
  }

  let putRes: Response;
  try {
    putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type':
          presign.contentType || contentType || 'application/octet-stream',
      },
      body,
    });
  } catch {
    if (!r2PutErrorWarningLogged) {
      r2PutErrorWarningLogged = true;
      console.warn(
        'Cloudflare R2 direct upload failed. Check your R2 CORS policy and R2_PUBLIC_URL.'
      );
    }
    throw new Error(
      'Cloudflare R2 upload could not complete. Check your R2 CORS policy and public URL.'
    );
  }

  if (!putRes.ok) {
    if (!r2PutErrorWarningLogged) {
      r2PutErrorWarningLogged = true;
      console.warn(
        `Cloudflare R2 upload failed (${putRes.status}). Check your R2 CORS policy for PUT requests.`
      );
    }
    throw new Error(
      `Cloudflare R2 upload failed (${putRes.status}). Check R2 CORS settings for PUT requests.`
    );
  }

  return presign.publicUrl;
}

/**
 * Upload chat attachments strictly to Cloudflare R2 (zero Supabase egress).
 * Never falls back to Supabase Storage or inline Base64 database rows.
 */
export async function uploadChatFile(
  file: File,
  _selfUid: string
): Promise<ChatAttachment> {
  if (file.size > STORAGE_MAX_BYTES) {
    throw new Error(`"${file.name}" exceeds the 50 MB upload limit.`);
  }

  const kind = detectAttachmentKind(file.name, file.type);
  let previewText: string | undefined;

  if (isTextPreviewable(file.name, file.type) && file.size <= 512 * 1024) {
    try {
      const rawText = await file.text();
      if (rawText.trim()) {
        previewText = rawText.slice(0, 4000);
      }
    } catch {
      // Ignore text preview extraction error
    }
  }

  // Always compress large static images before uploading to save storage and bandwidth
  let preparedBlob: Blob = file;
  let preparedName = file.name;
  let preparedMime = file.type || 'application/octet-stream';
  if (kind === 'image') {
    const compressed = await compressStaticImageIfNeeded(file);
    if (compressed !== file) {
      preparedBlob = compressed;
      preparedMime = compressed.type || 'image/webp';
      preparedName = file.name.replace(/\.[^.]+$/, '') + '.webp';
    }
  }

  const r2Url = await uploadToCloudflareR2Strict(
    preparedBlob,
    preparedName,
    preparedMime,
    'chat'
  );

  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    mime: preparedMime,
    size: preparedBlob.size,
    kind,
    url: r2Url,
    previewText,
  };
}

/**
 * Upload Pulse Reels/post/story media strictly to Cloudflare R2 (zero egress).
 * Never falls back to Supabase Storage or inline Base64 database rows.
 */
export async function uploadPulseMediaToR2(
  file: File,
  category: 'pulse' | 'story' = 'pulse'
): Promise<string> {
  const mime = file.type.toLowerCase();
  const isMedia =
    mime.startsWith('image/') ||
    mime.startsWith('video/') ||
    /\.(png|jpe?g|gif|webp|avif|bmp|mp4|webm|mov|m4v)$/i.test(file.name);
  if (!isMedia) {
    throw new Error('Please choose a valid image, GIF, or video file.');
  }
  if (file.size > STORAGE_MAX_BYTES) {
    throw new Error(`"${file.name}" exceeds the 50 MB upload limit.`);
  }

  let preparedBlob: Blob = file;
  let preparedName = file.name;
  let preparedMime = file.type || 'application/octet-stream';

  if (mime.startsWith('image/') && mime !== 'image/gif') {
    const compressed = await compressStaticImageIfNeeded(file);
    if (compressed !== file) {
      preparedBlob = compressed;
      preparedMime = compressed.type || 'image/webp';
      preparedName = file.name.replace(/\.[^.]+$/, '') + '.webp';
    }
  }

  return uploadToCloudflareR2Strict(
    preparedBlob,
    preparedName,
    preparedMime,
    category
  );
}

/**
 * Upload 3D Villa Cinema video or 3D Speaker audio file to Cloudflare R2
 * so every peer in the room can watch/listen with full seek & spatial audio.
 */
export async function uploadWorldMediaToR2(file: File): Promise<string> {
  if (file.size > STORAGE_MAX_BYTES) {
    throw new Error(`"${file.name}" exceeds the 50 MB shared upload limit.`);
  }
  return uploadToCloudflareR2Strict(
    file,
    file.name,
    file.type || 'application/octet-stream',
    'chat'
  );
}

async function compressProfileImage(
  file: File,
  kind: 'avatar' | 'banner' | 'server'
): Promise<Blob> {
  const mime = file.type.toLowerCase();
  if (mime === 'image/gif' || mime === 'image/svg+xml') {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = kind === 'banner' ? 960 : 256;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            resolve(file);
          }
        },
        'image/webp',
        kind === 'banner' ? 0.78 : 0.8
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

/**
 * Upload avatar, profile banner, or server icon strictly to Cloudflare R2.
 * Never falls back to Supabase Storage or inline Base64 database rows.
 */
export async function uploadProfileMedia(
  file: File,
  _selfUid: string,
  kind: 'avatar' | 'banner' | 'server'
): Promise<string> {
  const isImage =
    file.type.toLowerCase().startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(file.name);
  if (!isImage) {
    throw new Error('Please choose an image or GIF file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(`"${file.name}" exceeds the 25 MB image limit.`);
  }

  const preparedProfileBlob = await compressProfileImage(file, kind);
  const preparedProfileMime =
    preparedProfileBlob.type || file.type || 'image/webp';
  const preparedProfileName =
    preparedProfileBlob !== file
      ? file.name.replace(/\.[^.]+$/, '') + '.webp'
      : file.name;

  return uploadToCloudflareR2Strict(
    preparedProfileBlob,
    preparedProfileName,
    preparedProfileMime,
    kind
  );
}

export async function downloadAttachmentFile(att: ChatAttachment): Promise<void> {
  if (att.url.startsWith('data:')) {
    const a = document.createElement('a');
    a.href = att.url;
    a.download = att.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  try {
    const isProxied =
      /^https:\/\/([a-z0-9-]+\.)?(giphy\.(com|io)|tenor\.com)\//i.test(att.url);
    const primaryUrl = isProxied
      ? `/api/giphy/media?url=${encodeURIComponent(att.url)}`
      : att.url;
    let res = await fetch(primaryUrl);
    if (!res.ok && isProxied) {
      res = await fetch(att.url);
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = att.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    const a = document.createElement('a');
    a.href = att.url;
    a.download = att.name;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}
