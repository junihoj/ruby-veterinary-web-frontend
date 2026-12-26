import "server-only";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  createBffHandler,
  type BffContext,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";
import { isAllowedStorageUrl } from "@/shared/config/security";

import {
  appointmentRequestApiSchema,
  intakeSubmissionApiSchema,
  intakeSubmissionIdSchema,
  MAX_HISTORY_UPLOAD_BYTES,
  signUploadApiSchema,
} from "../schemas";
import { resolveIdempotencyKey } from "./helpers";
import {
  createAppointmentRequestUpstream,
  createIntakeSubmissionUpstream,
  getIntakeStatusUpstream,
  signUploadUpstream,
  type CareAuthenticatedContext,
} from "./upstream";

function authenticatedContext(
  ctx: BffContext<unknown>,
): CareAuthenticatedContext {
  if (!ctx.session) {
    throw AppError.unauthenticated(
      "Please sign in to continue.",
      ERROR_CODES.UNAUTHENTICATED,
      ctx.requestId,
    );
  }
  return {
    accessToken: ctx.session.session.accessToken,
    requestId: ctx.requestId,
    clientIp: ctx.clientIp,
    userAgent: ctx.userAgent,
  };
}

/**
 * POST /api/appointment-requests - public/optional-session appointment request
 * form. Validated at the BFF, idempotent per form intent via Idempotency-Key,
 * and forwarding the validated client IP so API throttling keys correctly.
 */
export const appointmentRequestHandler: BffRouteHandler = createBffHandler(
  {
    auth: "optional",
    csrf: true,
    schema: appointmentRequestApiSchema,
    successStatus: 201,
  },
  async (ctx) => {
    const idempotencyKey = resolveIdempotencyKey(ctx.request);

    return createAppointmentRequestUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
      ...(ctx.session ? { accessToken: ctx.session.session.accessToken } : {}),
      idempotencyKey,
    });
  },
);

/**
 * POST /api/clients/intake - public/optional-session new-client intake. The
 * BFF validates the supported fields strictly, forwards a stable idempotency
 * key, and passes the session bearer when present so the submission is linked
 * to its owner.
 */
export const intakeSubmissionHandler: BffRouteHandler = createBffHandler(
  {
    auth: "optional",
    csrf: true,
    schema: intakeSubmissionApiSchema,
    successStatus: 201,
  },
  async (ctx) => {
    const idempotencyKey = resolveIdempotencyKey(ctx.request);
    return createIntakeSubmissionUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
      ...(ctx.session ? { accessToken: ctx.session.session.accessToken } : {}),
      idempotencyKey,
    });
  },
);

/**
 * POST /api/uploads/sign - client-only signing for medical-history uploads.
 * Enforces the 10 MB cap as 413 UPLOAD_TOO_LARGE and refuses an upload URL
 * whose origin is not in the configured storage allowlist.
 */
export const signUploadHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: signUploadApiSchema,
  },
  async (ctx) => {
    if (ctx.body.byteSize > MAX_HISTORY_UPLOAD_BYTES) {
      throw new AppError({
        code: "UPLOAD_TOO_LARGE",
        message: "Files must be 10 MB or smaller.",
        status: 413,
        requestId: ctx.requestId,
      });
    }
    const result = await signUploadUpstream(
      ctx.body,
      authenticatedContext(ctx),
    );
    if (!isAllowedStorageUrl(result.uploadUrl)) {
      throw new AppError({
        code: "UPSTREAM_INVALID_RESPONSE",
        message:
          "File uploads are temporarily unavailable. You can submit your intake without files or call the clinic.",
        status: 503,
        requestId: ctx.requestId,
        retryAfter: 2,
      });
    }
    return result;
  },
);

/**
 * GET /api/clients/intake/[id]/status - signed-in owner status lookup. The API
 * stays the authority on ownership (foreign and unknown ids are both 404).
 */
export const intakeStatusHandler: BffRouteHandler = createBffHandler(
  { auth: "client" },
  async (ctx) => {
    const parsedId = intakeSubmissionIdSchema.safeParse(ctx.params.id);
    if (!parsedId.success) {
      throw AppError.validation(
        [{ field: "id", issue: "Invalid intake reference." }],
        "Enter a valid intake reference starting with int_.",
        ctx.requestId,
      );
    }
    return getIntakeStatusUpstream(parsedId.data, authenticatedContext(ctx));
  },
);
