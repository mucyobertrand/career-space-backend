import { mediaUrl } from '../common/media';
import { Cv, User } from '../database/entities/user.entity';

/**
 * Maps the User entity to the wire shape in INTEGRATION.md §10.1.
 *
 * Always serialise explicitly rather than returning the entity: an entity
 * carries whatever relations TypeORM happened to load, and returning it is how
 * internal columns leak into responses.
 */
export function serializeUser(user: User, cv: Cv | null) {
  return {
    id: user.id,
    name: user.name,
    firstName: user.firstName,
    title: user.title,
    avatarUrl: mediaUrl(user.avatarUrl),
    email: user.email,
    stats: {
      rating: Number(user.rating),
      coursesCompleted: user.coursesCompleted,
      hoursLearned: user.hoursLearned,
    },
    cv: cv
      ? {
          fileName: cv.fileName,
          url: mediaUrl(cv.url),
          views: cv.views,
          updatedAt: cv.updatedAt.toISOString(),
        }
      : null,
    preferences: {
      pushEnabled: user.pushEnabled,
      emailDigestEnabled: user.emailDigestEnabled,
    },
  };
}
