import "server-only";

import {
  createBffHandler,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";

import { newsletterSubscribeSchema } from "../schemas";
import { subscribeNewsletterUpstream } from "./upstream";

/** POST /api/newsletter/subscribe — public double opt-in capture. */
export const newsletterSubscribeHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: newsletterSubscribeSchema,
    successStatus: 201,
  },
  async (ctx) =>
    subscribeNewsletterUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    }),
);
