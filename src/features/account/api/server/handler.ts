import "server-only";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  createBffHandler,
  type BffContext,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";
import { jsonResponse } from "@/shared/api/server/responses";
import { buildClearSessionCookie } from "@/shared/api/server/session-cookie";
import { getSessionService } from "@/shared/api/server/session-service-instance";
import { getServerEnv } from "@/shared/config/env.server";

import {
  createSubscriptionSchema,
  subscriptionIdSchema,
  subscriptionUpdateSchema,
} from "../schemas";
import {
  createSubscriptionUpstream,
  fetchMyPets,
  requestAccountDeletion,
  requestDataExport,
  updateSubscriptionUpstream,
} from "./upstream";

function sessionContext(ctx: BffContext<unknown>) {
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

/** POST /api/account/data-export — queue an async account data export. */
export const dataExportHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    successStatus: 202,
  },
  async (ctx) => requestDataExport(sessionContext(ctx)),
);

/**
 * POST /api/account/deletion-request — request irreversible account deletion.
 * The API disables the account and revokes all API sessions immediately, so
 * the local BFF session is deleted and the cookie cleared in the same response.
 */
export const accountDeletionHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    successStatus: 202,
  },
  async (ctx) => {
    const result = await requestAccountDeletion(sessionContext(ctx));
    if (ctx.sessionId) {
      await getSessionService().removeSession(ctx.sessionId);
    }
    const response = jsonResponse(ctx.requestId, result, { status: 202 });
    const env = getServerEnv();
    const headers = new Headers(response.headers);
    headers.append("Set-Cookie", buildClearSessionCookie(env.NODE_ENV));
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
);

/** GET /api/pets - owner pets for Rx claims, order labels and auto-refill. */
export const petsHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
  },
  async (ctx) => fetchMyPets(sessionContext(ctx)),
);

/** POST /api/account/subscriptions - start auto-refill from a paid order. */
export const subscriptionCreateHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: createSubscriptionSchema,
    successStatus: 201,
  },
  async (ctx) => createSubscriptionUpstream(sessionContext(ctx), ctx.body),
);

/** PATCH /api/account/subscriptions/[id] - pause, resume or cancel. */
export const subscriptionUpdateHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: subscriptionUpdateSchema,
  },
  async (ctx) => {
    const parsedId = subscriptionIdSchema.safeParse(ctx.params.id);
    if (!parsedId.success) {
      throw new AppError({
        code: ERROR_CODES.NOT_FOUND,
        message: "Subscription not found.",
        status: 404,
        requestId: ctx.requestId,
      });
    }
    return updateSubscriptionUpstream(
      sessionContext(ctx),
      parsedId.data,
      ctx.body,
    );
  },
);
