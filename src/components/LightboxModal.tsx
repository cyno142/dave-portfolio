import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Pencil, Trash2, X } from 'lucide-react';
import { parseVideoUrl } from '../lib/video';
import type { AnimationWork } from '../types';
import { SketchCorners, SketchImage } from './SketchPrimitives';

interface LightboxModalProps {
  work: AnimationWork | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasMultiple: boolean;
  canEdit: boolean;
  onEdit: (work: AnimationWork) => void;
  onDelete: (work: AnimationWork) => void;
}

export function LightboxModal({
  work,
  onClose,
  onPrev,
  onNext,
  hasMultiple,
  canEdit,
  onEdit,
  onDelete,
}: LightboxModalProps) {
  useEffect(() => {
    if (!work) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (hasMultiple && e.key === 'ArrowLeft') onPrev();
      if (hasMultiple && e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [work, onClose, onPrev, onNext, hasMultiple]);

  if (!work) return null;

  const parsed = parseVideoUrl(work.videoUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={work.title}
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] shadow-[8px_8px_0px_#ffffff] my-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b-2 border-[#0a0a0a]">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#404040] min-w-0">
            <span className="text-[#0a0a0a]">{work.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{work.year}</span>
            {work.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{work.duration}</span>
              </>
            )}
            {work.isLocal && (
              <>
                <span aria-hidden="true">·</span>
                <span>Saved on this device</span>
              </>
            )}
            {!work.published && !work.isLocal && (
              <>
                <span aria-hidden="true">·</span>
                <span>Draft</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Previous animation"
                  className="w-9 h-9 border-2 border-[#0a0a0a] bg-white hover:bg-[#f0f0f0] flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next animation"
                  className="w-9 h-9 border-2 border-[#0a0a0a] bg-white hover:bg-[#f0f0f0] flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="w-9 h-9 border-2 border-[#0a0a0a] bg-[#0a0a0a] text-white hover:bg-[#262626] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Media Viewport */}
        <div className="relative aspect-[16/9] w-full bg-[#0a0a0a] border-b-2 border-[#0a0a0a] overflow-hidden">
          {parsed.kind === 'youtube' || parsed.kind === 'vimeo' ? (
            <iframe
              src={parsed.embedUrl}
              title={work.title}
              className="w-full h-full border-0 grayscale-[35%] hover:grayscale-0 transition-[filter] duration-300"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : parsed.kind === 'direct' || parsed.kind === 'local' ? (
            <video
              key={parsed.src}
              src={parsed.src}
              poster={work.thumbnailUrl || undefined}
              controls
              autoPlay={Boolean(work.isBundled)}
              loop={work.category === 'Loops'}
              playsInline
              className={`w-full h-full object-contain ${work.isBundled ? 'bg-white' : 'bg-black'}`}
            />
          ) : (
            <div className="relative w-full h-full">
              <SketchImage
                src={work.thumbnailUrl}
                alt={work.title}
                className="w-full h-full object-cover"
              />
              <SketchCorners dark />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 text-white text-sm sm:text-base">
                {work.isStarter
                  ? 'Sample storyboard still. Add your own YouTube, Vimeo, or local video file using Add Work.'
                  : 'Still frame preview — attach a video URL to stream playback here.'}
              </div>
            </div>
          )}
        </div>

        {/* Details Footer */}
        <div className="p-5 sm:p-7 flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-sketch text-2xl sm:text-3xl font-bold leading-tight mb-2">
              {work.title}
            </h2>
            {work.description && (
              <p className="text-[#262626] text-base sm:text-lg leading-relaxed whitespace-pre-line">
                {work.description}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#525252]">
              {work.fps && <span>{work.fps}</span>}
              {work.fps && work.software && <span aria-hidden="true">·</span>}
              {work.software && <span>{work.software}</span>}
              {parsed.kind !== 'none' && parsed.kind !== 'local' && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={work.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#0a0a0a] underline underline-offset-4 hover:opacity-70"
                  >
                    Open video link
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="flex items-center gap-2 shrink-0">
              {!work.isLocal && !work.isStarter && (
                <button
                  type="button"
                  onClick={() => onEdit(work)}
                  className="sketch-btn-secondary px-4 py-2 text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  Edit
                </button>
              )}
              {!work.isStarter && (
                <button
                  type="button"
                  onClick={() => onDelete(work)}
                  className="sketch-btn-secondary px-4 py-2 text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
