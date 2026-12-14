import { fetchBestdoriEventDetail, fetchBestdoriEvents, fetchBestdoriEventsAll6 } from "@/api/bestdori";
import { logger } from "@/logger";
import { BestdoriEventParser } from "@/parsers/BestdoriEventParser";
import { eventInfoService } from "@/services/eventInfoService";
import type { BestdoriEventPassthrough, EventListResponse } from "@/types/bestdori";
import type { EventInfo, EventInfoList } from "@/types/event";

const parser = new BestdoriEventParser();

/** Per-server merge: the local value wins where present, otherwise the Bestdori value is kept. Times become strings, as on Bestdori. */
const mergeServers = (preferred: ReadonlyArray<string | number | null>, fallback: ReadonlyArray<string | null> = []): Array<string | null> =>
    Array.from({ length: Math.max(preferred.length, fallback.length) }, (_, server) => {
        const value = preferred[server];
        return value === null || value === undefined ? (fallback[server] ?? null) : String(value);
    });

/**
 * Merges Bestdori history with project event metadata, preferring local values.
 *
 * @returns A structured event list response containing all events indexed by ID.
 */
export const getEventList = async (): Promise<EventListResponse> => {
    const [bestdori, local] = await Promise.allSettled([fetchBestdoriEvents(), eventInfoService.getEventInfoList()]);
    if (bestdori.status === "rejected" && local.status === "rejected") {
        throw local.reason;
    }
    for (const [source, result] of [
        ["Bestdori", bestdori],
        ["database", local],
    ] as const) {
        if (result.status === "rejected") {
            logger("eventInfo", `${source} event list unavailable: ${String(result.reason)}`, "warn");
        }
    }
    const events = bestdori.status === "fulfilled" ? parser.buildEventList(bestdori.value) : {};
    if (local.status === "fulfilled") {
        for (const [id, event] of Object.entries(local.value)) {
            const previous = events[id];
            events[id] = {
                eventType: event.eventType || previous?.eventType || null,
                assetBundleName: event.assetBundleName || previous?.assetBundleName || null,
                eventName: mergeServers(event.eventName, previous?.eventName),
                startAt: mergeServers(event.startAt, previous?.startAt),
                endAt: mergeServers(event.endAt, previous?.endAt),
            };
        }
    }
    return events;
};

/** Local event metadata, or none when the database is unavailable (the Bestdori data is then served unchanged). */
const loadLocalEventInfo = async (): Promise<EventInfoList> => {
    try {
        return await eventInfoService.getEventInfoList();
    } catch (error) {
        logger("eventInfo", `database event list unavailable: ${String(error)}`, "warn");
        return {};
    }
};

/** Fills a Bestdori event's per-server name and schedule from local game data, keeping every other field as Bestdori has it. */
const overlayLocalEvent = (event: BestdoriEventPassthrough, local: EventInfo | undefined): BestdoriEventPassthrough =>
    local
        ? {
              ...event,
              eventName: mergeServers(local.eventName, event.eventName),
              startAt: mergeServers(local.startAt, event.startAt),
              endAt: mergeServers(local.endAt, event.endAt),
          }
        : event;

/**
 * Gives every server that has a start time but no song list the JP song list.
 * The same event carries the same songs on every server, and Bestdori fills
 * the other servers' lists late.
 */
const fillMusicsFromJp = (event: BestdoriEventPassthrough): BestdoriEventPassthrough => {
    const musics = event.musics;
    const jp = musics?.[0];
    if (!musics || !jp) return event;
    const startAt = event.startAt ?? [];
    return {
        ...event,
        musics: Array.from({ length: Math.max(musics.length, startAt.length) }, (_, server) => musics[server] ?? (startAt[server] ? jp : null)),
    };
};

/**
 * Bestdori's `events/all.6.json`, with each server's name and schedule filled
 * from local game data where Bestdori has not caught up yet.
 */
export const getBestdoriCompatibleEventList = async (): Promise<Record<string, BestdoriEventPassthrough>> => {
    const [bestdori, local] = await Promise.all([fetchBestdoriEventsAll6(), loadLocalEventInfo()]);
    return Object.fromEntries(Object.entries(bestdori).map(([id, event]) => [id, overlayLocalEvent(event, local[id])]));
};

/**
 * Bestdori's `events/{eventId}.json`, with each server's name and schedule filled
 * from local game data and missing song lists taken from JP.
 */
export const getBestdoriCompatibleEvent = async (eventId: number): Promise<BestdoriEventPassthrough> => {
    const [bestdori, local] = await Promise.all([fetchBestdoriEventDetail(eventId), loadLocalEventInfo()]);
    return fillMusicsFromJp(overlayLocalEvent(bestdori, local[String(eventId)]));
};
