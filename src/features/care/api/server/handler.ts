import "server-only";

import { randomUUID } from "node:crypto";

import {
  createBffHandler,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";

import { appointmentRequestApiSchema } from "../schemas";
import { createAppointmentRequestUpstream } from "./upstream";

/**
 * POST /api/appointment-requests — public/optional-session appointment request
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
    const incomingKey = ctx.request.headers.get("idempotency-key")?.trim();
    const idempotencyKey =
      incomingKey && incomingKey.length >= 8 && incomingKey.length <= 128
        ? incomingKey
        : randomUUID();

    return createAppointmentRequestUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
      ...(ctx.session ? { accessToken: ctx.session.session.accessToken } : {}),
      idempotencyKey,
    });
  },
);
