import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Mounts Swagger UI at /docs and the raw OpenAPI JSON at /docs-json.
 *
 * Note SwaggerModule mounts Express middleware rather than a Nest route, so it
 * sits OUTSIDE the global /v1 prefix and outside JwtAuthGuard — the docs page
 * itself needs no token, while every operation it documents does.
 *
 * Disabled in production by default: an always-on schema browser hands an
 * attacker a complete map of the API. Set SWAGGER_ENABLED=true to override.
 */
export function setupSwagger(app: INestApplication): string | null {
  const isProduction = process.env.NODE_ENV === 'production';
  const forced = process.env.SWAGGER_ENABLED === 'true';
  if (isProduction && !forced) return null;

  const prefix = process.env.API_PREFIX ?? 'v1';

  const config = new DocumentBuilder()
    .setTitle('Careerspace API')
    .setDescription(
      [
        'Backend for the Careerspace mobile app. The contract this implements is',
        'documented in INTEGRATION.md.',
        '',
        '### Authenticating in this page',
        '',
        '1. `POST /auth/login` (or `/auth/register`) and copy `accessToken` from the response.',
        '2. Click **Authorize** at the top right and paste it. Do not include the word "Bearer".',
        '3. Every locked operation will now send the token.',
        '',
        'Access tokens last 15 minutes. When one expires, `POST /auth/refresh`',
        'with your `refreshToken` and authorize again with the new access token.',
        '',
        '### Conventions',
        '',
        '- All timestamps are ISO 8601 with offset. Relative strings like "2 days ago" are the client\'s job.',
        '- Lists are cursor-paginated: `{ data, page: { nextCursor, hasMore } }`. Cursors are opaque.',
        '- Errors share one envelope: `{ error: { code, message, requestId, fields? } }`.',
        '- Send `X-Timezone` (an IANA name) on calendar requests, or task days are grouped in UTC.',
      ].join('\n'),
    )
    .setVersion('1.0.0')
    .addServer(
      `http://localhost:${process.env.PORT ?? 3000}/${prefix}`,
      'Local',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Access token from /auth/login, /auth/register or /auth/social.',
      },
      'access-token',
    )
    .addGlobalParameters({
      name: 'X-Timezone',
      in: 'header',
      required: false,
      description:
        'IANA timezone, e.g. Africa/Kigali. Used to group calendar tasks by local day. Defaults to UTC.',
      schema: { type: 'string', example: 'Africa/Kigali' },
    })
    .addTag('Auth', 'Register, sign in, Google/Apple, refresh, sign out')
    .addTag('Me', "The signed-in user's profile and preferences")
    .addTag(
      'Catalog',
      'Courses, lectures, on-top items, categories, lesson progress',
    )
    .addTag('Jobs', 'Job listings and applications')
    .addTag('Tasks', 'Calendar items')
    .addTag('Favorites', 'Saved courses, lectures and jobs')
    .addTag('Notifications', 'In-app notifications and unread counts')
    .addTag('Profile', 'Portfolio, reviews and CV analytics')
    .addTag('Devices', 'Expo push token registration')
    .addTag('System', 'Health check')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
    customSiteTitle: 'Careerspace API',
    swaggerOptions: {
      // Keeps the token across page reloads so you re-authorize far less often.
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
      docExpansion: 'none',
    },
  });

  return '/docs';
}
