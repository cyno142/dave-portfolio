import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link2, Upload, X } from 'lucide-react';
import {
  ANIMATION_CATEGORIES,
  FIELD_LIMITS,
} from '../lib/constants';
import {
  extractVideoMeta,
  formatBytes,
  isValidOptionalThumbUrl,
  isValidOptionalVideoUrl,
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

export interface LocalVideoPayload {
  title: string;
  category: AnimationCategory;
  description: string;
  year: number;
  duration: string;
  fps: string;
  software: string;
  featured: boolean;
  file: File;
  thumbnailBlob?: Blob;
}

interface AddWorkModalProps {
  open: boolean;
  editingWork: AnimationWork | null;
  isAdmin: boolean;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onSaveCloud: (payload: CloudAnimationPayload) => Promise<void>;
  onSaveLocal: (payload: LocalVideoPayload) => Promise<void>;
  nextSortOrder: number;
}

export function AddWorkModal({
  open,
  editingWork,
  isAdmin,
  isSignedIn,
  onSignIn,
  onClose,
  onSaveCloud,
  onSaveLocal,
  nextSortOrder,
}: AddWorkModalProps) {
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnimationCategory>('2D Shorts');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [duration, setDuration] = useState('00:30');
  const [fps, setFps] = useState('12 fps on 2s');
  const [software, setSoftware] = useState('Pencil, Paper & TVPaint');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [featured, setFeatured] = useState(false);
  const [published, setPublished] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [fileThumbBlob, setFileThumbBlob] = useState<Blob | undefined>(undefined);
  const [fileThumbPreview, setFileThumbPreview] = useState<string>('');
  const [processingFile, setProcessingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingWork) {
      setMode('link');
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
      setFile(null);
      setFileThumbBlob(undefined);
    } else {
      setMode(isAdmin ? 'link' : 'file');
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
      setFile(null);
      setFileThumbBlob(undefined);
    }
  }, [open, editingWork, isAdmin]);

  useEffect(() => {
    if (!fileThumbBlob) {
      setFileThumbPreview('');
      return;
    }
    const url = URL.createObjectURL(fileThumbBlob);
    setFileThumbPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [fileThumbBlob]);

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

  const handleVideoUrlChange = (val: string) => {
    setVideoUrl(val);
    const parsed = parseVideoUrl(val);
    if (parsed.suggestedThumbnail && !thumbnailUrl.trim()) {
      setThumbnailUrl(parsed.suggestedThumbnail);
    }
  };

  const handleFilePicked = async (picked: File | null) => {
    setError('');
    if (!picked) {
      setFile(null);
      setFileThumbBlob(undefined);
      return;
    }
    if (!picked.type.startsWith('video/')) {
      setError('Please pick a video file (MP4, WebM, or MOV).');
      return;
    }
    if (picked.size > 250 * 1024 * 1024) {
      setError('Video file must be under 250 MB for browser preview storage.');
      return;
    }
    setFile(picked);
    if (!title.trim()) {
      const cleaned = picked.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleaned.slice(0, FIELD_LIMITS.titleMax));
    }
    setProcessingFile(true);
    try {
      const meta = await extractVideoMeta(picked);
      if (meta.duration && meta.duration !== '00:00') {
        setDuration(meta.duration);
      }
      setFileThumbBlob(meta.thumbnailBlob);
    } finally {
      setProcessingFile(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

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

    if (mode === 'file') {
      if (!file) {
        setError('Select an MP4, WebM, or MOV video file to upload.');
        return;
      }
      setSubmitting(true);
      try {
        await onSaveLocal({
          title: cleanTitle,
          category,
          description: description.trim(),
          year: cleanYear,
          duration: duration.trim().slice(0, FIELD_LIMITS.durationMax),
          fps: fps.trim().slice(0, FIELD_LIMITS.fpsMax),
          software: software.trim().slice(0, FIELD_LIMITS.softwareMax),
          featured,
          file,
          thumbnailBlob: fileThumbBlob,
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save video on this device.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!isAdmin) {
      setError('Sign in as Dave (portfolio owner) to publish shareable cloud video links.');
      return;
    }

    const cleanVideoUrl = videoUrl.trim();
    const cleanThumbUrl = thumbnailUrl.trim();
    if (cleanVideoUrl && !isValidOptionalVideoUrl(cleanVideoUrl)) {
      setError('Video link must start with https://, http://, or use a bundled /assets/aistudio/ video path.');
      return;
    }
    if (cleanThumbUrl && !isValidOptionalThumbUrl(cleanThumbUrl)) {
      setError('Thumbnail URL must start with https://, http://, or use a bundled image path.');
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
        videoUrl: cleanVideoUrl.slice(0, FIELD_LIMITS.urlMax),
        thumbnailUrl: cleanThumbUrl.slice(0, FIELD_LIMITS.urlMax),
        featured,
        published,
        sortOrder: editingWork ? editingWork.sortOrder : nextSortOrder,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save animation to portfolio.');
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
          {!editingWork && (
            <div className="grid grid-cols-2 border-2 border-[#0a0a0a]" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'link'}
                onClick={() => setMode('link')}
                className={`py-2.5 px-4 flex items-center justify-center gap-2 text-base whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'link'
                    ? 'bg-[#0a0a0a] text-white'
                    : 'bg-white text-[#0a0a0a] hover:bg-[#f5f5f5]'
                }`}
              >
                <Link2 className="w-4 h-4" />
                Video link (shareable)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'file'}
                onClick={() => setMode('file')}
                className={`py-2.5 px-4 flex items-center justify-center gap-2 text-base whitespace-nowrap cursor-pointer border-l-2 border-[#0a0a0a] transition-colors ${
                  mode === 'file'
                    ? 'bg-[#0a0a0a] text-white'
                    : 'bg-white text-[#0a0a0a] hover:bg-[#f5f5f5]'
                }`}
              >
                <Upload className="w-4 h-4" />
                Video file (this device)
              </button>
            </div>
          )}

          {mode === 'link' && !isAdmin && (
            <div className="border-2 border-[#0a0a0a] bg-[#f7f7f7] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-sm text-[#262626]">
                {isSignedIn
                  ? 'Only Dave’s owner account can publish online video links. You can still upload a video file to preview on this device.'
                  : 'Sign in with Dave’s Google account to save shareable links so anyone opening your portfolio link can watch them.'}
              </p>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => {
                    onSignIn().catch((err) =>
                      setError(err instanceof Error ? err.message : 'Sign-in failed.')
                    );
                  }}
                  className="sketch-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          )}

          {mode === 'file' && (
            <div className="space-y-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  handleFilePicked(dropped);
                }}
                className="border-2 border-dashed border-[#0a0a0a] bg-[#fafafa] p-6 text-center cursor-pointer hover:bg-[#f0f0f0] transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  className="hidden"
                  onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
                />
                <Upload className="w-7 h-7 mx-auto mb-2 stroke-[1.75]" />
                {file ? (
                  <div>
                    <p className="text-base font-bold text-[#0a0a0a]">{file.name}</p>
                    <p className="text-sm text-[#525252] tabular-nums">
                      {formatBytes(file.size)} · Click to swap file
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-base text-[#0a0a0a]">Drop an animation video or click to browse</p>
                    <p className="text-sm text-[#525252]">MP4, WebM, or MOV · up to 250 MB</p>
                  </div>
                )}
              </div>

              {processingFile && (
                <p className="text-sm text-[#525252]">Capturing monochrome preview frame…</p>
              )}

              {fileThumbPreview && (
                <div className="aspect-[16/9] max-h-40 w-full border-2 border-[#0a0a0a] overflow-hidden">
                  <img
                    src={fileThumbPreview}
                    alt="Captured video preview frame"
                    className="w-full h-full object-cover monochrome-art"
                  />
                </div>
              )}

              <p className="text-xs text-[#525252]">
                Saved in this browser only for fast screening. To share a video with people you send
                the link to, switch to the Video link tab and paste a YouTube, Vimeo, or direct MP4 URL.
              </p>
            </div>
          )}

          {mode === 'link' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="work-video-url" className="block text-sm text-[#262626] mb-1">
                  Video URL (YouTube, Vimeo, or direct .mp4 / .webm)
                </label>
                <input
                  id="work-video-url"
                  type="text"
                  value={videoUrl}
                  onChange={(e) => handleVideoUrlChange(e.target.value)}
                  placeholder="https://youtu.be/... or https://vimeo.com/... or https://.../reel.mp4"
                  maxLength={FIELD_LIMITS.urlMax}
                  className="sketch-input"
                />
                {videoUrl.trim() && parsedPreview.kind === 'youtube' && (
                  <p className="mt-1 text-xs text-[#404040]">YouTube embed detected.</p>
                )}
                {videoUrl.trim() && parsedPreview.kind === 'vimeo' && (
                  <p className="mt-1 text-xs text-[#404040]">Vimeo embed detected.</p>
                )}
                {videoUrl.trim() && parsedPreview.kind === 'unknown' && (
                  <p className="mt-1 text-xs text-[#0a0a0a] underline">
                    Please enter a valid http:// or https:// URL, or a bundled /assets/aistudio/ path.
                  </p>
                )}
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
                  placeholder="https://... (leave blank for a clean title card)"
                  maxLength={FIELD_LIMITS.urlMax}
                  className="sketch-input"
                />
              </div>
            </div>
          )}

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
                placeholder="Pencil, Paper, TVPaint, Toon Boom, Blender…"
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

            {mode === 'link' && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-base">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#0a0a0a]"
                />
                <span>Visible to visitors</span>
              </label>
            )}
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
              disabled={submitting || (mode === 'link' && !isAdmin)}
              className="sketch-btn-primary px-6 py-2 text-base disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting
                ? 'Saving…'
                : editingWork
                  ? 'Save changes'
                  : mode === 'file'
                    ? 'Add video to device'
                    : 'Publish animation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
