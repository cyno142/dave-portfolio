import { Check, Copy, ExternalLink, Mail } from 'lucide-react';
import { resolveContactHref } from '../lib/video';

interface ContactSectionProps {
  displayName: string;
  availability: string;
  location: string;
  gmailUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  vimeoUrl: string;
  onCopyLink: () => void;
  linkCopied: boolean;
}

export function ContactSection({
  displayName,
  availability,
  location,
  gmailUrl,
  instagramUrl,
  youtubeUrl,
  vimeoUrl,
  onCopyLink,
  linkCopied,
}: ContactSectionProps) {
  const emailHref = resolveContactHref(gmailUrl);
  const emailIsExternal = /^https?:\/\//i.test(emailHref);

  const socials = [
    { label: 'Instagram', url: instagramUrl },
    { label: 'YouTube', url: youtubeUrl },
    { label: 'Vimeo', url: vimeoUrl },
  ].filter((s) => Boolean(s.url));

  return (
    <section id="contact" className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-sm text-[#525252]">Bookings &amp; Collaborations</p>
          <h2 className="font-sketch text-4xl sm:text-5xl font-bold leading-tight text-balance">
            Got a story to animate?
          </h2>
          <p className="text-lg text-[#262626] leading-relaxed max-w-md">
            Reach out to {displayName} about short films, music videos, character animation, or
            storyboard work.
          </p>
          <div className="pt-1 space-y-1.5 text-base text-[#262626]">
            {availability && <p>{availability}</p>}
            {location && <p className="text-[#525252]">{location}</p>}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="sketch-panel p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              {emailHref && (
                <a
                  href={emailHref}
                  target={emailIsExternal ? '_blank' : undefined}
                  rel={emailIsExternal ? 'noreferrer' : undefined}
                  className="sketch-btn-primary px-5 py-2.5 text-base inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Mail className="w-4 h-4" />
                  <span>Email {displayName}</span>
                </a>
              )}

              <button
                type="button"
                onClick={onCopyLink}
                className="sketch-btn-secondary px-5 py-2.5 text-base inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {linkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{linkCopied ? 'Portfolio link copied' : 'Copy portfolio link'}</span>
              </button>
            </div>

            {socials.length > 0 && (
              <div className="pt-5 border-t-2 border-[#e5e5e5] space-y-2.5">
                <p className="text-sm text-[#525252]">Elsewhere</p>
                <div className="flex flex-wrap items-center gap-6 text-lg">
                  {socials.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 underline decoration-2 underline-offset-4 hover:opacity-70"
                    >
                      <span>{s.label}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {!emailHref && socials.length === 0 && (
              <p className="text-base text-[#525252]">
                Direct contact links will appear here once added.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
