/**
 * Builds absolute URLs for stored media.
 *
 * WHY THIS EXISTS: the seed baked absolute URLs (http://localhost:3000/uploads/…)
 * into the database. That breaks the moment the API is reached from anywhere
 * other than the machine it runs on — a phone resolves "localhost" to itself,
 * so every image 404s — and it would need a re-seed on every network change.
 *
 * Resolving at RESPONSE time instead means the origin always matches how the
 * server is currently configured. Existing absolute rows get their origin
 * rewritten; relative paths are simply prefixed, which is how new rows should
 * be stored.
 */

function baseUrl(): string {
  return (process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function mediaUrl(stored: string): string;
export function mediaUrl(stored: string | null): string | null;
export function mediaUrl(stored: string | null): string | null {
  if (!stored) return stored;

  const base = baseUrl();

  // Already absolute: keep the path, swap the origin for the current one.
  if (/^https?:\/\//i.test(stored)) {
    try {
      const url = new URL(stored);
      // Leave genuinely external assets (a real CDN) alone — only rewrite what
      // this server serves itself.
      if (!url.pathname.startsWith('/uploads')) return stored;
      return `${base}${url.pathname}`;
    } catch {
      return stored;
    }
  }

  return `${base}/${stored.replace(/^\//, '')}`;
}
