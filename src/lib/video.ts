export type VideoKind = 'youtube' | 'vimeo' | 'direct' | 'local' | 'none' | 'unknown';

export interface ParsedVideo {
  kind: VideoKind;
  src: string;
  embedUrl?: string;
  suggestedThumbnail?: string;
}

export function isValidOptionalHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/\s/.test(trimmed)) return false;
  return /^https?:\/\/[^\s]+$/i.test(trimmed);
}

export function isValidOptionalVideoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^\/assets\/aistudio\/[a-zA-Z0-9_\-]+\.(mp4|webm|mov|m4v|ogv)$/.test(trimmed)) {
    return true;
  }
  return isValidOptionalHttpUrl(trimmed);
}

export function isValidOptionalThumbUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (
    /^\/src\/assets\/images\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(trimmed) ||
    /^\/assets\/aistudio\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)
  ) {
    return true;
  }
  return isValidOptionalHttpUrl(trimmed);
}

export function isValidOptionalContactLink(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/\s/.test(trimmed)) return false;
  return (
    /^https?:\/\/[^\s]+$/i.test(trimmed) ||
    /^mailto:[^\s]+$/i.test(trimmed) ||
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)
  );
}

export function resolveContactHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)) return trimmed;
  return `mailto:${trimmed}`;
}

export function parseVideoUrl(rawUrl: string): ParsedVideo {
  const url = rawUrl.trim();
  if (!url) return { kind: 'none', src: '' };

  if (url.startsWith('blob:')) {
    return { kind: 'local', src: url };
  }

  if (/^\/assets\/aistudio\/[a-zA-Z0-9_\-]+\.(mp4|webm|mov|m4v|ogv)$/.test(url)) {
    return { kind: 'direct', src: url };
  }

  if (!isValidOptionalHttpUrl(url)) {
    return { kind: 'unknown', src: url };
  }

  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      kind: 'youtube',
      src: url,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
      suggestedThumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d+)/);
  if (vimeoMatch) {
    const id = vimeoMatch[1];
    return {
      kind: 'vimeo',
      src: url,
      embedUrl: `https://player.vimeo.com/video/${id}?title=0&byline=0&portrait=0`,
    };
  }

  // Direct video files
  if (/\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(url)) {
    return { kind: 'direct', src: url };
  }

  // Fallback direct attempt for CDN URLs without extension
  return { kind: 'direct', src: url };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Extracts a black-and-white frame thumbnail and duration from a local video file.
 */
export async function extractVideoMeta(
  file: File
): Promise<{ duration: string; thumbnailBlob?: Blob }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (duration: string, thumbnailBlob?: Blob) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve({ duration, thumbnailBlob });
    };

    const timeout = window.setTimeout(() => finish('00:00'), 4500);

    video.onloadedmetadata = () => {
      const targetTime = Math.min(0.8, Math.max(0, (video.duration || 0) * 0.15));
      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timeout);
        finish(formatSeconds(video.duration));
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      const durationStr = formatSeconds(video.duration);
      try {
        const w = Math.min(640, video.videoWidth || 640);
        const h = Math.round(w * ((video.videoHeight || 480) / (video.videoWidth || 640)));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(durationStr);
          return;
        }
        ctx.filter = 'grayscale(100%) contrast(1.08)';
        ctx.drawImage(video, 0, 0, w, h);
        canvas.toBlob(
          (blob) => finish(durationStr, blob ?? undefined),
          'image/jpeg',
          0.78
        );
      } catch {
        finish(durationStr);
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish('00:00');
    };

    video.src = url;
  });
}
