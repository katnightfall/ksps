// Ours. The landing page's world select (landing/worldSelect.ts): what each row says, the order a
// column click gives, the world we recommend, the ping, and the favourites kept in the browser.
import assert from "node:assert/strict";
import { test } from "node:test";

import { readWorlds, type LandingWorld } from "../landing/landingApi";
import {
    activityText, botsLabel, buildRows, DEFAULT_SORT, displayName, FAVOURITES_KEY, flagFor, flagName, loadFavourites, measurePing, nextSort,
    pingLabel, pingLevel, pingUrl, placeText, playersLabel, recommend, recommendation, saveFavourites, sortRows, totals, typeText, worldLink,
    type FlagCode, type SortState, type WorldRow,
} from "../landing/worldSelect";

/**
 * /worlds.json as the master sends it today: world 1 is the default world, played at the bare
 * /play; world 5 can be played, but the master's board says it is down.
 */
const LIVE = {
    worlds: [
        { id: "1", name: "1 - Kat-Net - US Dallas", description: "Dallas", here: false, location: "Dallas", home: "/play", play: "/play",
            hiscores: "/hiscores", online: true, players: 0, bots: 1925, experienceRate: 25, default: true },
        { id: "2", name: "2 - Kat-Net - US Miami", description: "Miami", here: false, location: "Miami", home: "/play?world=2", play: "/play?world=2",
            hiscores: "/hiscores?world=2", online: true, players: 0, bots: 1925, experienceRate: 25 },
        { id: "3", name: "3 - Kat-Net - US NYC", description: "New York", here: false, location: "New York", home: "/play?world=3", play: "/play?world=3",
            hiscores: "/hiscores?world=3", online: true, players: 0, bots: 1925, experienceRate: 25 },
        { id: "4", name: "4 - Kat-Net - US SD", description: "South Dakota", here: false, location: "SD", home: "/play?world=4", play: "/play?world=4",
            hiscores: "/hiscores?world=4", online: true, players: 0, bots: 1925, experienceRate: 25 },
        { id: "5", name: "5 - Kat-Net - UK", description: "United Kingdom", here: false, location: "United Kindom", home: "/play?world=5", play: "/play?world=5",
            hiscores: "/hiscores?world=5", online: false, players: null, bots: null },
    ],
};
const live = (): LandingWorld[] => readWorlds(LIVE);

/** A world as readWorlds gives it, with what a test needs changed. */
const world = (fields: Partial<LandingWorld> = {}): LandingWorld => ({
    id: "w", number: 1, name: "1 - Kat-Net - US Dallas", description: "", location: "Dallas", here: false, isDefault: false, home: "/play?world=w",
    play: "/play?world=w", hiscores: "/hiscores?world=w", online: true, players: 0, bots: null, experienceRate: undefined, ...fields,
});

const PAGE = { origin: "https://rs.kat-net.us", protocol: "https:" };

test("the live list: its numbers, names, flags and places, and no activity where the description only says the place again", () => {
    const rows = buildRows(live(), new Map(), new Set());
    assert.deepEqual(rows.map((row) => [row.number, row.name, row.flag, row.place, row.activity, row.type, row.online]), [
        [1, "Kat-Net - US Dallas", "us", "Dallas", "", "25x XP", true],
        [2, "Kat-Net - US Miami", "us", "Miami", "", "25x XP", true],
        [3, "Kat-Net - US NYC", "us", "New York", "", "25x XP", true],
        // "South Dakota" is SD written out, and a US state; "United Kingdom" is the country of its flag.
        [4, "Kat-Net - US SD", "us", "SD", "", "25x XP", true],
        [5, "Kat-Net - UK", "gb", "United Kindom", "", "", false],
    ]);
    assert.deepEqual(live().map((entry) => playersLabel(entry)), ["No one", "No one", "No one", "No one", "Offline"]);
    assert.deepEqual(live().map(botsLabel), ["1,925 bots", "1,925 bots", "1,925 bots", "1,925 bots", ""]);
    assert.deepEqual(totals(live()), { players: 0, bots: 7700, online: 4, worlds: 5 });
    assert.deepEqual(live().map((entry) => pingUrl(entry, PAGE)), [
        "/w/1/api/world-info", "/w/2/api/world-info", "/w/3/api/world-info", "/w/4/api/world-info", "/w/5/api/world-info",
    ]);
    // No ping in yet: the default world.
    assert.deepEqual(rows.filter((row) => row.recommended).map((row) => row.number), [1]);
    // The rows' links: World 1, the default world played at the bare /play, by its id (worldLink).
    assert.deepEqual(rows.map((row) => row.link), ["/play?world=1", "/play?world=2", "/play?world=3", "/play?world=4", "/play?world=5"]);
    assert.deepEqual(live().map(worldLink), rows.map((row) => row.link));
});

test("a world's flag is the one the game's World Switcher draws for it", () => {
    const flag = (location: string, name = "Kat-Net") => flagFor(world({ location, name }));
    assert.equal(flag("Dallas"), "us");
    assert.equal(flag("South Dakota"), "us");
    assert.equal(flag("London 2"), "gb");
    assert.equal(flag("Frankfurt, DE"), "de");
    assert.equal(flag("Sydney"), "au");
    assert.equal(flag("Toronto 1"), "ca");
    assert.equal(flag("nl-ams"), "nl");
    assert.equal(flag("Stockholm"), "se");
    assert.equal(flag("Helsinki"), "fi");
    assert.equal(flag("", "Kat-Net London"), "gb", "a place in the name");
    assert.equal(flag("SD", "4 - Kat-Net - US SD"), "us", "the country code in capitals in the name");
    assert.equal(flag("node 3"), "unknown");
    assert.equal(flag(""), "unknown");
    const codes: FlagCode[] = ["us", "gb", "ca", "au", "nl", "se", "fi", "de", "unknown"];
    assert.deepEqual(codes.map(flagName), ["United States", "United Kingdom", "Canada", "Australia", "Netherlands", "Sweden", "Finland", "Germany", ""]);
});

test("a world's name without the number it starts with, when that number is its own", () => {
    const name = (text: string, number = 3) => displayName(world({ name: text, number }));
    assert.equal(name("3 - Kat-Net - US NYC"), "Kat-Net - US NYC");
    assert.equal(name("3. Kat-Net"), "Kat-Net");
    assert.equal(name("3: Kat-Net"), "Kat-Net");
    assert.equal(name("3 Kat-Net"), "Kat-Net");
    assert.equal(name("3 – Kat-Net"), "Kat-Net", "an en dash too");
    assert.equal(name("  3 - Kat-Net  "), "Kat-Net");
    assert.equal(name("03 - Kat-Net"), "Kat-Net");
    assert.equal(name("4 - Kat-Net"), "4 - Kat-Net", "another world's number stays");
    assert.equal(name("30 - Kat-Net"), "30 - Kat-Net");
    assert.equal(name("3.5x World"), "3.5x World", "a number that is not a numbering");
    assert.equal(name("3-Up Club"), "3-Up Club");
    assert.equal(name("Kat-Net 3"), "Kat-Net 3");
    assert.equal(name("3"), "3", "never empty: a name that is only its number stays");
    assert.equal(name("3 - "), "3 -");
    assert.equal(name(""), "World 3");
    assert.equal(name("   "), "World 3");
});

test("a world's place is its location as written", () => {
    assert.deepEqual(live().map(placeText), ["Dallas", "Miami", "New York", "SD", "United Kindom"]);
    assert.equal(placeText(world({ location: "  Dallas 8 " })), "Dallas 8");
    assert.equal(placeText(world({ location: "" })), "");
    assert.equal(placeText(readWorlds({ worlds: [{ id: "w" }] })[0]), "");
});

test("a world's activity: its description, unless that only says where the world is", () => {
    const activity = (description: string, fields: Partial<LandingWorld> = {}) => activityText(world({ description, ...fields }));
    // What a world is for stays, a place in it or not.
    for (const text of ["PvP world", "Skilling", "Trade - Free", "500 skill total", "Fresh start", "25x XP", "Dallas PvP", "PvP - US", "Bring us gold"]) {
        assert.equal(activity(text), text);
    }
    assert.equal(activity("  Skilling  "), "Skilling");
    assert.equal(activity("London"), "London", "a place, but not where this world's flag is");
    assert.equal(activity("Москва"), "Москва", "words in another script are not taken for nothing");
    // The place again, however it is written.
    for (const text of ["Dallas", " dallas. ", "DALLAS", "Dallas, Texas", "Dallas 2", "Texas", "US", "U.S.A.", "United States", "US Dallas", "Dállas"]) {
        assert.equal(activity(text), "", text);
    }
    // Nothing said, or the name said again.
    for (const text of ["", "-", "...", "1 - Kat-Net - US Dallas", "Kat-Net - US Dallas"]) assert.equal(activity(text), "", JSON.stringify(text));
    // The live worlds' quirks: a location written short, and one misspelt.
    assert.equal(activity("South Dakota", { location: "SD", name: "4 - Kat-Net - US SD" }), "");
    assert.equal(activity("South Dakota", { location: "SD", name: "4 - Kat-Net" }), "", "SD written out, even with no country in the name");
    assert.equal(activity("South Dakota, USA", { location: "SD", name: "4 - Kat-Net - US SD" }), "");
    assert.equal(activity("Sioux Falls, SD", { location: "SD", name: "4 - Kat-Net - US SD" }), "Sioux Falls, SD", "a town no table knows is more than the place");
    assert.equal(activity("United Kingdom", { location: "United Kindom", name: "5 - Kat-Net - UK" }), "");
    assert.equal(activity("U.K.", { location: "United Kindom", name: "5 - Kat-Net - UK" }), "");
    assert.equal(activity("United Kindom", { location: "United Kindom", name: "5 - Kat-Net - UK" }), "");
    assert.equal(activity("PvP world", { location: "United Kindom", name: "5 - Kat-Net - UK" }), "PvP world");
    // A US state, by its code or its name.
    assert.equal(activity("California", { location: "CA", name: "Kat-Net" }), "", "CA is California here, not only Canada");
    assert.equal(activity("West Virginia", { location: "Charleston, WV", name: "Kat-Net - US" }), "");
    // A place no table knows is still the place when it is the location.
    assert.equal(activity("Mars Base", { location: "Mars Base", name: "Kat-Net" }), "");
    assert.equal(activity("Mars", { location: "Moon", name: "Kat-Net" }), "Mars");
    assert.equal(activity("Dallas", { location: "", name: "Kat-Net" }), "Dallas", "no country known: a place is not taken away");
    assert.equal(activity("Dallas", { location: "", name: "Kat-Net Chicago" }), "", "the country from the name");
});

test("a world's type is its experience rate", () => {
    const type = (experienceRate: number | undefined) => typeText(world({ experienceRate }));
    assert.equal(type(25), "25x XP");
    assert.equal(type(10), "10x XP");
    assert.equal(type(1), "1x XP");
    assert.equal(type(1.5), "1.5x XP");
    assert.equal(type(2.25), "2.25x XP");
    assert.equal(type(1.3333), "1.33x XP");
    assert.equal(type(0.5), "0.5x XP");
    assert.equal(type(10000), "10,000x XP");
    assert.equal(type(undefined), "");
    assert.equal(type(0), "");
    assert.equal(type(-2), "");
    assert.equal(type(Number.NaN), "");
    assert.equal(type(0.001), "", "too small to say");
});

test("who is on a world, and its bots, in words", () => {
    assert.equal(playersLabel(world({ online: false, players: null })), "Offline");
    assert.equal(playersLabel(world({ online: true, players: null })), "Online");
    assert.equal(playersLabel(world({ online: true, players: 0 })), "No one");
    assert.equal(playersLabel(world({ online: true, players: 1 })), "1 player");
    assert.equal(playersLabel(world({ online: true, players: 1234 })), "1,234 players");
    // A row that knows better: the board said down, but the world answered a ping.
    assert.equal(playersLabel(world({ online: false, players: null }), true), "Online");
    assert.equal(playersLabel(world({ online: true, players: 3 }), false), "Offline");
    assert.equal(botsLabel(world({ bots: 1925 })), "1,925 bots");
    assert.equal(botsLabel(world({ bots: 1 })), "1 bot");
    assert.equal(botsLabel(world({ bots: 0 })), "");
    assert.equal(botsLabel(world({ bots: null })), "");
});

test("totals: everyone on the worlds that are up, bots apart", () => {
    const worlds = readWorlds({ worlds: [
        { id: "a", online: true, players: 14, bots: 1925 }, { id: "b", online: true, players: null, bots: 3 },
        { id: "c", online: false, players: null, bots: null }, { id: "d", online: true, players: 1 },
    ] });
    assert.deepEqual(totals(worlds), { players: 15, bots: 1928, online: 3, worlds: 4 });
    assert.deepEqual(totals([]), { players: 0, bots: 0, online: 0, worlds: 0 });
});

test("where a world is timed from this page", () => {
    const [standard, carried] = live();
    assert.equal(pingUrl(standard, PAGE), "/w/1/api/world-info", "the default world: carried at /w/<id> as well as at the bare address");
    assert.equal(pingUrl(carried, PAGE), "/w/2/api/world-info");
    assert.equal(pingUrl(carried, { origin: "http://localhost:3000", protocol: "http:" }), "/w/2/api/world-info");
    // The world a site runs itself (not on the master, where none is "here"): its own /api.
    const own = readWorlds({ worlds: [{ id: "kat-net", here: true, home: "/", play: "/play", hiscores: "/hiscores" }] })[0];
    assert.equal(pingUrl(own, PAGE), "/api/world-info");

    // A world with its own https site.
    const direct = readWorlds({ worlds: [{ id: "two", home: "https://two.example.com/", play: "https://two.example.com/play",
        hiscores: "https://two.example.com/hiscores" }] })[0];
    assert.equal(pingUrl(direct, PAGE), "https://two.example.com/api/world-info");
    assert.equal(pingUrl({ ...direct, home: "https://two.example.com" }, PAGE), "https://two.example.com/api/world-info", "read as https://two.example.com/");
    assert.equal(pingUrl({ ...direct, home: "https://two.example.com:8443/", play: "https://two.example.com:8443/play" }, PAGE),
        "https://two.example.com:8443/api/world-info");
    assert.equal(pingUrl(direct, { origin: "https://two.example.com", protocol: "https:" }), "/api/world-info", "on its own site");

    // An http world: never from an https page (the browser refuses mixed content); from an http page, yes.
    const plain = readWorlds({ worlds: [{ id: "three", home: "http://three.example.com:5000/", play: "http://three.example.com:5000/play" }] })[0];
    assert.equal(pingUrl(plain, PAGE), null);
    assert.equal(pingUrl(plain, { origin: "http://localhost:3000", protocol: "http:" }), "http://three.example.com:5000/api/world-info");

    // A world played through another site's master: that master's /w/<id>.
    const elsewhere = { ...carried, home: "https://rs.kat-net.us/play?world=2", play: "https://rs.kat-net.us/play?world=2" };
    assert.equal(pingUrl(elsewhere, { origin: "https://world.example.com", protocol: "https:" }), "https://rs.kat-net.us/w/2/api/world-info");
    assert.equal(pingUrl(elsewhere, PAGE), "/w/2/api/world-info", "an absolute link to this very site");

    // Ids that are not ids, and links that are not the world's.
    assert.equal(pingUrl({ ...carried, id: "Bad Id", play: "/play" }, PAGE), null);
    assert.equal(pingUrl({ ...carried, id: "../admin", play: "/play" }, PAGE), null);
    assert.equal(pingUrl({ ...carried, id: "x".repeat(41), play: "/play" }, PAGE), null);
    assert.equal(pingUrl({ ...carried, id: "" }, PAGE), null);
    assert.equal(pingUrl({ ...carried, play: "/play?world=3" }, PAGE), null, "a link to another world's game");
    assert.equal(pingUrl({ ...carried, play: "/hiscores" }, PAGE), null);
    assert.equal(pingUrl({ ...carried, home: "/", play: "https://evil.example.com/play?world=3" }, PAGE), null);
    assert.equal(pingUrl({ ...direct, play: "https://evil.example.com/play" }, PAGE), null, "home on one site, game on another");
    assert.equal(pingUrl({ ...direct, home: "https://two.example.com/news" }, PAGE), null);
    assert.equal(pingUrl({ ...direct, play: "https://two.example.com/play?next=x" }, PAGE), null);
    assert.equal(pingUrl({ ...direct, home: "https://user:secret@two.example.com/", play: "https://user:secret@two.example.com/play" }, PAGE), null);
    assert.equal(pingUrl({ ...direct, home: "javascript:alert(1)", play: "javascript:alert(1)" }, PAGE), null);
    // What readWorlds does with a link that is not one: the plain /play, timed under the world's own id.
    assert.equal(pingUrl(readWorlds({ worlds: [{ id: "two", play: "//evil.example.com/play" }] })[0], PAGE), "/w/two/api/world-info");
});

type Answer = number | { ms?: number; status?: number; body?: string } | Error;

/** A stand-in for fetch: each request answers the next of `answers` (a time in ms, an answer, or a throw), on a clock of its own. */
function network(answers: Answer[]) {
    let clock = 10_000;
    const asked: { url: string; init?: RequestInit }[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const answer = answers[asked.length];
        asked.push({ url: String(input), init });
        if (answer instanceof Error) throw answer;
        const reply: { ms?: number; status?: number; body?: string } = typeof answer === "number" ? { ms: answer } : answer ?? {};
        const { ms = 0, status = 200, body = '{"name":"1","flags":0}' } = reply;
        clock += ms;
        // A 204 has no body at all.
        return new Response(status === 204 ? null : body, { status, headers: { "Content-Type": status === 200 ? "application/json" : "text/plain" } });
    }) as typeof fetch;
    return { fetchImpl, now: () => clock, asked };
}

const timedOut = () => new DOMException("The operation was aborted due to timeout", "TimeoutError");

test("a ping: the fastest answer after the first, which also pays for the connection", async () => {
    const slowThenFast = network([300, 60, 55]);
    assert.equal(await measurePing("/w/2/api/world-info", slowThenFast.fetchImpl, slowThenFast.now), 55);
    assert.equal(slowThenFast.asked.length, 3, "one after another, three times");
    for (const { url, init } of slowThenFast.asked) {
        assert.match(url, /^\/w\/2\/api\/world-info\?t=\d+$/);
        assert.equal(init?.cache, "no-store");
        assert.ok(init?.signal instanceof AbortSignal, "each with a time limit");
        assert.equal(init?.signal?.aborted, false);
        assert.equal(init?.headers, undefined, "a plain GET: a world answers no preflight");
    }
    assert.equal(new Set(slowThenFast.asked.map(({ url }) => url)).size, 3, "each with its own cache-buster");

    const rounded = network([100, 51.4, 51.6]);
    assert.equal(await measurePing("/w/2/api/world-info", rounded.fetchImpl, rounded.now), 51);
    const once = network([300.4]);
    assert.equal(await measurePing("/w/2/api/world-info", once.fetchImpl, once.now, 1), 300, "one sample: the first");
    const query = network([10, 10, 10]);
    await measurePing("https://two.example.com/api/world-info?x=1", query.fetchImpl, query.now);
    assert.match(query.asked[0].url, /^https:\/\/two\.example\.com\/api\/world-info\?x=1&t=\d+$/);
    const odd = network([10, 10, 10]);
    await measurePing("/w/2/api/world-info", odd.fetchImpl, odd.now, Number.NaN);
    assert.equal(odd.asked.length, 3, "a sample count that is not one: three");
});

test("a ping counts only answers: 2xx with JSON; a refusal ends it", async () => {
    const ping = async (answers: Answer[]) => {
        const { fetchImpl, now, asked } = network(answers);
        return [await measurePing("/w/9/api/world-info", fetchImpl, now), asked.length];
    };
    const noSuchWorld = { ms: 40, status: 404, body: "There is no such world." };
    const notAnswering = { ms: 40, status: 502, body: "That world is not answering. It may be starting." };
    // The master's 404 or 502 is no answer, and the next request would get it too: one request
    // (and one line in the browser's console) per world a round, not three.
    assert.deepEqual(await ping([noSuchWorld, 70, 65]), [null, 1], "the master's 404 text is no answer");
    assert.deepEqual(await ping([notAnswering, 70, 65]), [null, 1]);
    assert.deepEqual(await ping([{ ms: 40, status: 503, body: "{}" }, 70, 65]), [null, 1], "not 2xx, JSON or not");
    assert.deepEqual(await ping([80, notAnswering, 65]), [80, 2], "no later answer: the first");
    assert.deepEqual(await ping([80, 60, notAnswering]), [60, 3]);
    const page = { ms: 30, body: "<!doctype html><title>Kat-Net</title>" };
    assert.deepEqual(await ping([page, page, { ms: 20, body: "" }]), [null, 3], "a 200 that is not JSON (a web page) is no answer");
    assert.deepEqual(await ping([page, 35, page]), [35, 3]);
    assert.deepEqual(await ping([{ ms: 40, status: 204, body: "" }, 30, 25]), [25, 3]);
});

test("a ping when requests fail or run out of time, and it never throws", async () => {
    const ping = async (answers: Answer[]) => {
        const { fetchImpl, now, asked } = network(answers);
        return [await measurePing("/w/2/api/world-info", fetchImpl, now), asked.length];
    };
    assert.deepEqual(await ping([new TypeError("Failed to fetch"), 90, 70]), [70, 3]);
    assert.deepEqual(await ping([new TypeError("Failed to fetch"), new TypeError("Failed to fetch"), new TypeError("Failed to fetch")]), [null, 3]);
    // Out of time: no more waiting on that world.
    assert.deepEqual(await ping([timedOut(), 50, 50]), [null, 1]);
    assert.deepEqual(await ping([250, timedOut(), 50]), [250, 2], "the first answer stands");
    assert.deepEqual(await ping([250, 90, new DOMException("This operation was aborted", "AbortError")]), [90, 3]);

    // Nothing to ask with, or a clock that fails: no answer, no error.
    assert.equal(await measurePing("/w/2/api/world-info", null as unknown as typeof fetch, () => 0), null);
    assert.equal(await measurePing("/w/2/api/world-info", (() => { throw new Error("no"); }) as typeof fetch, () => 0), null);
    assert.equal(await measurePing("/w/2/api/world-info", (async () => undefined) as unknown as typeof fetch, () => 0), null);
    const { fetchImpl } = network([10, 10, 10]);
    assert.equal(await measurePing("/w/2/api/world-info", fetchImpl, () => { throw new Error("no clock"); }), null);
    let clock = 1000;
    const backwards = (async () => { clock -= 5; return new Response("{}"); }) as typeof fetch;
    assert.equal(await measurePing("/w/2/api/world-info", backwards, () => clock), null, "a time below zero is not a time");
    assert.equal(await measurePing(undefined as unknown as string, fetchImpl, () => 0), null);
});

test("how a ping reads", () => {
    assert.deepEqual([0, 51, 99.9, 100, 199, 200, 1500].map(pingLevel), ["good", "good", "good", "fair", "fair", "poor", "poor"]);
    assert.deepEqual([null, undefined, Number.NaN, -1, Number.POSITIVE_INFINITY].map(pingLevel), ["unknown", "unknown", "unknown", "unknown", "unknown"]);
    assert.equal(pingLabel(undefined), "…", "not measured yet");
    assert.equal(pingLabel(null), "–", "no answer");
    assert.equal(pingLabel(51), "51 ms");
    assert.equal(pingLabel(51.4), "51 ms");
    assert.equal(pingLabel(0), "0 ms");
    assert.equal(pingLabel(1234), "1,234 ms");
    assert.equal(pingLabel(Number.NaN), "–");
});

/** A storage like localStorage, in memory. */
function memoryStorage() {
    const kept = new Map<string, string>();
    return { kept, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, String(value)); } };
}

test("favourite worlds are kept in this browser, read with care", () => {
    const storage = memoryStorage();
    assert.deepEqual([...loadFavourites(storage)], [], "none yet");
    saveFavourites(storage, new Set(["2", "5"]));
    assert.equal(storage.kept.get(FAVOURITES_KEY), '["2","5"]');
    assert.equal(FAVOURITES_KEY, "kat-net:favourite-worlds");
    assert.deepEqual([...loadFavourites(storage)], ["2", "5"]);
    // Only world ids, each once; a single id given as a string is one id.
    saveFavourites(storage, ["2", "Bad Id", "../admin", "", "x".repeat(41), 5 as unknown as string, "new-york", "2"]);
    assert.deepEqual(JSON.parse(storage.kept.get(FAVOURITES_KEY)!), ["2", "new-york"]);
    saveFavourites(storage, "12");
    assert.deepEqual(JSON.parse(storage.kept.get(FAVOURITES_KEY)!), ["12"]);
    // At most 50: the latest.
    saveFavourites(storage, Array.from({ length: 60 }, (_, index) => `w${index}`));
    const kept = JSON.parse(storage.kept.get(FAVOURITES_KEY)!);
    assert.equal(kept.length, 50);
    assert.deepEqual([kept[0], kept[49]], ["w10", "w59"]);
    storage.kept.set(FAVOURITES_KEY, JSON.stringify(Array.from({ length: 60 }, (_, index) => `w${index}`)));
    assert.equal(loadFavourites(storage).size, 50);
    // What is kept is not ours, or not readable.
    for (const stored of ["{ not json", '{"2":true}', '"2"', "null", "", '[2, null, {"id":"2"}, "3"]']) {
        storage.kept.set(FAVOURITES_KEY, stored);
        assert.deepEqual([...loadFavourites(storage)], stored.startsWith("[") ? ["3"] : [], stored);
    }
    // No storage at all, or one that refuses (a private window, blocked site data, full).
    assert.deepEqual([...loadFavourites(null)], []);
    assert.deepEqual([...loadFavourites(undefined)], []);
    const refusing = { getItem: () => { throw new DOMException("denied", "SecurityError"); }, setItem: () => { throw new DOMException("full", "QuotaExceededError"); } };
    assert.deepEqual([...loadFavourites(refusing)], []);
    assert.doesNotThrow(() => saveFavourites(refusing, ["2"]));
    assert.doesNotThrow(() => saveFavourites(null, ["2"]));
    assert.doesNotThrow(() => saveFavourites(undefined, ["2"]));
    assert.doesNotThrow(() => saveFavourites(storage, (function* () { yield "2"; throw new Error("broken"); })()));
    assert.deepEqual([...loadFavourites({} as Storage)], [], "no getItem");
});

test("a column's heading: the same column turns round, another starts ascending", () => {
    assert.deepEqual(DEFAULT_SORT, { key: "world", descending: false });
    assert.equal(Object.isFrozen(DEFAULT_SORT), true);
    assert.deepEqual(nextSort(DEFAULT_SORT, "world"), { key: "world", descending: true });
    assert.deepEqual(nextSort({ key: "world", descending: true }, "world"), { key: "world", descending: false });
    assert.deepEqual(nextSort({ key: "world", descending: true }, "ping"), { key: "ping", descending: false });
    assert.deepEqual(nextSort({ key: "players", descending: false }, "players"), { key: "players", descending: true });
});

/** Five worlds with players, activities, rates and pings that differ; world 4 states no location. */
function sortable(favourites: string[] = []): WorldRow[] {
    const worlds = readWorlds({ worlds: [
        { ...LIVE.worlds[0], players: 14 },
        { ...LIVE.worlds[1], players: 3, description: "Skilling" },
        { ...LIVE.worlds[2], players: 0, description: "PvP world", experienceRate: 10 },
        { ...LIVE.worlds[3], players: 1, experienceRate: 50, location: undefined },
        LIVE.worlds[4],
    ] });
    // World 3 did not answer; world 4 is not measured yet; world 5 answered although the board says it is down.
    const pings = new Map<string, number | null>([["1", 51], ["2", 74], ["3", null], ["5", 165]]);
    return buildRows(worlds, pings, new Set(favourites));
}
const order = (rows: WorldRow[], key: SortState["key"], descending = false) => sortRows(rows, { key, descending }).map((row) => row.number);

test("the rows in each column's order, what is not known last both ways, ties by number", () => {
    const rows = sortable();
    assert.deepEqual(rows.map((row) => [row.number, row.place, row.activity, row.type, row.ping, row.online]), [
        [1, "Dallas", "", "25x XP", 51, true], [2, "Miami", "Skilling", "25x XP", 74, true], [3, "New York", "PvP world", "10x XP", null, true],
        [4, "", "", "50x XP", undefined, true], [5, "United Kindom", "", "", 165, true],
    ]);
    assert.equal(rows[3].flag, "us", "no location: the country code in the name");
    assert.deepEqual(order(rows, "world"), [1, 2, 3, 4, 5]);
    assert.deepEqual(order(rows, "world", true), [5, 4, 3, 2, 1]);
    // People only, bots aside; world 5 said no count.
    assert.deepEqual(order(rows, "players"), [3, 4, 2, 1, 5]);
    assert.deepEqual(order(rows, "players", true), [1, 2, 4, 3, 5]);
    // No answer (3) and not measured (4) last, by number.
    assert.deepEqual(order(rows, "ping"), [1, 2, 5, 3, 4]);
    assert.deepEqual(order(rows, "ping", true), [5, 2, 1, 3, 4]);
    // By rate; 1 and 2 are both 25x; world 5 did not say.
    assert.deepEqual(order(rows, "type"), [3, 1, 2, 4, 5]);
    assert.deepEqual(order(rows, "type", true), [4, 1, 2, 3, 5]);
    assert.deepEqual(order(rows, "activity"), [3, 2, 1, 4, 5]);
    assert.deepEqual(order(rows, "activity", true), [2, 3, 1, 4, 5]);
    // By what the cell shows: the place as written; world 4 has none, so its country (United States).
    assert.deepEqual(order(rows, "location"), [1, 2, 3, 5, 4]);
    assert.deepEqual(order(rows, "location", true), [4, 5, 3, 2, 1]);
    assert.deepEqual(rows.map((row) => row.number), [1, 2, 3, 4, 5], "the rows given are left as they were");
    assert.deepEqual(order(rows, "nonsense" as SortState["key"]), [1, 2, 3, 4, 5], "a column that is not one: by number");
});

test("favourites come first, in the column's order, whichever the direction", () => {
    const rows = sortable(["3", "5"]);
    assert.deepEqual(rows.map((row) => row.favourite), [false, false, true, false, true]);
    assert.deepEqual(order(rows, "world"), [3, 5, 1, 2, 4]);
    assert.deepEqual(order(rows, "world", true), [5, 3, 4, 2, 1]);
    assert.deepEqual(order(rows, "ping"), [5, 3, 1, 2, 4], "unknown last within the favourites too");
    assert.deepEqual(order(rows, "ping", true), [5, 3, 2, 1, 4]);
    assert.deepEqual(order(rows, "players", true), [3, 5, 1, 2, 4]);
});

test("the location column sorts by what its cells show: the place, else the flag's country, as people read them", () => {
    const rows = buildRows(readWorlds({ worlds: [
        { id: "a", name: "Kat-Net", location: "london 2", online: true },
        { id: "b", name: "Kat-Net", location: "London 10", online: true },
        { id: "c", name: "Kat-Net London", online: true },
        { id: "d", name: "Kat-Net Dallas", online: true },
        { id: "e", name: "Kat-Net", location: "Amsterdam", online: true },
        { id: "f", name: "Kat-Net", online: true },
    ] }), new Map(), new Set());
    // No place: its country ("United Kingdom", "United States") among the places; no country at all last, both ways.
    assert.deepEqual(order(rows, "location"), [5, 1, 2, 3, 4, 6]);
    assert.deepEqual(order(rows, "location", true), [4, 3, 2, 1, 5, 6]);
    // The same place in two countries: by country.
    const twice = buildRows(readWorlds({ worlds: [
        { id: "a", name: "Kat-Net US", location: "Springfield", online: true },
        { id: "b", name: "Kat-Net UK", location: "Springfield", online: true },
    ] }), new Map(), new Set());
    assert.deepEqual(order(twice, "location"), [2, 1]);
});

test("sorting is stable: rows alike keep the order they came in", () => {
    const [a, b] = buildRows([world({ id: "a" }), world({ id: "b" })], new Map(), new Set());
    assert.deepEqual(sortRows([a, b], { key: "world", descending: true }).map((row) => row.world.id), ["a", "b"]);
    assert.deepEqual(sortRows([b, a], { key: "activity", descending: false }).map((row) => row.world.id), ["b", "a"]);
});

test("the recommended world: the lowest ping, near-ties to the emptier world, else the default world", () => {
    const rows = (pings: [string, number | null][], worlds: LandingWorld[] = live()) => buildRows(worlds, new Map(pings), new Set());
    const pick = (list: WorldRow[]) => recommend(list)?.number;
    const marked = (list: WorldRow[]) => list.filter((row) => row.recommended).map((row) => row.number);

    // No ping in yet: the default world, when it is up; else the first world up.
    assert.equal(pick(rows([])), 1);
    const withoutDefault = live().map((entry) => (entry.isDefault ? { ...entry, online: false } : entry));
    assert.equal(pick(rows([], withoutDefault)), 2);
    assert.equal(pick(rows([], [...withoutDefault].reverse())), 2, "by number, not by the order of the list");
    // No world answered: as if none were in.
    assert.equal(pick(rows([["1", null], ["2", null], ["3", null], ["4", null], ["5", null]])), 1);

    // The lowest ping, among the worlds that answered.
    assert.deepEqual(marked(rows([["1", 120], ["2", 74], ["3", 95], ["4", null], ["5", 165]])), [2]);
    assert.deepEqual(marked(rows([["3", 95]])), [3], "the pings in so far");
    // Within 15 ms of the best is a tie: fewer players, then the lower number.
    const busy = readWorlds({ worlds: LIVE.worlds.map((entry, index) => ({ ...entry, players: [14, 3, 0, 1, null][index] })) });
    assert.equal(pick(rows([["1", 80], ["2", 74], ["3", 89], ["4", 140]], busy)), 3);
    assert.equal(pick(rows([["1", 80], ["2", 74], ["3", 90], ["4", 140]], busy)), 2, "16 ms slower is slower");
    assert.equal(pick(rows([["1", 60], ["2", 60]])), 1, "the same players: the lower number");
    assert.equal(pick(rows([["4", 60], ["5", 58]], busy)), 4, "a world that did not say how many are on comes after one that did");
    // The board says world 5 is down, but it answered: it is up, and can be the pick.
    const answered = rows([["5", 40], ["1", 60]]);
    assert.equal(answered[4].online, true);
    assert.equal(playersLabel(answered[4].world, answered[4].online), "Online");
    assert.deepEqual(marked(answered), [5]);

    // Nothing up: nothing to recommend.
    const down = live().map((entry) => ({ ...entry, online: false }));
    assert.equal(pick(rows([], down)), undefined);
    assert.equal(pick(rows([["1", null], ["2", null]], down)), undefined);
    assert.deepEqual(marked(rows([], down)), []);
    assert.equal(recommend([]), undefined);
});

test("why the world is recommended: its ping, or no ping to go by", () => {
    const rows = (pings: [string, number | null][]) => buildRows(live(), new Map(pings), new Set());
    const why = (list: WorldRow[]) => list.filter((row) => row.recommended).map((row) => [row.number, row.recommendedBy]);
    assert.deepEqual(why(rows([["1", 120], ["2", 74]])), [[2, "ping"]]);
    assert.deepEqual(recommendation(rows([["1", 120], ["2", 74]]))?.reason, "ping");
    // No ping in yet, and none answered at all: the default world, by default.
    assert.deepEqual(why(rows([])), [[1, "default"]]);
    assert.deepEqual(why(rows([["1", null], ["2", null], ["3", null], ["4", null], ["5", null]])), [[1, "default"]]);
    // Only the recommended row says why.
    assert.deepEqual(rows([["2", 74]]).filter((row) => row.recommendedBy !== undefined).map((row) => row.number), [2]);
    assert.equal(recommendation([]), undefined);
});
