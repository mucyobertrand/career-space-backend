import { mediaUrl } from '../common/media';
import { CatalogItem, Lesson } from '../database/entities/catalog.entity';

/**
 * Wire shapes for the catalog (INTEGRATION.md §11).
 *
 * Note what is NOT sent: no `backgroundColor` hex (the client resolves `accent`
 * through constants/theme.ts), and no display strings — price is an amount plus
 * a currency, duration is minutes, studentCount is a number. Formatting is the
 * client's job so it can localise.
 */

export function serializeLesson(lesson: Lesson, done: boolean) {
  return {
    id: lesson.id,
    title: lesson.title,
    durationMinutes: lesson.durationMinutes,
    done,
  };
}

export function serializeCatalogItem(
  item: CatalogItem,
  opts: { doneLessonIds?: Set<string>; includeLessons?: boolean } = {},
) {
  const { doneLessonIds, includeLessons = false } = opts;

  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    imageUrl: mediaUrl(item.imageUrl),
    price: { amount: item.priceAmount, currency: item.priceCurrency },
    durationMinutes: item.durationMinutes,
    rating: Number(item.rating),
    studentCount: item.studentCount,
    accent: item.accent,
    // `category` is a relation; fall back rather than emitting undefined when
    // the caller did not join it.
    category: item.category?.title ?? null,
    level: item.level,
    description: item.description,
    ...(includeLessons
      ? {
          lessons: (item.lessons ?? [])
            .slice()
            .sort((a, b) => a.position - b.position)
            .map((l) => serializeLesson(l, doneLessonIds?.has(l.id) ?? false)),
        }
      : {}),
  };
}
