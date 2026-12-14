import Koa from "koa";
import request from "supertest";
import { eventRouter } from "@/router/event";
import { getBestdoriCompatibleEvent, getBestdoriCompatibleEventList } from "@/services";

jest.mock("@/services", () => ({
    getEventList: jest.fn(),
    getBestdoriCompatibleEvent: jest.fn(),
    getBestdoriCompatibleEventList: jest.fn(),
}));

const app = new Koa().use(eventRouter.routes());

beforeEach(() => jest.resetAllMocks());

it("serves the Bestdori-compatible event list at all.6.json", async () => {
    jest.mocked(getBestdoriCompatibleEventList).mockResolvedValue({ "332": { eventName: ["JP"] } });
    const response = await request(app.callback()).get("/events/all.6.json");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ "332": { eventName: ["JP"] } });
});

it("serves a Bestdori-compatible event detail at {eventId}.json", async () => {
    jest.mocked(getBestdoriCompatibleEvent).mockResolvedValue({ eventName: ["JP"] });
    const response = await request(app.callback()).get("/events/332.json");
    expect(response.status).toBe(200);
    expect(getBestdoriCompatibleEvent).toHaveBeenCalledWith(332);
});

it.each(["all.5.json", "332", "abc.json"])("returns 404 for %s", async (file) => {
    const response = await request(app.callback()).get(`/events/${file}`);
    expect(response.status).toBe(404);
    expect(getBestdoriCompatibleEvent).not.toHaveBeenCalled();
    expect(getBestdoriCompatibleEventList).not.toHaveBeenCalled();
});
