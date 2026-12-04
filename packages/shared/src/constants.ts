export const DEFAULT_STATUSES = [
  { key: 'to_register', label: 'To Register', color: '#64748b', order: 0 },
  { key: 'registered', label: 'Registered', color: '#3b82f6', order: 1 },
  { key: 'team_formation', label: 'Team Formation', color: '#8b5cf6', order: 2 },
  { key: 'participating', label: 'Participating', color: '#f59e0b', order: 3 },
  { key: 'submitted', label: 'Submitted', color: '#10b981', order: 4 },
  { key: 'results_awaited', label: 'Results Awaited', color: '#ec4899', order: 5 },
  { key: 'completed', label: 'Completed', color: '#22c55e', order: 6 },
] as const;

export const DEFAULT_CATEGORIES = [
  { key: 'hackathon', label: 'Hackathon', color: '#6366f1' },
  { key: 'contest', label: 'Contest', color: '#ef4444' },
  { key: 'workshop', label: 'Workshop', color: '#0ea5e9' },
  { key: 'meetup', label: 'Meetup', color: '#14b8a6' },
  { key: 'webinar', label: 'Webinar', color: '#f97316' },
  { key: 'other', label: 'Other', color: '#6b7280' },
] as const;

export const DEFAULT_REMINDER_OFFSETS = [10080, 1440, 60] as const; // 7d, 24h, 1h in minutes

export const DEFAULT_SUBMISSION_CHECKLIST = [
  'Repo public',
  'README',
  'Demo video',
  'Slides',
  'Submitted on platform',
] as const;

export const ARRAY_CAPS = {
  STATUSES: 20,
  CATEGORIES: 20,
  DEADLINES: 10,
  SKILLS: 30,
  CHECKLIST: 30,
  TASK_CHECKLIST: 100,
  SUBMISSION_LINKS: 10,
  TAGS: 20,
  REMINDER_OFFSETS: 10,
} as const;

export const PAGINATION = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 100,
} as const;

export const AVATAR_COLORS = [
  '#6366f1',
  '#3b82f6',
  '#0ea5e9',
  '#14b8a6',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
] as const;

export const DEADLINE_KINDS = ['registration', 'submission', 'results', 'custom'] as const;
export type DeadlineKind = (typeof DEADLINE_KINDS)[number];

export const LOCATION_MODES = ['online', 'offline', 'hybrid'] as const;
export type LocationMode = (typeof LOCATION_MODES)[number];

export const SUBMISSION_LINK_KINDS = [
  'repo',
  'demo',
  'deck',
  'video',
  'platform',
  'other',
] as const;
export type SubmissionLinkKind = (typeof SUBMISSION_LINK_KINDS)[number];

export const TASK_STATUSES = ['todo', 'doing', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
