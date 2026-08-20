import { HttpStatus, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupSwagger } from './swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Every route lives under /v1 (INTEGRATION.md §2). The client's
  // EXPO_PUBLIC_API_URL already includes it, so do not add it per-controller.
  app.setGlobalPrefix(process.env.API_PREFIX ?? 'v1');

  app.useGlobalPipes(
    new ValidationPipe({
      // Strip properties with no matching DTO field rather than passing them
      // through to the database.
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      // INTEGRATION.md §5 reserves 422 for validation failures and 400 for a
      // malformed request. Nest defaults to 400 for both, which would make the
      // client unable to tell "fix these fields" from "this request is broken".
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    }),
  );

  // Only needed for the Expo web build; the mobile app does not use CORS.
  const origins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (origins.length) {
    app.enableCors({ origin: origins, credentials: true });
  }

  // Must come after setGlobalPrefix so the documented server URL includes it,
  // and after the pipes so validation rules are reflected in the schemas.
  const docsPath = setupSwagger(app);

  // Bind to 0.0.0.0, not localhost: a phone on the same Wi-Fi cannot reach a
  // server listening only on the loopback interface.
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');

  const base = `http://localhost:${port}`;
  console.log(`API   ${base}/${process.env.API_PREFIX ?? 'v1'}`);
  if (docsPath) {
    console.log(`Docs  ${base}${docsPath}`);
    console.log(`Spec  ${base}/docs-json`);
  }
}

bootstrap();
