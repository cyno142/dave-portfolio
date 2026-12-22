import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { FIELD_LIMITS } from '../lib/constants';
import { isValidOptionalContactLink, isValidOptionalHttpUrl } from '../lib/video';
import type { AnimationWork, Inquiry, InquiryStatus, Profile } from '../types';

export type StudioTab = 'works' | 'profile' | 'inbox';

interface StudioDrawerProps {
  open: boolean;
  initialTab?: StudioTab;
  profile: Profile;
  cloudWorks: AnimationWork[];
  bundledWorks?: AnimationWork[];
  localWorks: AnimationWork[];
  inquiries: Inquiry[];
  onClose: () => void;
  onAddNew: () => void;
  onEditWork: (work: AnimationWork) => void;
  onTogglePublished: (work: AnimationWork) => Promise<void>;
  onToggleFeatured: (work: AnimationWork) => Promise<void>;
  onMoveWork: (work: AnimationWork, direction: 'up' | 'down') => Promise<void>;
  onDeleteWork: (work: AnimationWork) => Promise<void>;
  onSaveProfile: (next: Omit<Profile, 'updatedAt' | 'updatedBy'>) => Promise<void>;
  onUpdateInquiryStatus: (id: string, status: InquiryStatus) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
}

export function StudioDrawer({
  open,
  initialTab = 'works',
  profile,
  cloudWorks,
  bundledWorks = [],
  localWorks,
  inquiries,
  onClose,
  onAddNew,
  onEditWork,
  onTogglePublished,
  onToggleFeatured,
  onMoveWork,
  onDeleteWork,
  onSaveProfile,
  onUpdateInquiryStatus,
  onDeleteInquiry,
}: StudioDrawerProps) {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [tagline, setTagline] = useState(profile.tagline);
  const [bio, setBio] = useState(profile.bio);
  const [showreelUrl, setShowreelUrl] = useState(profile.showreelUrl);
  const [availability, setAvailability] = useState(profile.availability);
  const [location, setLocation] = useState(profile.location);
  const [instagramUrl, setInstagramUrl] = useState(profile.instagramUrl);
  const [youtubeUrl, setYoutubeUrl] = useState(profile.youtubeUrl);
  const [vimeoUrl, setVimeoUrl] = useState(profile.vimeoUrl);
  const [gmailUrl, setGmailUrl] = useState(profile.gmailUrl || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setNotice('');
      setError('');
    }
  }, [open, initialTab]);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setTagline(profile.tagline);
    setBio(profile.bio);
    setShowreelUrl(profile.showreelUrl);
    setAvailability(profile.availability);
    setLocation(profile.location);
    setInstagramUrl(profile.instagramUrl);
    setYoutubeUrl(profile.youtubeUrl);
    setVimeoUrl(profile.vimeoUrl);
    setGmailUrl(profile.gmailUrl || '');
  }, [profile]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const unreadCount = inquiries.filter((i) => i.status === 'new').length;

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');

    const urls = [showreelUrl, instagramUrl, youtubeUrl, vimeoUrl];
    if (urls.some((u) => u.trim() && !isValidOptionalHttpUrl(u))) {
      setError('Showreel, Instagram, YouTube, and Vimeo links must start with https:// or http://.');
      return;
    }

    if (gmailUrl.trim() && !isValidOptionalContactLink(gmailUrl)) {
      setError('Enter a valid Gmail/email address (e.g. you@gmail.com) or an https:// / mailto: link.');
      return;
    }

    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim().slice(0, FIELD_LIMITS.displayNameMax),
        tagline: tagline.trim().slice(0, FIELD_LIMITS.taglineMax),
        bio: bio.trim().slice(0, FIELD_LIMITS.bioMax),
        showreelUrl: showreelUrl.trim().slice(0, FIELD_LIMITS.urlMax),
        availability: availability.trim().slice(0, FIELD_LIMITS.availabilityMax),
        location: location.trim().slice(0, FIELD_LIMITS.locationMax),
        instagramUrl: instagramUrl.trim().slice(0, FIELD_LIMITS.socialUrlMax),
        youtubeUrl: youtubeUrl.trim().slice(0, FIELD_LIMITS.socialUrlMax),
        vimeoUrl: vimeoUrl.trim().slice(0, FIELD_LIMITS.socialUrlMax),
        gmailUrl: gmailUrl.trim().slice(0, FIELD_LIMITS.socialUrlMax),
      });
      setNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage portfolio"
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="w-full max-w-xl bg-white border-l-2 border-[#0a0a0a] h-full flex flex-col">
        <div className="px-6 py-4 border-b-2 border-[#0a0a0a] flex items-center justify-between gap-4">
          <h2 className="font-sketch text-2xl font-bold">Manage Portfolio</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio panel"
            className="w-9 h-9 border-2 border-[#0a0a0a] bg-white hover:bg-[#f0f0f0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b-2 border-[#0a0a0a]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'works'}
            onClick={() => setTab('works')}
            className={`py-3 text-base cursor-pointer whitespace-nowrap ${
              tab === 'works'
                ? 'bg-[#0a0a0a] text-white'
                : 'bg-white text-[#0a0a0a] hover:bg-[#f4f4f4]'
            }`}
          >
            Works ({cloudWorks.length + bundledWorks.length + localWorks.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            onClick={() => setTab('profile')}
            className={`py-3 text-base border-x-2 border-[#0a0a0a] cursor-pointer whitespace-nowrap ${
              tab === 'profile'
                ? 'bg-[#0a0a0a] text-white'
                : 'bg-white text-[#0a0a0a] hover:bg-[#f4f4f4]'
            }`}
          >
            Profile & Reel
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inbox'}
            onClick={() => setTab('inbox')}
            className={`py-3 text-base cursor-pointer whitespace-nowrap tabular-nums ${
              tab === 'inbox'
                ? 'bg-[#0a0a0a] text-white'
                : 'bg-white text-[#0a0a0a] hover:bg-[#f4f4f4]'
            }`}
          >
            Inbox {unreadCount > 0 ? `(${unreadCount})` : ''}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'works' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#404040]">
                  Reorder, publish, or update any animation in your gallery.
                </p>
                <button
                  type="button"
                  onClick={onAddNew}
                  className="sketch-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Work
                </button>
              </div>

              {cloudWorks.length === 0 && bundledWorks.length === 0 && (
                <div className="border-2 border-[#0a0a0a] bg-[#f7f7f7] p-4">
                  <p className="text-sm text-[#262626]">
                    No online animations published yet. Click <strong>Add Work</strong> to paste a YouTube, Vimeo, or direct video link.
                  </p>
                </div>
              )}

              {bundledWorks.length > 0 && (
                <div className="divide-y-2 divide-[#e5e5e5] border-y-2 border-[#0a0a0a]">
                  {bundledWorks.map((work) => (
                    <div key={work.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-[#0a0a0a] truncate">
                          {work.title}
                        </p>
                        <p className="text-xs text-[#525252] tabular-nums">
                          {work.category} · {work.year}
                          {work.duration ? ` · ${work.duration}` : ''}
                          {work.fps ? ` · ${work.fps}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditWork(work)}
                          aria-label="Edit animation"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWork(work)}
                          aria-label="Delete animation"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {cloudWorks.length > 0 && (
                <div className="divide-y-2 divide-[#e5e5e5] border-y-2 border-[#0a0a0a]">
                  {cloudWorks.map((work, idx) => (
                    <div key={work.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-[#0a0a0a] truncate">
                          {work.title}
                        </p>
                        <p className="text-xs text-[#525252] tabular-nums">
                          {work.category} · {work.year}
                          {work.published ? '' : ' · Draft'}
                          {work.featured ? ' · Featured' : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onMoveWork(work, 'up')}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center disabled:opacity-30 cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveWork(work, 'down')}
                          disabled={idx === cloudWorks.length - 1}
                          aria-label="Move down"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center disabled:opacity-30 cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFeatured(work)}
                          aria-label={work.featured ? 'Unfeature' : 'Feature'}
                          className={`w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer ${
                            work.featured ? 'bg-[#0a0a0a] text-white' : 'hover:bg-[#f0f0f0]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onTogglePublished(work)}
                          aria-label={work.published ? 'Hide from public' : 'Publish'}
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          {work.published ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditWork(work)}
                          aria-label="Edit animation"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWork(work)}
                          aria-label="Delete animation"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {localWorks.length > 0 && (
                <div className="pt-2 space-y-2">
                  <h3 className="font-sketch text-lg font-bold">On this device</h3>
                  <div className="divide-y divide-[#d4d4d4] border-y border-[#0a0a0a]">
                    {localWorks.map((work) => (
                      <div key={work.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-base truncate">{work.title}</p>
                          <p className="text-xs text-[#525252]">
                            Local video · {work.category} · {work.duration || '—'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteWork(work)}
                          aria-label="Remove local video"
                          className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center cursor-pointer hover:bg-[#f0f0f0]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label htmlFor="prof-name" className="block text-sm text-[#262626] mb-1">
                  Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={FIELD_LIMITS.displayNameMax}
                  className="sketch-input"
                />
              </div>

              <div>
                <label htmlFor="prof-tagline" className="block text-sm text-[#262626] mb-1">
                  Hero tagline
                </label>
                <input
                  id="prof-tagline"
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  maxLength={FIELD_LIMITS.taglineMax}
                  className="sketch-input"
                />
              </div>

              <div>
                <label htmlFor="prof-bio" className="block text-sm text-[#262626] mb-1">
                  About bio
                </label>
                <textarea
                  id="prof-bio"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={FIELD_LIMITS.bioMax}
                  className="sketch-input resize-y"
                />
              </div>

              <div>
                <label htmlFor="prof-reel" className="block text-sm text-[#262626] mb-1">
                  Showreel video URL (YouTube, Vimeo, or direct MP4)
                </label>
                <input
                  id="prof-reel"
                  type="url"
                  value={showreelUrl}
                  onChange={(e) => setShowreelUrl(e.target.value)}
                  placeholder="Leave blank to show the interactive pencil-test flipbook"
                  maxLength={FIELD_LIMITS.urlMax}
                  className="sketch-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prof-avail" className="block text-sm text-[#262626] mb-1">
                    Availability
                  </label>
                  <input
                    id="prof-avail"
                    type="text"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    maxLength={FIELD_LIMITS.availabilityMax}
                    className="sketch-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-loc" className="block text-sm text-[#262626] mb-1">
                    Location
                  </label>
                  <input
                    id="prof-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    maxLength={FIELD_LIMITS.locationMax}
                    className="sketch-input"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#e5e5e5]">
                <div>
                  <label htmlFor="prof-ig" className="block text-sm text-[#262626] mb-1">
                    Instagram URL
                  </label>
                  <input
                    id="prof-ig"
                    type="url"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    maxLength={FIELD_LIMITS.socialUrlMax}
                    className="sketch-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-yt" className="block text-sm text-[#262626] mb-1">
                    YouTube URL
                  </label>
                  <input
                    id="prof-yt"
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://youtube.com/@..."
                    maxLength={FIELD_LIMITS.socialUrlMax}
                    className="sketch-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-vimeo" className="block text-sm text-[#262626] mb-1">
                    Vimeo URL
                  </label>
                  <input
                    id="prof-vimeo"
                    type="url"
                    value={vimeoUrl}
                    onChange={(e) => setVimeoUrl(e.target.value)}
                    placeholder="https://vimeo.com/..."
                    maxLength={FIELD_LIMITS.socialUrlMax}
                    className="sketch-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-gmail" className="block text-sm text-[#262626] mb-1">
                    Gmail / Email URL
                  </label>
                  <input
                    id="prof-gmail"
                    type="text"
                    value={gmailUrl}
                    onChange={(e) => setGmailUrl(e.target.value)}
                    placeholder="you@gmail.com or mailto:you@gmail.com"
                    maxLength={FIELD_LIMITS.socialUrlMax}
                    className="sketch-input"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="border-2 border-[#0a0a0a] bg-[#f4f4f4] px-3 py-2 text-sm">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="border-2 border-[#0a0a0a] bg-[#0a0a0a] text-white px-3 py-2 text-sm">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="sketch-btn-primary w-full py-2.5 text-base cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </form>
          )}

          {tab === 'inbox' && (
            <div className="space-y-4">
              {inquiries.length === 0 ? (
                <div className="border-2 border-[#0a0a0a] bg-[#fafafa] p-8 text-center">
                  <p className="font-sketch text-xl font-bold mb-1">No inquiries yet</p>
                  <p className="text-sm text-[#525252]">
                    Messages sent through your portfolio contact form will appear here.
                  </p>
                </div>
              ) : (
                inquiries.map((inq) => (
                  <article key={inq.id} className="border-2 border-[#0a0a0a] p-4 space-y-2 bg-white">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-lg font-bold leading-snug">{inq.senderName}</p>
                        <p className="text-xs text-[#525252] truncate">
                          {inq.senderEmail} · {inq.projectType} · {inq.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteInquiry(inq.id)}
                        aria-label="Delete message"
                        className="w-8 h-8 border border-[#0a0a0a] flex items-center justify-center shrink-0 hover:bg-[#f0f0f0] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-base text-[#262626] whitespace-pre-line leading-relaxed">
                      {inq.message}
                    </p>
                    <div className="flex items-center gap-2 pt-2 border-t border-[#e5e5e5]">
                      {(['new', 'read', 'archived'] as InquiryStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateInquiryStatus(inq.id, st)}
                          className={`px-3 py-1 text-xs border border-[#0a0a0a] cursor-pointer capitalize ${
                            inq.status === st
                              ? 'bg-[#0a0a0a] text-white'
                              : 'bg-white text-[#0a0a0a] hover:bg-[#f4f4f4]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
