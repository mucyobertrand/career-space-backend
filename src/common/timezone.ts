import type { Request } from 'express';

/**
 * IANA timezone for the current request (INTEGRATION.md §3).
 *
 * The calendar groups tasks by LOCAL calendar day, so any server-side grouping
 * or day filtering must use the caller's zone. Falls back to UTC when the
 * header is absent or not a zone Intl recognises — never throws, because a bad
 * header should not 500 a read.
 */
export function timezoneOf(request: Request): string {
  const raw = request.headers['x-timezone'];
  const tz = Array.isArray(raw) ? raw[0] : raw;
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}
