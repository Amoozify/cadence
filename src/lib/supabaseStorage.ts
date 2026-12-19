import {
  ChatAttachment,
  detectAttachmentKind,
  isTextPreviewable,
} from '../utils/chatPayloads';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

const BUCKET_NAME = 'cadence-uploads';
const INLINE_FALLBACK_MAX_BYTES = 1.5 * 1024 * 1024; // 1.5 MB safety limit when Storage bucket is not created yet
const STORAGE_MAX_BYTES = 50 * 1024 * 1024; // 50 MB when R2 or Supabase Storage is active
let storageBucketWarningLogged = false;
let r2UnavailableWarningLogged = false;
let r2PutErrorWarningLogged = false;

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

async function compressStaticImageIfNeeded(file: File): Promise<Blob> {
  const mime = file.type.toLowerCase();
  if (
    mime === 'image/gif' ||
    mime === 'image/svg+xml' ||
    file.size <= 550 * 1024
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
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function sanitizeFilename(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  return clean.slice(-80) || 'file';
}

async function tryUploadToCloudflareR2Detailed(
  body: Blob,
  filename: string,
  contentType: string,
  category: 'chat' | 'avatar' | 'banner' | 'pulse'
): Promise<{ url: string | null; error?: string }> {
  const session = await supabaseAuth.ensureFreshSession();
  if (!session?.access_token) {
    return { url: null, error: 'Please sign in again before uploading.' };
  }

  try {
    const presignRes = await fetch('/api/r2/presign', {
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

    if (!presignRes.ok) {
      if (presignRes.status === 503 && !r2UnavailableWarningLogged) {
        r2UnavailableWarningLogged = true;
        console.warn(
          'Cloudflare R2 is not configured on the server; falling back to Supabase Storage.'
        );
      }
      return {
        url: null,
        error:
          presignRes.status === 503
            ? 'Cloudflare R2 storage is not configured on the server yet.'
            : `Cloudflare R2 upload could not start (${presignRes.status}).`,
      };
    }

    const presign = (await presignRes.json()) as {
      uploadUrl?: string;
      publicUrl?: string;
      contentType?: string;
    };
    if (!presign.uploadUrl || !presign.publicUrl) {
      return { url: null, error: 'Cloudflare R2 returned an invalid upload URL.' };
    }

    const putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type':
          presign.contentType || contentType || 'application/octet-stream',
      },
      body,
    });

    if (!putRes.ok) {
      if (!r2PutErrorWarningLogged) {
        r2PutErrorWarningLogged = true;
        console.warn(
          `Cloudflare R2 upload failed (${putRes.status}). Check your R2 CORS policy for PUT requests.`
        );
      }
      return {
        url: null,
        error: `Cloudflare R2 upload failed (${putRes.status}). Check R2 CORS settings for PUT requests.`,
      };
    }

    return { url: presign.publicUrl };
  } catch {
    if (!r2PutErrorWarningLogged) {
      r2PutErrorWarningLogged = true;
      console.warn(
        'Cloudflare R2 direct upload could not complete. Check your R2 CORS policy and R2_PUBLIC_URL.'
      );
    }
    return {
      url: null,
      error:
        'Cloudflare R2 upload could not complete. Check your R2 CORS policy and public URL.',
    };
  }
}

async function tryUploadToCloudflareR2(
  body: Blob,
  filename: string,
  contentType: string,
  category: 'chat' | 'avatar' | 'banner' | 'pulse'
): Promise<string | null> {
  const result = await tryUploadToCloudflareR2Detailed(
    body,
    filename,
    contentType,
    category
  );
  return result.url;
}

async function tryUploadToSupabaseStorage(
  file: File,
  selfUid: string
): Promise<string | null> {
  const session = await supabaseAuth.ensureFreshSession();
  if (!session?.access_token) return null;

  const safeName = sanitizeFilename(file.name);
  const objectPath = `${encodeURIComponent(selfUid)}/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}_${safeName}`;

  try {
    const res = await fetch(
      `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${objectPath}`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': file.type || 'application/octet-stream',
          'x-upsert': 'true',
        },
        body: file,
      }
    );

    if (!res.ok) {
      if (!storageBucketWarningLogged) {
        storageBucketWarningLogged = true;
        console.warn(
          `Supabase Storage upload to "${BUCKET_NAME}" failed (${res.status}). Run supabase/schema.sql in Supabase SQL Editor to avoid inline DB egress.`
        );
      }
      return null;
    }

    return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${objectPath}`;
  } catch {
    return null;
  }
}

export async function uploadChatFile(
  file: File,
  selfUid: string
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

  // Compress large static images first to save storage and bandwidth across all tiers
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

  // Tier 1: Try Cloudflare R2 (zero egress, up to 50 MB)
  const r2Url = await tryUploadToCloudflareR2(
    preparedBlob,
    preparedName,
    preparedMime,
    'chat'
  );
  if (r2Url) {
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

  // Tier 2: Try Supabase Storage bucket (supports up to 50 MB for videos/files)
  const storageUrl = await tryUploadToSupabaseStorage(file, selfUid);
  if (storageUrl) {
    return {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      mime: file.type || 'application/octet-stream',
      size: file.size,
      kind,
      url: storageUrl,
      previewText,
    };
  }

  // Tier 3: Zero-setup fallback (preserve GIF/video/audio/any file up to 1.5 MB)
  const blobToEncode: Blob = preparedBlob;

  if (blobToEncode.size > INLINE_FALLBACK_MAX_BYTES) {
    throw new Error(
      `"${file.name}" is over 1.5 MB. Re-run supabase/schema.sql in Supabase SQL Editor to enable 50 MB Storage uploads.`
    );
  }

  const dataUrl = await readFileAsDataUrl(blobToEncode);
  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    mime: blobToEncode.type || file.type || 'application/octet-stream',
    size: file.size,
    kind,
    url: dataUrl,
    previewText,
  };
}

/**
 * Upload Pulse Reels/post media strictly to Cloudflare R2 (zero egress).
 * Never falls back to Supabase Storage or inline Base64 database rows.
 */
export async function uploadPulseMediaToR2(file: File): Promise<string> {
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

  const result = await tryUploadToCloudflareR2Detailed(
    preparedBlob,
    preparedName,
    preparedMime,
    'pulse'
  );
  if (!result.url) {
    throw new Error(
      result.error ||
        'Pulse media must be uploaded to Cloudflare R2. Please verify your R2 settings.'
    );
  }
  return result.url;
}

async function compressProfileImage(
  file: File,
  kind: 'avatar' | 'banner'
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
      const maxDim = kind === 'avatar' ? 256 : 960;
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
        kind === 'avatar' ? 0.8 : 0.78
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export async function uploadProfileMedia(
  file: File,
  selfUid: string,
  kind: 'avatar' | 'banner'
): Promise<string> {
  const isImage =
    file.type.toLowerCase().startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(file.name);
  if (!isImage) {
    throw new Error('Please choose an image or GIF file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(`"${file.name}" exceeds the 25 MB profile image limit.`);
  }

  const preparedProfileBlob = await compressProfileImage(file, kind);
  const preparedProfileMime =
    preparedProfileBlob.type || file.type || 'image/webp';
  const preparedProfileName =
    preparedProfileBlob !== file
      ? file.name.replace(/\.[^.]+$/, '') + '.webp'
      : file.name;

  // Tier 1: Try Cloudflare R2 (zero egress)
  const r2Url = await tryUploadToCloudflareR2(
    preparedProfileBlob,
    preparedProfileName,
    preparedProfileMime,
    kind
  );
  if (r2Url) {
    return r2Url;
  }

  // Tier 2: Fallback to Supabase Storage
  const storageUrl = await tryUploadToSupabaseStorage(file, selfUid);
  if (storageUrl) {
    return storageUrl;
  }

  // Tier 3: Inline fallback
  const blobToEncode = preparedProfileBlob;
  if (blobToEncode.size > INLINE_FALLBACK_MAX_BYTES) {
    throw new Error(
      `"${file.name}" is too large (${Math.round(
        blobToEncode.size / 1024 / 1024
      )} MB). Choose a smaller file or enable the cadence-uploads Storage bucket.`
    );
  }

  return readFileAsDataUrl(blobToEncode);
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
