import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ANIMATION_CATEGORIES, FIELD_LIMITS } from '../lib/constants';
import {
  isValidOptionalThumbUrl,
  isValidOptionalVideoUrl,
  normalizeVideoUrlForSave,
  parseVideoUrl,
} from '../lib/video';
import type { AnimationCategory, AnimationWork } from '../types';

export interface CloudAnimationPayload {
  id?: string;
  title: string;
  category: AnimationCategory;
  description: string;
  year: number;
  duration: string;
  fps: string;
  software: string;
  videoUrl: string;
  thumbnailUrl: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
}

interface AddWorkModalProps {
  open: boolean;
  editingWork: AnimationWork | null;
  isAdmin: boolean;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onSaveCloud: (payload: CloudAnimationPayload) => Promise<void>;
  nextSortOrder: number;
}

function formatSaveError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      const target = parsed.path ? ` (${parsed.path})` : '';
      return `Could not save to Firestore${target}: ${parsed.error}`;
    }
  } catch {
    // Plain error message
  }
  return raw;
}

export function AddWorkModal({
  open,
  editingWork,
  isAdmin,
  isSignedIn,
  onSignIn,
  onClose,
  onSaveCloud,
  nextSortOrder,
}: AddWorkModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnimationCategory>('2D Shorts');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [duration, setDuration] = useState('');
  const [fps, setFps] = useState('12 fps on 2s');
  const [software, setSoftware] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [featured, setFeatured] = useState(false);
  const [published, setPublished] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingWork) {
      setTitle(editingWork.title);
      setCategory(editingWork.category);
      setDescription(editingWork.description);
      setYear(editingWork.year);
      setDuration(editingWork.duration);
      setFps(editingWork.fps);
      setSoftware(editingWork.software);
      setVideoUrl(editingWork.videoUrl);
      setThumbnailUrl(editingWork.thumbnailUrl || '');
      setFeatured(editingWork.featured);
      setPublished(editingWork.published);
    } else {
      setTitle('');
      setCategory('2D Shorts');
      setDescription('');
      setYear(new Date().getFullYear());
      setDuration('');
      setFps('12 fps on 2s');
      setSoftware('');
      setVideoUrl('');
      setThumbnailUrl('');
      setFeatured(false);
      setPublished(true);
    }
  }, [open, editingWork]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const parsedPreview = parseVideoUrl(videoUrl);
  const normalizedVideoUrl = normalizeVideoUrlForSave(videoUrl);

  const handleVideoUrlChange = (val: string) => {
    setVideoUrl(val);
    const parsed = parseVideoUrl(val);
    if (parsed.suggestedThumbnail && !thumbnailUrl.trim()) {
      setThumbnailUrl(parsed.suggestedThumbnail);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isAdmin) {
      setError('Sign in with the verified portfolio owner account (royalblaq5@gmail.com) to save animations to Firestore.');
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Give your animation a title.');
      return;
    }
    if (cleanTitle.length > FIELD_LIMITS.titleMax) {
      setError(`Title must be ${FIELD_LIMITS.titleMax} characters or fewer.`);
      return;
    }
    if (description.trim().length > FIELD_LIMITS.descriptionMax) {
      setError(`Notes must be ${FIELD_LIMITS.descriptionMax} characters or fewer.`);
      return;
    }
    const cleanYear = Math.round(Number(year));
    if (!Number.isFinite(cleanYear) || cleanYear < FIELD_LIMITS.yearMin || cleanYear > FIELD_LIMITS.yearMax) {
      setError(`Year must be between ${FIELD_LIMITS.yearMin} and ${FIELD_LIMITS.yearMax}.`);
      return;
    }

    const rawVideoUrl = videoUrl.trim();
    if (!rawVideoUrl) {
      setError('Enter a static repo video path (e.g. /videos/run-cycle.mp4), YouTube URL, or direct HTTPS .mp4 link.');
      return;
    }
    if (!isValidOptionalVideoUrl(rawVideoUrl)) {
      setError('Video Path or URL must be a /videos/... path (like /videos/run-cycle.mp4) or a valid https:// / http:// link.');
      return;
    }

    const cleanVideoUrl = normalizeVideoUrlForSave(rawVideoUrl);
    if (cleanVideoUrl.length > FIELD_LIMITS.urlMax) {
      setError(`Video Path or URL must be ${FIELD_LIMITS.urlMax} characters or fewer.`);
      return;
    }

    const cleanThumbUrl = thumbnailUrl.trim();
    if (cleanThumbUrl && !isValidOptionalThumbUrl(cleanThumbUrl)) {
      setError('Cover image URL must start with https://, http://, or use a valid static path under /videos/ or /assets/aistudio/.');
      return;
    }
    if (cleanThumbUrl.length > FIELD_LIMITS.urlMax) {
      setError(`Cover image URL must be ${FIELD_LIMITS.urlMax} characters or fewer.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSaveCloud({
        id: editingWork?.id,
        title: cleanTitle,
        category,
        description: description.trim(),
        year: cleanYear,
        duration: duration.trim().slice(0, FIELD_LIMITS.durationMax),
        fps: fps.trim().slice(0, FIELD_LIMITS.fpsMax),
        software: software.trim().slice(0, FIELD_LIMITS.softwareMax),
        videoUrl: cleanVideoUrl,
        thumbnailUrl: cleanThumbUrl,
        featured,
        published,
        sortOrder: editingWork ? editingWork.sortOrder : nextSortOrder,
      });
      onClose();
    } catch (err) {
      setError(formatSaveError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingWork ? 'Edit animation' : 'Add animation'}
      className="fixed inset-0 z-50 bg-black/80 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sketch-panel w-full max-w-2xl my-6 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b-2 border-[#0a0a0a]">
          <h2 className="font-sketch text-2xl font-bold">
            {editingWork ? 'Edit Animation' : 'Add Animation'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 border-2 border-[#0a0a0a] bg-white hover:bg-[#f0f0f0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {!isAdmin && (
            <div className="border-2 border-[#0a0a0a] bg-[#f7f7f7] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-sm text-[#262626]">
                {isSignedIn
                  ? 'Only the verified owner account (royalblaq5@gmail.com) can save animations to Firestore.'
                  : 'Sign in with Google as royalblaq5@gmail.com to save animations to Firestore.'}
              </p>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => {
                    onSignIn().catch((err) => setError(formatSaveError(err)));
                  }}
                  className="sketch-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="work-video-url" className="block text-sm text-[#262626] mb-1">
                Video Path or URL
              </label>
              <input
                id="work-video-url"
                type="text"
                required
                value={videoUrl}
                onChange={(e) => handleVideoUrlChange(e.target.value)}
                placeholder="/videos/run-cycle.mp4 or https://youtu.be/... or https://.../clip.mp4"
                maxLength={FIELD_LIMITS.urlMax}
                className="sketch-input"
              />
              {videoUrl.trim() && parsedPreview.kind === 'youtube' && (
                <p className="mt-1.5 text-xs text-[#262626]">
                  YouTube link detected — will save as embed:{' '}
                  <span className="font-semibold break-all">{normalizedVideoUrl}</span>
                </p>
              )}
              {videoUrl.trim() && parsedPreview.kind === 'vimeo' && (
                <p className="mt-1.5 text-xs text-[#262626]">Vimeo embed detected.</p>
              )}
              {videoUrl.trim() && parsedPreview.kind === 'direct' && (
                <p className="mt-1.5 text-xs text-[#262626]">
                  Direct video path/URL detected — will play with HTML5 video controls.
                </p>
              )}
              {videoUrl.trim() && parsedPreview.kind === 'unknown' && (
                <p className="mt-1.5 text-xs text-[#0a0a0a] underline">
                  Enter a static repo path like /videos/run-cycle.mp4 or a valid https:// / http:// video URL.
                </p>
              )}
              <p className="mt-2 border-l-2 border-[#0a0a0a] pl-3 text-xs text-[#404040] leading-relaxed">
                Note: Raw <strong>.mp4</strong> files should be placed in <strong>public/videos/</strong> on GitHub first (then referenced as <strong>/videos/your-clip.mp4</strong>), or uploaded to an external host such as YouTube (including Unlisted YouTube / Shorts), Vimeo, or a direct HTTPS <strong>.mp4</strong> host before pasting the path or URL here.
              </p>
            </div>

            <div>
              <label htmlFor="work-thumb-url" className="block text-sm text-[#262626] mb-1">
                Cover image URL (optional — auto-fills for YouTube links)
              </label>
              <input
                id="work-thumb-url"
                type="text"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="https://... or /videos/run-cycle-poster.jpg (optional)"
                maxLength={FIELD_LIMITS.urlMax}
                className="sketch-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="work-title" className="block text-sm text-[#262626] mb-1">
                Title
              </label>
              <input
                id="work-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Alley Chase — Rough Animation"
                maxLength={FIELD_LIMITS.titleMax}
                className="sketch-input"
              />
            </div>

            <div>
              <label htmlFor="work-category" className="block text-sm text-[#262626] mb-1">
                Category
              </label>
              <select
                id="work-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AnimationCategory)}
                className="sketch-input bg-white"
              >
                {ANIMATION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="work-year" className="block text-sm text-[#262626] mb-1">
                Year
              </label>
              <input
                id="work-year"
                type="number"
                min={FIELD_LIMITS.yearMin}
                max={FIELD_LIMITS.yearMax}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="sketch-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="work-duration" className="block text-sm text-[#262626] mb-1">
                Duration
              </label>
              <input
                id="work-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="00:45"
                maxLength={FIELD_LIMITS.durationMax}
                className="sketch-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="work-fps" className="block text-sm text-[#262626] mb-1">
                Frame rate
              </label>
              <input
                id="work-fps"
                type="text"
                value={fps}
                onChange={(e) => setFps(e.target.value)}
                placeholder="12 fps on 2s"
                maxLength={FIELD_LIMITS.fpsMax}
                className="sketch-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="work-software" className="block text-sm text-[#262626] mb-1">
                Medium / Tools
              </label>
              <input
                id="work-software"
                type="text"
                value={software}
                onChange={(e) => setSoftware(e.target.value)}
                placeholder="Pencil, Paper, Rough Animator, TVPaint, Toon Boom…"
                maxLength={FIELD_LIMITS.softwareMax}
                className="sketch-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="work-description" className="block text-sm text-[#262626] mb-1">
                Notes / Credits
              </label>
              <textarea
                id="work-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short breakdown of timing, story context, or your role on the shot…"
                maxLength={FIELD_LIMITS.descriptionMax}
                className="sketch-input resize-y"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-base">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#0a0a0a]"
              />
              <span>Feature as lead card</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer text-base">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="w-4 h-4 accent-[#0a0a0a]"
              />
              <span>Visible to visitors</span>
            </label>
          </div>

          {error && (
            <p role="alert" className="border-2 border-[#0a0a0a] bg-[#f4f4f4] px-4 py-2.5 text-sm text-[#0a0a0a]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t-2 border-[#e5e5e5]">
            <button
              type="button"
              onClick={onClose}
              className="sketch-btn-secondary px-5 py-2 text-base cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !isAdmin}
              className="sketch-btn-primary px-6 py-2 text-base disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting
                ? 'Saving to Firestore…'
                : editingWork
                  ? 'Save changes'
                  : 'Publish animation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
