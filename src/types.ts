import type { Timestamp } from 'firebase/firestore';

export type AnimationCategory =
  | '2D Shorts'
  | 'Character'
  | 'Storyboards'
  | 'Loops'
  | 'Effects';

export type ProjectType =
  | 'Short Film'
  | 'Commercial'
  | 'Character Animation'
  | 'Music Video'
  | 'Storyboard'
  | 'Other';

export type InquiryStatus = 'new' | 'read' | 'archived';

export interface Profile {
  displayName: string;
  tagline: string;
  bio: string;
  showreelUrl: string;
  availability: string;
  location: string;
  instagramUrl: string;
  youtubeUrl: string;
  vimeoUrl: string;
  gmailUrl: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface AnimationWork {
  id: string;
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
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  /** True only for built-in starter samples shown before cloud items exist. */
  isStarter?: boolean;
  /** True only for videos stored in local browser IndexedDB on this device. */
  isLocal?: boolean;
  /** True only for works bundled directly in the app assets so visitors can watch immediately. */
  isBundled?: boolean;
}

export interface LocalVideoRecord {
  id: string;
  title: string;
  category: AnimationCategory;
  description: string;
  year: number;
  duration: string;
  fps: string;
  software: string;
  featured: boolean;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  thumbnailBlob?: Blob;
  createdAtMs: number;
}

export interface Inquiry {
  id: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  projectType: ProjectType;
  message: string;
  status: InquiryStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
