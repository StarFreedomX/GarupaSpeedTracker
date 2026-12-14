import Router from "@koa/router";
import { getBestdoriCompatibleEvent, getBestdoriCompatibleEventList, getEventList } from "@/services";

/**
 * Router group for merged event list endpoints.
 *
 * The route keeps the response shape lightweight by forwarding only the
 * normalized event list projection produced by the service layer.
 */
export const eventRouter = new Router();

/**
 * GET /api/events
 *
 * Merges project and Bestdori event lists through the service layer and returns the
 * normalized event object keyed by event ID.
 *
 * Failure semantics:
 * - Upstream failures and timeouts are handled by the global error middleware
 * - The handler itself does not accept query parameters
 *
 * @param ctx Koa request context used to send the JSON response body.
 */
eventRouter.get("/events", async (ctx) => {
    const result = await getEventList();
    ctx.status = 200;
    ctx.body = result;
});

/**
 * GET /api/events/all.6.json
 * GET /api/events/{eventId}.json
 *
 * Same paths and shape as Bestdori, so Bestdori clients can point here and see
 * server schedules (and song lists) before Bestdori publishes them.
 */
eventRouter.get("/events/:file", async (ctx) => {
    const match = /^(?:all\.6|(\d+))\.json$/.exec(ctx.params.file ?? "");
    if (!match) {
        ctx.status = 404;
        ctx.body = { status: 404, message: `Unknown event file: ${ctx.params.file}` };
        return;
    }
    ctx.status = 200;
    ctx.body = match[1] ? await getBestdoriCompatibleEvent(Number(match[1])) : await getBestdoriCompatibleEventList();
});
