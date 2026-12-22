import type { AnimationCategory, AnimationWork, Profile, ProjectType } from '../types';

export const ADMIN_EMAIL = 'royalblaq5@gmail.com';
export const PROFILE_DOC_ID = 'dave';

export const ANIMATION_CATEGORIES: AnimationCategory[] = [
  '2D Shorts',
  'Character',
  'Storyboards',
  'Loops',
  'Effects',
];

export const PROJECT_TYPES: ProjectType[] = [
  'Short Film',
  'Commercial',
  'Character Animation',
  'Music Video',
  'Storyboard',
  'Other',
];

/** Limits synchronized verbatim with firebase-blueprint.json & firestore.rules */
export const FIELD_LIMITS = {
  displayNameMax: 40,
  taglineMax: 120,
  bioMax: 600,
  urlMax: 500,
  socialUrlMax: 300,
  availabilityMax: 80,
  locationMax: 80,
  titleMax: 100,
  descriptionMax: 1000,
  durationMax: 20,
  fpsMax: 24,
  softwareMax: 120,
  senderNameMax: 80,
  messageMin: 10,
  messageMax: 1500,
  yearMin: 1990,
  yearMax: 2035,
  sortOrderMax: 10000,
} as const;

export const SKETCH_ASSETS = {
  heroLightbox: '/src/assets/images/hero_animator_sketch_1797953631304.jpg',
  heroVideo: '/assets/aistudio/6f5ce728e2ee5872d087b8825565fe2f_720w_70ea9af7.mp4',
  daveAvatar: '/assets/aistudio/1797959937062_0dcd8267.jpg',
} as const;

export const DEFAULT_PROFILE: Profile = {
  displayName: 'Dave',
  tagline: 'Hand-drawn 2D animation, character motion, and rough storyboards.',
  bio: 'I draw frames one pencil stroke at a time. From snappy character tests and looping sketches to full monochrome short films and storyboard beats, this is where I collect my finished reels and works in progress to share with directors, bands, and studios.',
  showreelUrl: '',
  availability: 'Open for commissions',
  location: 'Working worldwide',
  instagramUrl: '',
  youtubeUrl: '',
  vimeoUrl: '',
  gmailUrl: '',
  updatedBy: 'default',
};

export const BUNDLED_WORKS: AnimationWork[] = [
  {
    id: 'bundled-squashy-guy',
    title: 'Squashy Guy',
    category: 'Loops',
    description: '',
    year: 2026,
    duration: '00:03',
    fps: '24 frames on 2s',
    software: 'Rough Animator',
    videoUrl: '/assets/aistudio/squashy_guy_e9935040.mp4',
    thumbnailUrl: '/assets/aistudio/squashy_guy_thumb.jpg',
    featured: true,
    published: true,
    sortOrder: 0,
    ownerId: 'bundled',
    isBundled: true,
  },
  {
    id: 'bundled-lemon',
    title: 'Lemon',
    category: 'Character',
    description: '',
    year: 2026,
    duration: '00:09',
    fps: '24 fps on 2s',
    software: 'Rough Animator',
    videoUrl: '/assets/aistudio/Untitled_design_1__f1f57035.mp4',
    thumbnailUrl: '/assets/aistudio/lemon_thumb.jpg',
    featured: true,
    published: true,
    sortOrder: 1,
    ownerId: 'bundled',
    isBundled: true,
  },
  {
    id: 'bundled-fireworks',
    title: 'Fireworks',
    category: 'Effects',
    description: '',
    year: 2026,
    duration: '00:05',
    fps: '12 fps on 2s',
    software: 'Rough Animator',
    videoUrl: '/assets/aistudio/fire_fucking_works_baby_5368b2e6.mp4',
    thumbnailUrl: '/assets/aistudio/fireworks_thumb.jpg',
    featured: false,
    published: true,
    sortOrder: 2,
    ownerId: 'bundled',
    isBundled: true,
  },
  {
    id: 'bundled-bouncing-ball',
    title: 'Bouncing Ball',
    category: 'Loops',
    description: '',
    year: 2026,
    duration: '00:03',
    fps: '24 fps on 2s',
    software: 'Rough Animator',
    videoUrl: '/assets/aistudio/bouncing_ball_5c3db6fb.mp4',
    thumbnailUrl: '/assets/aistudio/bouncing_ball_thumb.jpg',
    featured: false,
    published: true,
    sortOrder: 3,
    ownerId: 'bundled',
    isBundled: true,
  },
];
