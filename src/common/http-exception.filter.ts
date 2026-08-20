import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'crypto';

/**
 * Emits the single error envelope from INTEGRATION.md §5 for every non-2xx:
 *
 *   { "error": { "code", "message", "requestId", "fields"? } }
 *
 * `code` is the stable contract; `message` is for humans. `fields` appears only
 * on 422 and its keys match the client's form field names exactly, so
 * sign-in.tsx / sign-up.tsx can drop them straight into their `errors` state.
 *
 * 5xx never leaks the underlying message — stack traces, SQL and hostnames stay
 * in the logs.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId =
      (request.headers['x-request-id'] as string | undefined) ?? randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'internal_error';
    let message = 'Something went wrong. Try again.';
    let fields: Record<string, string> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
        code = defaultCodeFor(status);
      } else if (isRecord(body)) {
        // A guard or service already shaped the envelope — respect it.
        const inner = isRecord(body.error) ? body.error : undefined;
        if (inner) {
          code =
            typeof inner.code === 'string'
              ? inner.code
              : defaultCodeFor(status);
          message = typeof inner.message === 'string' ? inner.message : message;
          fields = isStringRecord(inner.fields) ? inner.fields : undefined;
        } else {
          // Nest's ValidationPipe shape: { message: string[] , error, statusCode }
          const raw = body.message;
          if (Array.isArray(raw)) {
            code = 'validation_failed';
            message = raw[0] ?? 'Validation failed.';
            fields = fieldsFromValidationMessages(raw as string[]);
          } else if (typeof raw === 'string') {
            message = raw;
            code = defaultCodeFor(status);
          } else {
            code = defaultCodeFor(status);
          }
        }
      }
    } else {
      this.logger.error(
        `unhandled: ${exception instanceof Error ? exception.stack : String(exception)}`,
      );
    }

    response.status(status).json({
      error: { code, message, requestId, ...(fields ? { fields } : {}) },
    });
  }
}

function defaultCodeFor(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthenticated';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 422:
      return 'validation_failed';
    case 429:
      return 'rate_limited';
    default:
      return status >= 500 ? 'internal_error' : 'error';
  }
}

/**
 * class-validator emits "property must be ..." strings. Recover the field name
 * so the client can show the message inline on the right input.
 */
function fieldsFromValidationMessages(
  messages: string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of messages) {
    const field = m.split(' ')[0];
    if (field && !out[field]) out[field] = m;
  }
  return out;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;

const isStringRecord = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.values(v).every((x) => typeof x === 'string');
