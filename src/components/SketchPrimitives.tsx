import { useEffect, useState } from 'react';
import { Film, Pause, Play, SkipBack, SkipForward } from 'lucide-react';

/** Hand-drawn slightly organic horizontal graphite rule */
export function SketchLine({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`w-full h-3 block ${className}`}
    >
      <path
        d="M2,7 C180,3 340,10 580,6 C820,2 990,9 1198,5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Subtle Acme animation peg-bar registration hole divider */
export function PegBarDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-6 py-2 select-none ${className}`}
    >
      <span className="h-[1px] flex-1 bg-[#d4d4d4]" />
      <div className="flex items-center gap-5">
        <span className="w-7 h-2.5 rounded-full border-2 border-[#0a0a0a] bg-white" />
        <span className="w-3 h-3 rounded-full border-2 border-[#0a0a0a] bg-white" />
        <span className="w-7 h-2.5 rounded-full border-2 border-[#0a0a0a] bg-white" />
      </div>
      <span className="h-[1px] flex-1 bg-[#d4d4d4]" />
    </div>
  );
}

/** Corner animation crop / registration marks */
export function SketchCorners({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? 'border-white/70' : 'border-[#0a0a0a]/70';
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-2 border-l-2 ${stroke}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-2 border-r-2 ${stroke}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b-2 border-l-2 ${stroke}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b-2 border-r-2 ${stroke}`}
      />
    </>
  );
}

/** Resilient monochrome fallback frame when an image is unavailable */
export function FallbackSketchThumb({ title }: { title: string }) {
  return (
    <div className="w-full h-full bg-[#f4f4f4] sketch-hatch flex flex-col items-center justify-center p-6 text-center text-[#0a0a0a]">
      <Film className="w-8 h-8 mb-2 stroke-[1.5]" aria-hidden="true" />
      <p className="font-sketch text-lg font-bold leading-snug max-w-[16ch]">{title}</p>
    </div>
  );
}

/** Interactive monochrome sketch image with automatic fallback */
export function SketchImage({
  src,
  alt,
  className = '',
  monochrome = true,
  fit = 'cover',
}: {
  src: string;
  alt: string;
  className?: string;
  monochrome?: boolean;
  fit?: 'cover' | 'contain';
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <FallbackSketchThumb title={alt} />;
  }

  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${monochrome ? 'monochrome-art ' : ''}${fitClass} w-full h-full ${className}`}
    />
  );
}

export interface FlipbookFrame {
  src: string;
  label: string;
  fit?: 'cover' | 'contain';
}

/** Interactive pencil-test flipbook reel showing frames from Dave's own added works */
export function FlipbookPlayer({
  frames,
  onOpenAddReel,
  onAddWork,
}: {
  frames: FlipbookFrame[];
  onOpenAddReel?: () => void;
  onAddWork?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState<4 | 8 | 12>(4);

  useEffect(() => {
    if (frames.length === 0) return;
    setIndex((prev) => prev % frames.length);
  }, [frames.length]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % frames.length);
    }, Math.round(1000 / fps));
    return () => window.clearInterval(timer);
  }, [playing, fps, frames.length]);

  if (frames.length === 0) {
    return (
      <div className="border-2 border-white/80 bg-[#141414] px-6 py-16 sm:py-20 text-center space-y-5">
        <Film className="w-10 h-10 mx-auto text-white/80 stroke-[1.5]" aria-hidden="true" />
        <div className="space-y-2 max-w-md mx-auto">
          <p className="font-sketch text-2xl sm:text-3xl font-bold text-white">
            No showreel added yet
          </p>
          <p className="text-base text-[#d4d4d4]">
            Add a YouTube, Vimeo, or direct MP4 showreel link, or upload animations to see them cycle here.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onAddWork && (
            <button
              type="button"
              onClick={onAddWork}
              className="px-5 py-2.5 border-2 border-white bg-white text-[#0a0a0a] hover:bg-[#e5e5e5] transition-colors whitespace-nowrap cursor-pointer"
            >
              Add Work
            </button>
          )}
          {onOpenAddReel && (
            <button
              type="button"
              onClick={onOpenAddReel}
              className="px-5 py-2.5 border-2 border-white text-white hover:bg-white hover:text-[#0a0a0a] transition-colors whitespace-nowrap cursor-pointer"
            >
              Set showreel URL
            </button>
          )}
        </div>
      </div>
    );
  }

  const safeIndex = index % frames.length;
  const current = frames[safeIndex];

  return (
    <div className="w-full">
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden border-2 border-white ${
          current.fit === 'contain' ? 'bg-white' : 'bg-[#141414]'
        }`}
      >
        <SketchImage
          src={current.src}
          alt={current.label}
          fit={current.fit ?? 'cover'}
        />
        <SketchCorners dark={current.fit !== 'contain'} />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-white text-sm">
          <span className="truncate">{current.label}</span>
          <span className="tabular-nums text-white/85 whitespace-nowrap">
            {String(safeIndex + 1).padStart(2, '0')} / {String(frames.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + frames.length) % frames.length)}
            aria-label="Previous frame"
            disabled={frames.length <= 1}
            className="w-10 h-10 border-2 border-white text-white hover:bg-white hover:text-[#0a0a0a] disabled:opacity-40 transition-colors flex items-center justify-center cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause flipbook' : 'Play flipbook'}
            disabled={frames.length <= 1}
            className="h-10 px-4 border-2 border-white bg-white text-[#0a0a0a] hover:bg-[#e5e5e5] disabled:opacity-40 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % frames.length)}
            aria-label="Next frame"
            disabled={frames.length <= 1}
            className="w-10 h-10 border-2 border-white text-white hover:bg-white hover:text-[#0a0a0a] disabled:opacity-40 transition-colors flex items-center justify-center cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center border-2 border-white" role="group" aria-label="Flipbook speed">
            {([4, 8, 12] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setFps(rate)}
                className={`px-3 py-1.5 text-sm tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                  fps === rate
                    ? 'bg-white text-[#0a0a0a]'
                    : 'bg-transparent text-white hover:bg-white/15'
                }`}
              >
                {rate} fps
              </button>
            ))}
          </div>

          {onOpenAddReel && (
            <button
              type="button"
              onClick={onOpenAddReel}
              className="text-sm text-white underline underline-offset-4 hover:text-[#d4d4d4] whitespace-nowrap cursor-pointer"
            >
              Set reel URL
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
