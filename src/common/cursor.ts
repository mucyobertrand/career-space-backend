/**
 * Opaque cursors for pagination (INTEGRATION.md §7).
 *
 * Cursor-based, not offset: offset pagination duplicates and skips rows when
 * the underlying list changes, which it will (new jobs, new notifications).
 *
 * The client never constructs or parses these — base64url is encoding, not
 * security, so never put anything sensitive in a cursor.
 */
export type CursorPayload = { id: string; at?: string };

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

/** Returns null for absent or malformed cursors — callers start from the top. */
export function decodeCursor(cursor?: string): CursorPayload | null {
  if (!cursor) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as CursorPayload).id === 'string'
    ) {
      return parsed as CursorPayload;
    }
    return null;
  } catch {
    return null;
  }
}

/** Standard list envelope. Every list endpoint returns this shape. */
export interface Page<T> {
  data: T[];
  page: { nextCursor: string | null; hasMore: boolean; total?: number };
}

/**
 * Slices one extra row off a `limit + 1` query to decide `hasMore` without a
 * second COUNT.
 */
export function buildPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => CursorPayload,
  total?: number,
): Page<T> {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return {
    data,
    page: {
      nextCursor: hasMore && last ? encodeCursor(cursorOf(last)) : null,
      hasMore,
      ...(total !== undefined ? { total } : {}),
    },
  };
}
