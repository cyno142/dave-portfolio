import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Check, Copy, Play, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  AddWorkModal,
  type CloudAnimationPayload,
  type LocalVideoPayload,
} from './components/AddWorkModal';
import { ContactSection } from './components/ContactSection';
import { Header } from './components/Header';
import { LightboxModal } from './components/LightboxModal';
import {
  FlipbookPlayer,
  PegBarDivider,
  SketchCorners,
  SketchImage,
  SketchLine,
} from './components/SketchPrimitives';
import { StudioDrawer, type StudioTab } from './components/StudioDrawer';
import {
  ADMIN_EMAIL,
  ANIMATION_CATEGORIES,
  BUNDLED_WORKS,
  DEFAULT_PROFILE,
  PROFILE_DOC_ID,
  SKETCH_ASSETS,
} from './lib/constants';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { deleteLocalVideo, listLocalVideos, saveLocalVideo } from './lib/localVideos';
import { parseVideoUrl, resolveContactHref } from './lib/video';
import type {
  AnimationCategory,
  AnimationWork,
  Inquiry,
  InquiryStatus,
  LocalVideoRecord,
  Profile,
} from './types';

function sortWorks(items: AnimationWork[]): AnimationWork[] {
  return [...items].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    return bMs - aMs;
  });
}

function isAdminHashOrQuery(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return hash === '#admin' || params.get('admin') === '1';
}

const HIDDEN_BUNDLED_KEY = 'dave_hidden_bundled_works';

function readHiddenBundledIds(): string[] {
  try {
    const raw = window.localStorage.getItem(HIDDEN_BUNDLED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState('');

  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [cloudWorks, setCloudWorks] = useState<AnimationWork[]>([]);
  const [localRecords, setLocalRecords] = useState<LocalVideoRecord[]>([]);
  const [hiddenBundledIds, setHiddenBundledIds] = useState<string[]>(() => readHiddenBundledIds());
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loadingWorks, setLoadingWorks] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<'All' | AnimationCategory>('All');
  const [searchText, setSearchText] = useState('');

  const [activeWorkId, setActiveWorkId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<AnimationWork | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('works');
  const [pendingDelete, setPendingDelete] = useState<AnimationWork | null>(null);

  const [linkCopied, setLinkCopied] = useState(false);
  const [toast, setToast] = useState('');

  const objectUrlsRef = useRef<string[]>([]);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  // Auth listener & initial Firestore connection validation
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Hidden owner sign-in trigger: visit #admin, ?admin=1, or press Ctrl+Shift+A / Cmd+Shift+A
  useEffect(() => {
    const checkRoute = () => {
      if (isAdminHashOrQuery() && !isAdmin) {
        setAdminLoginError('');
        setAdminLoginOpen(true);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (!isAdmin) {
          setAdminLoginError('');
          setAdminLoginOpen(true);
        }
      }
    };
    if (authReady) {
      checkRoute();
    }
    window.addEventListener('hashchange', checkRoute);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', checkRoute);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [authReady, isAdmin]);

  // Close admin-only overlays if session is no longer verified owner
  useEffect(() => {
    if (!isAdmin) {
      setAddModalOpen(false);
      setStudioOpen(false);
      setEditingWork(null);
      setPendingDelete(null);
    }
  }, [isAdmin]);

  // Load local device videos only when verified owner is signed in
  const reloadLocalVideos = useCallback(async () => {
    if (!isAdmin) {
      setLocalRecords([]);
      return;
    }
    const records = await listLocalVideos();
    setLocalRecords(records);
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    reloadLocalVideos();
  }, [authReady, reloadLocalVideos]);

  // Turn IndexedDB blobs into playable object URLs and clean them up safely
  const localWorks = useMemo<AnimationWork[]>(() => {
    objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    const created: string[] = [];

    const mapped = localRecords.map((rec, idx) => {
      const videoUrl = URL.createObjectURL(rec.blob);
      created.push(videoUrl);
      let thumbUrl = '';
      if (rec.thumbnailBlob) {
        thumbUrl = URL.createObjectURL(rec.thumbnailBlob);
        created.push(thumbUrl);
      }
      return {
        id: rec.id,
        title: rec.title,
        category: rec.category,
        description: rec.description,
        year: rec.year,
        duration: rec.duration,
        fps: rec.fps,
        software: rec.software,
        videoUrl,
        thumbnailUrl: thumbUrl,
        featured: rec.featured,
        published: false,
        sortOrder: idx,
        ownerId: 'local-device',
        isLocal: true,
      };
    });

    objectUrlsRef.current = created;
    return mapped;
  }, [localRecords]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Load public studio profile (readable by all visitors)
  const loadProfile = useCallback(async () => {
    const path = `profiles/${PROFILE_DOC_ID}`;
    try {
      const snap = await getDoc(doc(db, 'profiles', PROFILE_DOC_ID));
      if (snap.exists()) {
        setProfile({ ...DEFAULT_PROFILE, ...(snap.data() as Profile) });
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('the client is offline')) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    }
  }, []);

  // Load portfolio animations (published items for visitors, all items for verified owner)
  const loadWorks = useCallback(async (adminMode: boolean) => {
    setLoadingWorks(true);
    const path = 'animations';
    try {
      const q = adminMode
        ? query(collection(db, path), limit(50))
        : query(collection(db, path), where('published', '==', true), limit(50));
      const snap = await getDocs(q);
      const items: AnimationWork[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AnimationWork, 'id'>),
      }));
      setCloudWorks(sortWorks(items));
    } catch (err) {
      console.error('Could not load animations:', err);
      setCloudWorks([]);
    } finally {
      setLoadingWorks(false);
    }
  }, []);

  // Load archived private inquiries (verified owner only)
  const loadInquiries = useCallback(async () => {
    if (!isAdmin) {
      setInquiries([]);
      return;
    }
    const path = 'inquiries';
    try {
      const q = query(collection(db, path), limit(50));
      const snap = await getDocs(q);
      const items: Inquiry[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Inquiry, 'id'>),
      }));
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setInquiries(items);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    loadProfile();
    loadWorks(isAdmin);
    if (isAdmin) {
      loadInquiries();
    } else {
      setInquiries([]);
    }
  }, [authReady, isAdmin, loadProfile, loadWorks, loadInquiries]);

  // Bundled works stay visible for everyone unless replaced by a cloud work with the same title
  // or hidden by the owner in this browser.
  const visibleBundledWorks = useMemo<AnimationWork[]>(() => {
    const cloudTitles = new Set(cloudWorks.map((w) => w.title.trim().toLowerCase()));
    const hiddenSet = new Set(isAdmin ? hiddenBundledIds : []);
    return BUNDLED_WORKS.filter(
      (bw) => !hiddenSet.has(bw.id) && !cloudTitles.has(bw.title.trim().toLowerCase())
    );
  }, [cloudWorks, hiddenBundledIds, isAdmin]);

  // Displayed works: owner sees local device uploads + bundled + all cloud works; visitors see bundled + published cloud works
  const allDisplayedWorks = useMemo<AnimationWork[]>(() => {
    const shared = sortWorks([...visibleBundledWorks, ...cloudWorks]);
    return isAdmin ? [...localWorks, ...shared] : shared;
  }, [cloudWorks, localWorks, visibleBundledWorks, isAdmin]);

  const flipbookFrames = useMemo(
    () =>
      allDisplayedWorks
        .filter((w) => Boolean(w.thumbnailUrl.trim()))
        .map((w) => ({
          src: w.thumbnailUrl,
          label: w.title,
          fit: w.isBundled ? ('contain' as const) : ('cover' as const),
        })),
    [allDisplayedWorks]
  );

  const filteredWorks = useMemo(() => {
    const needle = searchText.trim().toLowerCase();
    return allDisplayedWorks.filter((w) => {
      if (categoryFilter !== 'All' && w.category !== categoryFilter) return false;
      if (!needle) return true;
      return (
        w.title.toLowerCase().includes(needle) ||
        w.category.toLowerCase().includes(needle) ||
        w.description.toLowerCase().includes(needle) ||
        w.software.toLowerCase().includes(needle)
      );
    });
  }, [allDisplayedWorks, categoryFilter, searchText]);

  const activeWorkIndex = useMemo(
    () => (activeWorkId ? filteredWorks.findIndex((w) => w.id === activeWorkId) : -1),
    [activeWorkId, filteredWorks]
  );

  const activeWork = activeWorkIndex >= 0 ? filteredWorks[activeWorkIndex] : null;

  const parsedShowreel = useMemo(
    () => parseVideoUrl(profile.showreelUrl),
    [profile.showreelUrl]
  );

  const nextSortOrder = useMemo(() => {
    if (cloudWorks.length === 0) return 1;
    return Math.min(9999, Math.max(...cloudWorks.map((w) => w.sortOrder)) + 1);
  }, [cloudWorks]);

  const handleCopyLink = useCallback(async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2600);
  }, []);

  const handleOwnerSignIn = useCallback(async () => {
    setAdminLoginError('');
    try {
      const result = await signInWithGoogle();
      const signedEmail = result.user.email?.toLowerCase() ?? '';
      if (!result.user.emailVerified || signedEmail !== ADMIN_EMAIL.toLowerCase()) {
        await signOutUser();
        setAdminLoginError('Access restricted to the verified portfolio owner.');
        return;
      }
      setAdminLoginOpen(false);
      if (window.location.hash.toLowerCase() === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      showToast('Signed in as owner.');
    } catch (err) {
      setAdminLoginError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  }, [showToast]);

  const handleSaveCloudWork = useCallback(
    async (payload: CloudAnimationPayload) => {
      if (!user || !isAdmin) {
        throw new Error('Only the verified portfolio owner can publish animations.');
      }

      const isExistingCloudDoc = Boolean(payload.id && !payload.id.startsWith('bundled-'));
      if (isExistingCloudDoc && payload.id) {
        const path = `animations/${payload.id}`;
        try {
          await updateDoc(doc(db, 'animations', payload.id), {
            title: payload.title,
            category: payload.category,
            description: payload.description,
            year: payload.year,
            duration: payload.duration,
            fps: payload.fps,
            software: payload.software,
            videoUrl: payload.videoUrl,
            thumbnailUrl: payload.thumbnailUrl,
            featured: payload.featured,
            published: payload.published,
            sortOrder: payload.sortOrder,
            updatedAt: serverTimestamp(),
          });
          showToast('Animation updated.');
          await loadWorks(true);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const path = 'animations';
        try {
          await addDoc(collection(db, path), {
            title: payload.title,
            category: payload.category,
            description: payload.description,
            year: payload.year,
            duration: payload.duration,
            fps: payload.fps,
            software: payload.software,
            videoUrl: payload.videoUrl,
            thumbnailUrl: payload.thumbnailUrl,
            featured: payload.featured,
            published: payload.published,
            sortOrder: payload.sortOrder,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Animation published to portfolio.');
          await loadWorks(true);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user, isAdmin, loadWorks, showToast]
  );

  const handleSaveLocalVideo = useCallback(
    async (payload: LocalVideoPayload) => {
      if (!isAdmin) return;
      const record: LocalVideoRecord = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: payload.title,
        category: payload.category,
        description: payload.description,
        year: payload.year,
        duration: payload.duration,
        fps: payload.fps,
        software: payload.software,
        featured: payload.featured,
        fileName: payload.file.name,
        mimeType: payload.file.type,
        sizeBytes: payload.file.size,
        blob: payload.file,
        thumbnailBlob: payload.thumbnailBlob,
        createdAtMs: Date.now(),
      };
      await saveLocalVideo(record);
      await reloadLocalVideos();
      showToast('Video saved on this device.');
    },
    [isAdmin, reloadLocalVideos, showToast]
  );

  const confirmDeleteWork = useCallback(
    async (work: AnimationWork) => {
      if (!isAdmin) return;
      if (work.isLocal) {
        await deleteLocalVideo(work.id);
        await reloadLocalVideos();
        if (activeWorkId === work.id) setActiveWorkId(null);
        setPendingDelete(null);
        showToast('Local video removed.');
        return;
      }
      if (work.isBundled) {
        setHiddenBundledIds((prev) => {
          const next = prev.includes(work.id) ? prev : [...prev, work.id];
          try {
            window.localStorage.setItem(HIDDEN_BUNDLED_KEY, JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
        if (activeWorkId === work.id) setActiveWorkId(null);
        setPendingDelete(null);
        showToast('Bundled animation hidden on this device.');
        return;
      }
      const path = `animations/${work.id}`;
      try {
        await deleteDoc(doc(db, 'animations', work.id));
        if (activeWorkId === work.id) setActiveWorkId(null);
        setPendingDelete(null);
        showToast('Animation deleted.');
        await loadWorks(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeWorkId, isAdmin, loadWorks, reloadLocalVideos, showToast]
  );

  const handleTogglePublished = useCallback(
    async (work: AnimationWork) => {
      if (!isAdmin || work.isLocal) return;
      const path = `animations/${work.id}`;
      try {
        await updateDoc(doc(db, 'animations', work.id), {
          published: !work.published,
          updatedAt: serverTimestamp(),
        });
        await loadWorks(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isAdmin, loadWorks]
  );

  const handleToggleFeatured = useCallback(
    async (work: AnimationWork) => {
      if (!isAdmin || work.isLocal) return;
      const path = `animations/${work.id}`;
      try {
        await updateDoc(doc(db, 'animations', work.id), {
          featured: !work.featured,
          updatedAt: serverTimestamp(),
        });
        await loadWorks(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isAdmin, loadWorks]
  );

  const handleMoveWork = useCallback(
    async (work: AnimationWork, direction: 'up' | 'down') => {
      if (!isAdmin) return;
      const idx = cloudWorks.findIndex((w) => w.id === work.id);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= cloudWorks.length) return;
      const other = cloudWorks[swapIdx];
      try {
        await updateDoc(doc(db, 'animations', work.id), {
          sortOrder: other.sortOrder === work.sortOrder ? swapIdx + 1 : other.sortOrder,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'animations', other.id), {
          sortOrder: work.sortOrder === other.sortOrder ? idx + 1 : work.sortOrder,
          updatedAt: serverTimestamp(),
        });
        await loadWorks(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `animations/${work.id}`);
      }
    },
    [cloudWorks, isAdmin, loadWorks]
  );

  const handleSaveProfile = useCallback(
    async (next: Omit<Profile, 'updatedAt' | 'updatedBy'>) => {
      if (!user || !isAdmin) return;
      const path = `profiles/${PROFILE_DOC_ID}`;
      try {
        await setDoc(doc(db, 'profiles', PROFILE_DOC_ID), {
          ...next,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        setProfile({ ...next, updatedBy: user.uid });
        showToast('Profile saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user, isAdmin, showToast]
  );

  const handleUpdateInquiryStatus = useCallback(
    async (id: string, status: InquiryStatus) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'inquiries', id), {
          status,
          updatedAt: serverTimestamp(),
        });
        await loadInquiries();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
      }
    },
    [isAdmin, loadInquiries]
  );

  const handleDeleteInquiry = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'inquiries', id));
        await loadInquiries();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `inquiries/${id}`);
      }
    },
    [isAdmin, loadInquiries]
  );

  const marqueeItems = [
    'selected works',
    'pencil tests',
    'storyboards',
    'character loops',
    '2D animation',
    'ink studies',
  ];

  const publicWorkCount = allDisplayedWorks.filter((w) => w.published || w.isLocal).length;

  return (
    <div id="top" className="min-h-screen bg-white text-[#0a0a0a] flex flex-col">
      <Header
        displayName={profile.displayName}
        isAdmin={isAdmin}
        onAddWork={() => {
          if (!isAdmin) return;
          setEditingWork(null);
          setAddModalOpen(true);
        }}
      />

      <main className="flex-1">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div className="space-y-5">
                <p className="text-sm text-[#525252]">2D Animation &amp; Storyboards</p>
                <h1 className="font-sketch text-6xl sm:text-7xl lg:text-8xl font-bold leading-[0.95] tracking-tight text-[#0a0a0a]">
                  {profile.displayName}
                </h1>
                <SketchLine className="text-[#0a0a0a] max-w-[260px]" />
                <p className="text-xl sm:text-2xl leading-snug text-[#262626] max-w-md text-balance">
                  {profile.tagline}
                </p>
                <p className="text-base text-[#525252] max-w-md leading-relaxed">
                  Hand-drawn reels, character tests, and rough motion sketches collected in one
                  place.
                </p>
              </div>

              <div className="pt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#showreel"
                  className="sketch-btn-primary px-6 py-2.5 text-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Watch Showreel
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="sketch-btn-secondary px-5 py-2.5 text-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {linkCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{linkCopied ? 'Link copied' : 'Share link'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const target = document.getElementById('showreel');
                target?.scrollIntoView({ behavior: 'smooth' });
              }}
              aria-label="Jump to showreel"
              className="lg:col-span-7 relative min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] sketch-card overflow-hidden group cursor-pointer text-left bg-white"
            >
              <video
                src={SKETCH_ASSETS.heroVideo}
                autoPlay
                loop
                muted
                playsInline
                aria-label="Hand-drawn run cycle animation"
                className="w-full h-full object-contain bg-white monochrome-art"
              />
              <SketchCorners />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-5 py-3.5 flex items-center justify-between text-white">
                <span className="text-base">Run cycle test · 12 fps</span>
                <span className="w-9 h-9 bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </div>
            </button>
          </div>

          {/* Full-width summary strip below split */}
          <div className="mt-10 pt-6 border-t-2 border-[#0a0a0a] grid grid-cols-2 lg:grid-cols-4 gap-6 text-left">
            <div>
              <p className="text-xs text-[#525252] mb-0.5">Pieces on reel</p>
              <p className="font-sketch text-2xl sm:text-3xl font-bold tabular-nums">
                {publicWorkCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525252] mb-0.5">Drawing style</p>
              <p className="font-sketch text-2xl sm:text-3xl font-bold">Pencil &amp; Ink</p>
            </div>
            <div>
              <p className="text-xs text-[#525252] mb-0.5">Frame timing</p>
              <p className="font-sketch text-2xl sm:text-3xl font-bold tabular-nums">
                24 fps / on 2s
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525252] mb-0.5">Booking</p>
              <p className="font-sketch text-2xl sm:text-3xl font-bold truncate">
                {profile.availability || 'Open'}
              </p>
            </div>
          </div>
        </section>

        {/* Quiet Monochrome Marquee Divider */}
        <div
          aria-hidden="true"
          className="border-y-2 border-[#0a0a0a] bg-[#0a0a0a] text-white overflow-hidden py-3 select-none"
        >
          <div className="animate-marquee text-lg tracking-wide">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center shrink-0">
                {marqueeItems.map((phrase, idx) => (
                  <span key={`${dup}-${idx}`} className="inline-flex items-center">
                    <span className="px-6 font-sketch">{phrase}</span>
                    <span className="text-white/50">·</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Selected Works Gallery */}
        <section id="works" className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-sm text-[#525252] mb-1">Animation Archive</p>
              <h2 className="font-sketch text-4xl sm:text-5xl font-bold leading-tight text-balance">
                Selected Works
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] sm:w-56">
                <Search
                  className="w-4 h-4 text-[#525252] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search animations…"
                  aria-label="Search animations"
                  className="sketch-input pl-9 py-2 text-sm"
                />
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setStudioTab('works');
                    setStudioOpen(true);
                  }}
                  className="sketch-btn-secondary px-4 py-2 text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Manage
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 mb-10" role="group" aria-label="Filter by category">
            {(['All', ...ANIMATION_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-4 py-1.5 text-base border-2 border-[#0a0a0a] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0a0a0a] text-white shadow-[2px_2px_0px_#525252]'
                      : 'bg-white text-[#0a0a0a] hover:bg-[#f4f4f4]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Gallery Grid */}
          {loadingWorks ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {[0, 1, 2].map((skeleton) => (
                <div key={skeleton} className="sketch-frame aspect-[4/3] sketch-hatch animate-pulse" />
              ))}
            </div>
          ) : filteredWorks.length === 0 ? (
            <div className="sketch-frame p-12 sm:p-16 text-center bg-[#fafafa]">
              <h3 className="font-sketch text-2xl sm:text-3xl font-bold mb-2">
                {allDisplayedWorks.length === 0
                  ? 'No animations published yet'
                  : 'No frames match this filter'}
              </h3>
              <p className="text-[#525252] mb-6 max-w-md mx-auto">
                {allDisplayedWorks.length === 0
                  ? isAdmin
                    ? 'Click Add Work to publish a YouTube, Vimeo, or direct video link, or preview a video file on this device.'
                    : 'Check back soon for new hand-drawn animations and reels.'
                  : 'Try clearing your filter or search query.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {allDisplayedWorks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('All');
                      setSearchText('');
                    }}
                    className="sketch-btn-secondary px-5 py-2 text-base cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWork(null);
                      setAddModalOpen(true);
                    }}
                    className="sketch-btn-primary px-5 py-2.5 text-base inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Work
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-7">
              {filteredWorks.map((work, index) => {
                const isHeroCard =
                  (work.featured && index < 2) ||
                  (index === 0 && filteredWorks.length >= 3 && categoryFilter === 'All');
                const colSpan = isHeroCard ? 'lg:col-span-7' : 'lg:col-span-5';
                const altSpan = index > 1 && !isHeroCard ? 'lg:col-span-4' : colSpan;
                const finalSpan =
                  index === 0 && filteredWorks.length >= 3 && categoryFilter === 'All'
                    ? 'md:col-span-2 lg:col-span-7'
                    : index === 1 && filteredWorks.length >= 3 && categoryFilter === 'All'
                      ? 'lg:col-span-5'
                      : filteredWorks.length >= 4 && categoryFilter === 'All'
                        ? 'lg:col-span-4'
                        : altSpan;

                const hasPlayable = Boolean(work.videoUrl.trim());

                return (
                  <article
                    key={work.id}
                    className={`${finalSpan} sketch-card flex flex-col overflow-hidden group`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveWorkId(work.id)}
                      className="flex flex-col flex-1 text-left cursor-pointer"
                    >
                      <div
                        className={`relative w-full overflow-hidden border-b-2 border-[#0a0a0a] ${
                          work.isBundled ? 'bg-white' : 'bg-[#f4f4f4]'
                        } ${
                          index === 0 && filteredWorks.length >= 3 && categoryFilter === 'All'
                            ? 'aspect-[16/10]'
                            : 'aspect-[4/3]'
                        }`}
                      >
                        <SketchImage
                          src={work.thumbnailUrl}
                          alt={work.title}
                          fit={work.isBundled ? 'contain' : 'cover'}
                          className="transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                          <span className="w-12 h-12 bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] shadow-[3px_3px_0px_#0a0a0a] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#525252] mb-1.5 tabular-nums">
                            <span>{work.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{work.year}</span>
                            {work.duration && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{work.duration}</span>
                              </>
                            )}
                            {work.isLocal && isAdmin && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#0a0a0a]">Local video</span>
                              </>
                            )}
                            {!work.published && !work.isLocal && isAdmin && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#0a0a0a]">Draft</span>
                              </>
                            )}
                          </div>
                          <h3 className="font-sketch text-2xl font-bold leading-snug text-[#0a0a0a] group-hover:underline underline-offset-4">
                            {work.title}
                          </h3>
                          {work.description && (
                            <p className="mt-2 text-base text-[#404040] line-clamp-2 leading-relaxed">
                              {work.description}
                            </p>
                          )}
                        </div>

                        <p className="text-xs text-[#525252] pt-2 border-t border-[#e5e5e5]">
                          {hasPlayable ? 'Click to play video' : 'Click to view frame'}
                        </p>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Featured Showreel Strip (Inverted Stark Monochrome) */}
        <section id="showreel" className="bg-[#0a0a0a] text-white border-y-2 border-[#0a0a0a] sketch-hatch-dark">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-sm text-[#d4d4d4] mb-1">Featured Reel</p>
                <h2 className="font-sketch text-4xl sm:text-5xl font-bold leading-tight">
                  {parsedShowreel.kind !== 'none' ? 'Showreel Screening' : 'Pencil-Test Flipbook'}
                </h2>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setStudioTab('profile');
                    setStudioOpen(true);
                  }}
                  className="px-4 py-2 border-2 border-white text-white text-sm hover:bg-white hover:text-[#0a0a0a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Change showreel URL
                </button>
              )}
            </div>

            {parsedShowreel.kind === 'youtube' || parsedShowreel.kind === 'vimeo' ? (
              <div className="relative aspect-[16/9] w-full border-2 border-white bg-black overflow-hidden">
                <iframe
                  src={parsedShowreel.embedUrl}
                  title={`${profile.displayName} Showreel`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : parsedShowreel.kind === 'direct' ? (
              <div className="relative aspect-[16/9] w-full border-2 border-white bg-black overflow-hidden">
                <video
                  src={parsedShowreel.src}
                  controls
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              </div>
            ) : (
              <FlipbookPlayer
                frames={flipbookFrames}
                onAddWork={
                  isAdmin
                    ? () => {
                        setEditingWork(null);
                        setAddModalOpen(true);
                      }
                    : undefined
                }
                onOpenAddReel={
                  isAdmin
                    ? () => {
                        setStudioTab('profile');
                        setStudioOpen(true);
                      }
                    : undefined
                }
              />
            )}
          </div>
        </section>

        {/* Peg Bar Divider */}
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-14">
          <PegBarDivider />
        </div>

        {/* About Dave */}
        <section id="about" className="max-w-6xl mx-auto px-5 sm:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
            <div className="md:col-span-5">
              <div className="relative aspect-square max-w-sm mx-auto sketch-panel overflow-hidden bg-white">
                <SketchImage
                  src={SKETCH_ASSETS.daveAvatar}
                  alt={`Hand-drawn avatar illustration of ${profile.displayName}`}
                  monochrome={false}
                />
                <SketchCorners />
              </div>
            </div>

            <div className="md:col-span-7 space-y-5">
              <p className="text-sm text-[#525252]">About the Animator</p>
              <h2 className="font-sketch text-4xl sm:text-5xl font-bold leading-tight">
                Meet {profile.displayName}
              </h2>
              <p className="text-lg text-[#262626] leading-relaxed whitespace-pre-line max-w-2xl">
                {profile.bio}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-[#525252] pt-2">
                {profile.location && <span>{profile.location}</span>}
                {profile.location && profile.availability && <span aria-hidden="true">·</span>}
                {profile.availability && <span className="text-[#0a0a0a]">{profile.availability}</span>}
              </div>

              {(profile.instagramUrl || profile.youtubeUrl || profile.vimeoUrl || profile.gmailUrl) && (
                <div className="flex flex-wrap items-center gap-5 pt-2 text-base">
                  {profile.instagramUrl && (
                    <a
                      href={profile.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-2 underline-offset-4 hover:opacity-70"
                    >
                      Instagram
                    </a>
                  )}
                  {profile.youtubeUrl && (
                    <a
                      href={profile.youtubeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-2 underline-offset-4 hover:opacity-70"
                    >
                      YouTube
                    </a>
                  )}
                  {profile.vimeoUrl && (
                    <a
                      href={profile.vimeoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-2 underline-offset-4 hover:opacity-70"
                    >
                      Vimeo
                    </a>
                  )}
                  {profile.gmailUrl && (() => {
                    const href = resolveContactHref(profile.gmailUrl);
                    const isExternal = /^https?:\/\//i.test(href);
                    return (
                      <a
                        href={href}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noreferrer' : undefined}
                        className="underline decoration-2 underline-offset-4 hover:opacity-70"
                      >
                        Gmail
                      </a>
                    );
                  })()}
                </div>
              )}

              {isAdmin && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStudioTab('profile');
                      setStudioOpen(true);
                    }}
                    className="sketch-btn-secondary px-5 py-2 text-sm cursor-pointer"
                  >
                    Edit profile &amp; bio
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <PegBarDivider />
        </div>

        {/* Read-Only Public Contact Section */}
        <ContactSection
          displayName={profile.displayName}
          availability={profile.availability}
          location={profile.location}
          gmailUrl={profile.gmailUrl}
          instagramUrl={profile.instagramUrl}
          youtubeUrl={profile.youtubeUrl}
          vimeoUrl={profile.vimeoUrl}
          onCopyLink={handleCopyLink}
          linkCopied={linkCopied}
        />
      </main>

      {/* Clean Minimal Footer — No public owner login link */}
      <footer className="border-t-2 border-[#0a0a0a] bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#525252]">
          <p className="font-sketch text-xl font-bold text-[#0a0a0a]">{profile.displayName}</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#works" className="hover:text-[#0a0a0a] hover:underline underline-offset-4">
              Works
            </a>
            <a href="#showreel" className="hover:text-[#0a0a0a] hover:underline underline-offset-4">
              Showreel
            </a>
            <a href="#about" className="hover:text-[#0a0a0a] hover:underline underline-offset-4">
              About
            </a>
            <a href="#contact" className="hover:text-[#0a0a0a] hover:underline underline-offset-4">
              Contact
            </a>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setStudioTab('works');
                    setStudioOpen(true);
                  }}
                  className="text-[#0a0a0a] underline underline-offset-4 cursor-pointer"
                >
                  Manage
                </button>
                <button
                  type="button"
                  onClick={() => signOutUser().then(() => showToast('Signed out.'))}
                  className="hover:text-[#0a0a0a] underline underline-offset-4 cursor-pointer"
                >
                  Sign out
                </button>
              </>
            )}
          </div>
          <p>© {new Date().getFullYear()} {profile.displayName}</p>
        </div>
      </footer>

      {/* Lightbox Screening Viewer */}
      <LightboxModal
        work={activeWork}
        onClose={() => setActiveWorkId(null)}
        hasMultiple={filteredWorks.length > 1}
        onPrev={() => {
          if (activeWorkIndex < 0) return;
          const prev = (activeWorkIndex - 1 + filteredWorks.length) % filteredWorks.length;
          setActiveWorkId(filteredWorks[prev].id);
        }}
        onNext={() => {
          if (activeWorkIndex < 0) return;
          const next = (activeWorkIndex + 1) % filteredWorks.length;
          setActiveWorkId(filteredWorks[next].id);
        }}
        canEdit={isAdmin}
        onEdit={(work) => {
          if (!isAdmin) return;
          setActiveWorkId(null);
          setEditingWork(work);
          setAddModalOpen(true);
        }}
        onDelete={(work) => {
          if (!isAdmin) return;
          setPendingDelete(work);
        }}
      />

      {/* Owner-only Add / Edit Animation Modal */}
      {isAdmin && (
        <AddWorkModal
          open={addModalOpen}
          editingWork={editingWork}
          isAdmin={isAdmin}
          isSignedIn={Boolean(user)}
          onSignIn={handleOwnerSignIn}
          onClose={() => {
            setAddModalOpen(false);
            setEditingWork(null);
          }}
          onSaveCloud={handleSaveCloudWork}
          onSaveLocal={handleSaveLocalVideo}
          nextSortOrder={nextSortOrder}
        />
      )}

      {/* Owner-only Studio Management Drawer */}
      {isAdmin && (
        <StudioDrawer
          open={studioOpen}
          initialTab={studioTab}
          profile={profile}
          cloudWorks={cloudWorks}
          bundledWorks={visibleBundledWorks}
          localWorks={localWorks}
          inquiries={inquiries}
          onClose={() => setStudioOpen(false)}
          onAddNew={() => {
            setStudioOpen(false);
            setEditingWork(null);
            setAddModalOpen(true);
          }}
          onEditWork={(work) => {
            setStudioOpen(false);
            setEditingWork(work);
            setAddModalOpen(true);
          }}
          onTogglePublished={handleTogglePublished}
          onToggleFeatured={handleToggleFeatured}
          onMoveWork={handleMoveWork}
          onDeleteWork={async (work) => setPendingDelete(work)}
          onSaveProfile={handleSaveProfile}
          onUpdateInquiryStatus={handleUpdateInquiryStatus}
          onDeleteInquiry={handleDeleteInquiry}
        />
      )}

      {/* Owner-only In-app Delete Confirmation Modal */}
      {isAdmin && pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingDelete(null);
          }}
        >
          <div className="sketch-panel max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-sketch text-2xl font-bold">Remove this animation?</h3>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                aria-label="Cancel"
                className="w-8 h-8 border-2 border-[#0a0a0a] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-base text-[#262626]">
              “{pendingDelete.title}” will be removed
              {pendingDelete.isLocal ? ' from this browser.' : ' from your published portfolio.'}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="sketch-btn-secondary px-4 py-2 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => confirmDeleteWork(pendingDelete)}
                className="sketch-btn-primary px-4 py-2 text-sm cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Owner Sign-In Dialog (opened via #admin, ?admin=1, or Ctrl/Cmd+Shift+A) */}
      {adminLoginOpen && !isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Owner sign in"
          className="fixed inset-0 z-[65] bg-black/80 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdminLoginOpen(false);
          }}
        >
          <div className="sketch-panel max-w-sm w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-sketch text-2xl font-bold">Owner Access</h2>
              <button
                type="button"
                onClick={() => setAdminLoginOpen(false)}
                aria-label="Close"
                className="w-8 h-8 border-2 border-[#0a0a0a] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#404040]">
              Sign in with the verified portfolio owner Google account to unlock editing controls.
            </p>
            {adminLoginError && (
              <p role="alert" className="border-2 border-[#0a0a0a] bg-[#f4f4f4] px-3 py-2 text-sm">
                {adminLoginError}
              </p>
            )}
            <button
              type="button"
              onClick={handleOwnerSignIn}
              className="sketch-btn-primary w-full py-2.5 text-base cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[70] bg-[#0a0a0a] text-white border-2 border-white shadow-[4px_4px_0px_#525252] px-5 py-2.5 text-base"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
