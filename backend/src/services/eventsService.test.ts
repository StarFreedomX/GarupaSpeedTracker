import { fetchBestdoriEventDetail, fetchBestdoriEvents, fetchBestdoriEventsAll6 } from "@/api/bestdori";
import { eventInfoService } from "@/services/eventInfoService";
import { getBestdoriCompatibleEvent, getBestdoriCompatibleEventList, getEventList } from "@/services/eventsService";

jest.mock("@/api/bestdori", () => ({ fetchBestdoriEvents: jest.fn(), fetchBestdoriEventsAll6: jest.fn(), fetchBestdoriEventDetail: jest.fn() }));
jest.mock("@/services/eventInfoService", () => ({ eventInfoService: { getEventInfoList: jest.fn() } }));
jest.mock("@/logger", () => ({ logger: jest.fn() }));

const localEvent = {
    eventType: "challenge",
    eventName: [null, null, null, "新活动", null],
    assetBundleName: "new",
    bgmFileName: "",
    startAt: [null, null, null, 1789000000000, null],
    endAt: [null, null, null, 1789600000000, null],
};

beforeEach(() => jest.resetAllMocks());

it("includes database-only events and prefers local metadata without erasing other servers", async () => {
    jest.mocked(fetchBestdoriEvents).mockResolvedValue({
        "1": { eventName: ["JP", null, null, "old"], startAt: ["100", null, null, "200"] },
        "2": { eventName: ["Historical"] },
    });
    jest.mocked(eventInfoService.getEventInfoList).mockResolvedValue({ "1": localEvent, "3": localEvent });
    const result = await getEventList();
    expect(Object.keys(result)).toEqual(["1", "2", "3"]);
    expect(result["1"].eventName).toEqual(["JP", null, null, "新活动", null]);
    expect(result["1"].startAt).toEqual(["100", null, null, "1789000000000", null]);
    expect(result["3"].endAt[3]).toBe("1789600000000");
});

it("serves local events when Bestdori fails", async () => {
    jest.mocked(fetchBestdoriEvents).mockRejectedValue(new Error("offline"));
    jest.mocked(eventInfoService.getEventInfoList).mockResolvedValue({ "3": localEvent });
    expect((await getEventList())["3"].eventName[3]).toBe("新活动");
});

it("preserves Bestdori history when the database fails", async () => {
    jest.mocked(fetchBestdoriEvents).mockResolvedValue({ "2": { eventName: ["Historical"] } });
    jest.mocked(eventInfoService.getEventInfoList).mockRejectedValue(new Error("offline"));
    expect((await getEventList())["2"].eventName[0]).toBe("Historical");
});

it("propagates failure when both sources are unavailable", async () => {
    jest.mocked(fetchBestdoriEvents).mockRejectedValue(new Error("offline"));
    jest.mocked(eventInfoService.getEventInfoList).mockRejectedValue(new Error("database offline"));
    await expect(getEventList()).rejects.toThrow("database offline");
});

describe("Bestdori-compatible event JSON", () => {
    const song = { musicId: 801, musicRankingRewards: [] };
    const bestdoriDetail = {
        eventType: "versus",
        bannerAssetBundleName: "banner",
        eventName: ["JP", null, "TW", null, null],
        startAt: ["100", null, "300", null, null],
        endAt: ["150", null, "350", null, null],
        musics: [[song], null, [song], null, null],
    };

    it("fills CN schedule and name in all.6.json and leaves other fields and events untouched", async () => {
        jest.mocked(fetchBestdoriEventsAll6).mockResolvedValue({ "1": bestdoriDetail, "2": { eventName: ["Historical"] } });
        jest.mocked(eventInfoService.getEventInfoList).mockResolvedValue({ "1": localEvent, "9": localEvent });
        const result = await getBestdoriCompatibleEventList();
        expect(Object.keys(result)).toEqual(["1", "2"]);
        expect(result["1"].eventName).toEqual(["JP", null, "TW", "新活动", null]);
        expect(result["1"].startAt).toEqual(["100", null, "300", "1789000000000", null]);
        expect(result["1"].endAt).toEqual(["150", null, "350", "1789600000000", null]);
        expect(result["1"].bannerAssetBundleName).toBe("banner");
        expect(result["2"]).toEqual({ eventName: ["Historical"] });
    });

    it("gives CN the JP song list once CN has a start time", async () => {
        jest.mocked(fetchBestdoriEventDetail).mockResolvedValue(bestdoriDetail);
        jest.mocked(eventInfoService.getEventInfoList).mockResolvedValue({ "1": localEvent });
        const result = await getBestdoriCompatibleEvent(1);
        expect(fetchBestdoriEventDetail).toHaveBeenCalledWith(1);
        expect(result.musics).toEqual([[song], null, [song], [song], null]);
        expect(result.startAt?.[3]).toBe("1789000000000");
    });

    it("keeps song lists Bestdori already has and leaves servers without a schedule empty", async () => {
        const cnSong = { musicId: 802 };
        jest.mocked(fetchBestdoriEventDetail).mockResolvedValue({
            ...bestdoriDetail,
            startAt: ["100", null, "300", "400", null],
            musics: [[song], null, [song], [cnSong], null],
        });
        jest.mocked(eventInfoService.getEventInfoList).mockResolvedValue({});
        expect((await getBestdoriCompatibleEvent(1)).musics).toEqual([[song], null, [song], [cnSong], null]);
    });

    it("serves Bestdori unchanged when the database fails", async () => {
        jest.mocked(fetchBestdoriEventDetail).mockResolvedValue(bestdoriDetail);
        jest.mocked(eventInfoService.getEventInfoList).mockRejectedValue(new Error("database offline"));
        expect(await getBestdoriCompatibleEvent(1)).toEqual(bestdoriDetail);
    });

    it("propagates Bestdori failures", async () => {
        jest.mocked(fetchBestdoriEventsAll6).mockRejectedValue(new Error("offline"));
        jest.mocked(eventInfoService.getEventInfoList).mockResolvedValue({});
        await expect(getBestdoriCompatibleEventList()).rejects.toThrow("offline");
    });
});
