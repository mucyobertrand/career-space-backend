/**
 * Shared enums. The VALUES are the exact strings the mobile client expects
 * (INTEGRATION.md §12) and are what Postgres stores.
 *
 * The client renders several of these verbatim as filter pills, so a mismatch
 * is not a crash — the pill just matches nothing, which is much harder to spot.
 * Note the capitalisation, the `+` in `Middle+`, and `Remotely` (not `Remote`).
 *
 * TypeORM persists the enum VALUE and hands the same value back, so no
 * translation layer is needed between the database and the JSON response.
 */

export enum CatalogKind {
  Course = 'course',
  Lecture = 'lecture',
  OnTop = 'ontop',
}

export enum Level {
  Beginner = 'Beginner',
  Intermediate = 'Intermediate',
  Advanced = 'Advanced',
}

/**
 * Design tokens, resolved to hex by the client via constants/theme.ts.
 * The API never sends hex — see INTEGRATION.md §13.
 */
export enum Accent {
  Lime = 'lime',
  LimeSoft = 'limeSoft',
  Lilac = 'lilac',
  Purple = 'purple',
  Periwinkle = 'periwinkle',
  Amber = 'amber',
  Gold = 'gold',
  Coral = 'coral',
  Ember = 'ember',
}

export enum TaskMode {
  Online = 'Online',
  InPerson = 'In person',
}

export enum JobType {
  FullTime = 'Full-time',
  Hybrid = 'Hybrid',
  Remotely = 'Remotely',
  PartTime = 'Part-time',
  Contract = 'Contract',
}

export enum JobLevel {
  Junior = 'Junior',
  Middle = 'Middle',
  MiddlePlus = 'Middle+',
  Senior = 'Senior',
}

export enum SalaryPeriod {
  Year = 'year',
  Month = 'month',
  Day = 'day',
  Hour = 'hour',
}

export enum NotificationType {
  Reminder = 'reminder',
  Message = 'message',
  Award = 'award',
  Job = 'job',
  System = 'system',
}

export enum FavoriteKind {
  Course = 'course',
  Lecture = 'lecture',
  OnTop = 'ontop',
  Job = 'job',
}

export enum TargetKind {
  Catalog = 'catalog',
  Job = 'job',
  Task = 'task',
}

export enum ApplicationStatus {
  Submitted = 'submitted',
  Reviewing = 'reviewing',
  Rejected = 'rejected',
  Accepted = 'accepted',
}

export enum SocialProvider {
  Google = 'google',
  Apple = 'apple',
}

/**
 * Account role. Content management is admin-only; everyone else is `user`.
 * Promotion is deliberately not self-service — see `npm run make-admin`.
 */
export enum UserRole {
  User = 'user',
  Admin = 'admin',
}

export enum DevicePlatform {
  Ios = 'ios',
  Android = 'android',
  Web = 'web',
}

/**
 * Local-date key in a given IANA timezone — the server-side twin of `dateKey`
 * in the app's constants/index.ts.
 *
 * Deliberately not `toISOString().slice(0, 10)`: that is UTC and would file a
 * 22:00 local task under the following day for anyone east of GMT. This is the
 * most likely source of off-by-one-day bugs in the calendar.
 */
export function localDateKey(instant: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD, exactly the shape the client expects.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}
