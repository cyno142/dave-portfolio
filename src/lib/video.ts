export type VideoKind = 'youtube' | 'vimeo' | 'direct' | 'none' | 'unknown';

export interface ParsedVideo {
  kind: VideoKind;
  src: string;
  embedUrl?: string;
  youtubeId?: string;
  suggestedThumbnail?: string;
}

const STATIC_VIDEO_PATH_RE =
  /^\/videos\/([a-zA-Z0-9_\-]+\/)*[a-zA-Z0-9_\-]+\.(mp4|webm|mov|m4v|ogv)$/;
const AISTUDIO_VIDEO_PATH_RE =
  /^\/assets\/aistudio\/[a-zA-Z0-9_\-]+\.(mp4|webm|mov|m4v|ogv)$/;
const STATIC_THUMB_PATH_RE =
  /^\/videos\/([a-zA-Z0-9_\-]+\/)*[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/;
const AISTUDIO_THUMB_PATH_RE =
  /^\/assets\/aistudio\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/;
const SRC_ASSETS_THUMB_PATH_RE =
  /^\/src\/assets\/images\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/;
const YOUTUBE_ID_RE =
  /(?:youtu\.be\/|youtube\.com\/(?:embed\/|shorts\/|live\/|watch\?(?:[^#]*&)?v=)|youtube-nocookie\.com\/embed\/)([a-zA-Z0-9_-]{11})/i;

export function isValidOptionalHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/\s/.test(trimmed)) return false;
  return /^https?:\/\/[^\s]+$/i.test(trimmed);
}

export function isValidOptionalVideoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.includes('..')) return false;
  if (STATIC_VIDEO_PATH_RE.test(trimmed) || AISTUDIO_VIDEO_PATH_RE.test(trimmed)) {
    return true;
  }
  return isValidOptionalHttpUrl(trimmed);
}

export function isValidOptionalThumbUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.includes('..')) return false;
  if (
    SRC_ASSETS_THUMB_PATH_RE.test(trimmed) ||
    AISTUDIO_THUMB_PATH_RE.test(trimmed) ||
    STATIC_THUMB_PATH_RE.test(trimmed)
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

  if (STATIC_VIDEO_PATH_RE.test(url) || AISTUDIO_VIDEO_PATH_RE.test(url)) {
    return { kind: 'direct', src: url };
  }

  if (!isValidOptionalHttpUrl(url)) {
    return { kind: 'unknown', src: url };
  }

  // YouTube (standard, unlisted, share links, Shorts, live, and embed URLs)
  const ytMatch = url.match(YOUTUBE_ID_RE);
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      kind: 'youtube',
      src: url,
      youtubeId: id,
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1`,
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

  // Fallback direct attempt for HTTPS CDN URLs without file extension
  return { kind: 'direct', src: url };
}

/**
 * Normalizes a pasted video path or URL before persisting to Firestore.
 * YouTube / Unlisted YouTube / Shorts URLs are converted to /embed/VIDEO_ID.
 */
export function normalizeVideoUrlForSave(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const parsed = parseVideoUrl(trimmed);
  if (parsed.kind === 'youtube' && parsed.youtubeId) {
    return `https://www.youtube.com/embed/${parsed.youtubeId}`;
  }
  return trimmed;
}
