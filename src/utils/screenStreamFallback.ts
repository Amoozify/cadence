/**
 * Creates an animated simulated screen share stream using HTML5 Canvas.
 * Used as a fallback when browser permissions policy restricts navigator.mediaDevices.getDisplayMedia
 * inside embedded iframes or sandboxed environments.
 */
export function createSimulatedScreenStream(options?: {
  title?: string;
  authorName?: string;
}): MediaStream {
  if (typeof document === 'undefined') {
    return new MediaStream();
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  let frame = 0;
  let rafId: number | null = null;

  const title = options?.title || 'Voskchat Live Screen';
  const author = options?.authorName || 'Voskchat User';

  const draw = () => {
    if (!ctx) return;
    frame++;

    // Background gradient (Dark IDE / Game workspace theme)
    const bgGrad = ctx.createLinearGradient(0, 0, 1280, 720);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.5, '#1e1b4b');
    bgGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1280, 720);

    // Top Simulated Window Header
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 1280, 52);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.lineTo(1280, 52);
    ctx.stroke();

    // Window controls dots (macOS/Linux style)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(26, 26, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(46, 26, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(66, 26, 6, 0, Math.PI * 2);
    ctx.fill();

    // App header title
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px "JetBrains Mono", monospace, sans-serif';
    ctx.fillText(`🔴 ${title} — ${author}`, 92, 32);

    // Real-time clock in top right
    const now = new Date();
    const timeStr = now.toLocaleTimeString();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(`${timeStr} · 60 FPS`, 1120, 32);

    // Main Content: Animated Game / Audio Visualizer Workspace
    ctx.strokeStyle = '#312e81';
    ctx.lineWidth = 1;
    for (let x = 40; x < 1240; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 70);
      ctx.lineTo(x, 680);
      ctx.stroke();
    }
    for (let y = 70; y < 680; y += 40) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(1240, y);
      ctx.stroke();
    }

    // Glowing Central Hologram / Game Graphic
    const centerX = 640;
    const centerY = 370;
    const pulse = Math.sin(frame * 0.05) * 15;

    // Glowing radial backdrop
    const radGrad = ctx.createRadialGradient(
      centerX,
      centerY,
      10,
      centerX,
      centerY,
      220 + pulse
    );
    radGrad.addColorStop(0, 'rgba(99, 102, 241, 0.45)');
    radGrad.addColorStop(0.6, 'rgba(139, 92, 246, 0.15)');
    radGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 220 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating tech ring
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(frame * 0.015);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, 130 + pulse * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating tech ring
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(-frame * 0.02);
    ctx.strokeStyle = '#48e58b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([20, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Center badge
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LIVE', centerX, centerY + 8);
    ctx.textAlign = 'left';

    // Live Audio / Video Waveform Bar Visualizer at bottom
    const barCount = 48;
    const barWidth = 18;
    const startX = 180;
    const startY = 620;

    for (let i = 0; i < barCount; i++) {
      const freq = Math.sin(frame * 0.08 + i * 0.28);
      const height = Math.max(8, Math.abs(freq) * 70 + Math.sin(i * 1.2) * 15);
      const x = startX + i * (barWidth + 4);

      const barGrad = ctx.createLinearGradient(x, startY, x, startY - height);
      barGrad.addColorStop(0, '#48e58b');
      barGrad.addColorStop(0.5, '#38bdf8');
      barGrad.addColorStop(1, '#f43f5e');

      ctx.fillStyle = barGrad;
      ctx.fillRect(x, startY - height, barWidth, height);
    }

    // Status pill overlay at top
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(440, 75, 400, 36);
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(440, 75, 400, 36);

    ctx.fillStyle = '#48e58b';
    ctx.beginPath();
    ctx.arc(460, 93, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText('Voskchat HD Screen Broadcast Active', 476, 97);

    rafId = requestAnimationFrame(draw);
  };

  draw();

  const stream = canvas.captureStream ? canvas.captureStream(30) : new MediaStream();
  const track = stream.getVideoTracks()[0];
  if (track) {
    const origStop = track.stop.bind(track);
    track.stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      origStop();
    };
  }

  return stream;
}
