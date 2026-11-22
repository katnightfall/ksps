// Ours. Our build lists only the worlds on our master's list (REACT_APP_RELAY_WORLDS=false in
// deploy/settings.env). The login screen's world picker and the in-game World Switcher (which
// shows the same list) never show the public rsps.app directory's worlds, and no address opens
// one of them. Unset, the client works as upstream's does: each check below shows both.
import assert from "node:assert/strict";

import { getBrowserHostWorldConfig, listsRelayWorlds } from "../config/clientEnv";
import { LoginState } from "../game/login/LoginState";
import { FALLBACK_SERVERS, SERVER_LIST_URL } from "../game/login/renderer/constants";
import { handleServerListClick } from "../game/login/renderer/input/mouseClick";
import { drawServerListOverlay } from "../game/login/renderer/render/serverListOverlay";
import { fetchServerList, refreshServerList } from "../game/login/renderer/serverList";
import type { ServerListEntry } from "../game/login/renderer/types";
import {
    getClientPreference, resetClientPreferencesCache, setClientPreference, type LastServerPreference,
} from "../game/preferences/ClientPreferences";
import { switcherWorlds } from "../game/worldswitcher/worldList";
import { setServerUrl } from "../network/serverConnection/outgoing/connectionInfo";
import { state as connectionState } from "../network/serverConnection/state";

// What deploy/settings.env sets for the client, and nothing else that changes the list.
process.env.REACT_APP_SAME_ORIGIN_GAME = "true";
process.env.REACT_APP_DEFAULT_SERVER_NAME = "Kat-Net";
for (const key of [
    "REACT_APP_RELAY_WORLDS", "REACT_APP_SERVERS_JSON", "REACT_APP_DEFAULT_SERVER_ADDRESS", "REACT_APP_DEFAULT_WS_URL",
    "REACT_APP_DEFAULT_SERVER_SECURE", "REACT_APP_WEBRTC_SIGNAL_URL", "REACT_APP_WEBRTC_ICE_SERVERS",
]) delete process.env[key];

/** The setting as our build has it, and unset as upstream's client has it. */
const OURS = "false";
const UPSTREAM = undefined;
function setRelayWorlds(value: string | undefined): void {
    if (value === undefined) delete process.env.REACT_APP_RELAY_WORLDS;
    else process.env.REACT_APP_RELAY_WORLDS = value;
}

/** A page on our site, https://rs.kat-net.us/play, unless `location` says otherwise. */
function onPage(location: Record<string, string> = {}): void {
    (globalThis as any).window = {
        location: { protocol: "https:", host: "rs.kat-net.us", hostname: "rs.kat-net.us", pathname: "/play", search: "", ...location },
    };
}

/** fetch that answers each listed address with its JSON, and fails for any other. It keeps what was asked. */
const realFetch = globalThis.fetch;
function stubFetch(answers: Record<string, unknown>): string[] {
    const asked: string[] = [];
    globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        asked.push(url);
        if (!Object.prototype.hasOwnProperty.call(answers, url)) throw new TypeError(`fetch failed: ${url}`);
        return { ok: true, json: async () => structuredClone(answers[url]) } as Response;
    }) as typeof fetch;
    return asked;
}

/** A WebSocket that opens at once, as a world that answers does. It keeps the address each was opened to. */
const probed: string[] = [];
class OpeningWebSocket {
    private readonly listeners: Record<string, () => void> = {};
    constructor(url: string) {
        probed.push(url);
        setTimeout(() => this.listeners.open?.(), 0);
    }
    addEventListener(type: string, listener: () => void): void {
        this.listeners[type] = listener;
    }
    close(): void {}
}
const realWebSocket = globalThis.WebSocket;
(globalThis as any).WebSocket = OpeningWebSocket;

/** /servers.json as our master gives it to a page on https://rs.kat-net.us (deploy/worlds.mjs serverList). */
const OUR_LIST = [
    { name: "1 - Kat-Net - US Dallas", address: "rs.kat-net.us", secure: true, maxPlayers: 2047, id: "1", number: 1, location: "Dallas" },
    { name: "2 - Kat-Net - US Miami", address: "rs.kat-net.us/w/2", secure: true, maxPlayers: 2047, id: "2", number: 2, location: "Miami" },
    { name: "3 - Kat-Net - US NYC", address: "rs.kat-net.us/w/3", secure: true, maxPlayers: 2047, id: "3", number: 3, location: "New York" },
    { name: "4 - Kat-Net - US SD", address: "rs.kat-net.us/w/4", secure: true, maxPlayers: 2047, id: "4", number: 4, location: "SD" },
    { name: "5 - Kat-Net - UK", address: "rs.kat-net.us/w/5", secure: true, maxPlayers: 2047, id: "5", number: 5, location: "United Kindom" },
];
/** Its /worlds.json beside it: who is on each world. World 5 is offline. */
const BOARD_URL = SERVER_LIST_URL.replace(/servers\.json$/, "worlds.json");
const OUR_BOARD = {
    worlds: OUR_LIST.map(({ id }) => (id === "5" ? { id, online: false, players: null } : { id, online: true, players: Number(id) * 2 })),
};
/** The public relay directory: somebody else's worlds, one played through the relay and one at its own address. */
const RELAY_DIRECTORY = "https://worlds.rsps.app/worlds";
const RELAY_WORLDS = {
    worlds: [
        { worldId: "toby", name: "TobyScape", ownerUsername: "toby", playerCount: 12 },
        { worldId: "world-1", name: "Dedicated", ownerUsername: "alice", transport: "websocket", webSocketUrl: "wss://game.example.com/game?world=1", playerCount: 4 },
    ],
};
const EVERY_ANSWER = { [SERVER_LIST_URL]: OUR_LIST, [BOARD_URL]: OUR_BOARD, [RELAY_DIRECTORY]: RELAY_WORLDS };

/** The login screen's list as LoginRenderer starts it. */
function newHost(): any {
    return { serverList: [...FALLBACK_SERVERS], serverListFetched: false, probing: false, probed: false };
}
/** Where a page on our site is before a world is picked: the master's default world. */
const ON_DEFAULT = { serverAddress: "rs.kat-net.us", serverSecure: true, serverTransport: "websocket" as const, serverName: "Kat-Net" };
const named = (list: ServerListEntry[]) => list.map(({ name, address, secure }) => ({ name, address, secure }));
const where = (login: LoginState) =>
    [login.serverName, login.serverAddress, login.serverSecure, login.serverTransport, login.serverSignalUrl, login.serverWorldId];

async function main(): Promise<void> {
    // ---- The setting ------------------------------------------------------------------------------
    for (const [value, expected] of [
        [undefined, true], ["", true], ["true", true], ["1", true], ["yes", true], ["on", true], ["maybe", true],
        ["false", false], ["0", false], ["no", false], ["off", false], [" FALSE ", false], ["Off", false], ["﻿false", false],
    ] as [string | undefined, boolean][]) {
        setRelayWorlds(value);
        assert.equal(listsRelayWorlds(), expected, `REACT_APP_RELAY_WORLDS=${JSON.stringify(value)}`);
    }

    // ---- What the picker and the World Switcher list ----------------------------------------------
    setRelayWorlds(OURS);
    {
        onPage();
        const asked = stubFetch(EVERY_ANSWER);
        probed.length = 0;
        const host = newHost();
        await fetchServerList(host);
        await refreshServerList(host);
        const list: ServerListEntry[] = host.serverList;
        assert.deepEqual(
            list.map(({ name, address, id, number, location }) => ({ name, address, id, number, location })),
            OUR_LIST.map(({ name, address, id, number, location }) => ({ name, address, id, number, location })),
            "exactly the worlds on our list",
        );
        assert.ok(list.every((server) => !server.relayDiscovered && server.ownerUsername === undefined && server.transport === "websocket"));
        assert.deepEqual(list.map((server) => server.playerCount), [2, 4, 6, 8, null], "with the board's counts");
        assert.deepEqual(asked, [SERVER_LIST_URL, BOARD_URL], "the relay directory is never asked");
        assert.deepEqual(probed, OUR_LIST.map(({ address }) => `wss://${address}`));
        const switcher = switcherWorlds(list, ON_DEFAULT);
        assert.deepEqual(switcher.worlds.map((world) => world.id), [1, 2, 3, 4, 5], "the World Switcher numbers only ours");
        assert.equal(switcher.current, 1);

        // Refresh (the picker's button, or the World Switcher opening again) asks the same.
        await refreshServerList(host);
        assert.equal(host.serverList.length, 5);
        assert.ok(!asked.includes(RELAY_DIRECTORY));
    }
    setRelayWorlds(UPSTREAM);
    {
        onPage();
        const asked = stubFetch(EVERY_ANSWER);
        const host = newHost();
        await fetchServerList(host);
        await refreshServerList(host);
        assert.ok(asked.includes(RELAY_DIRECTORY), "upstream's client asks the relay directory");
        assert.deepEqual(host.serverList.map((server: ServerListEntry) => server.name), [...OUR_LIST.map(({ name }) => name), "TobyScape", "Dedicated"]);
        assert.deepEqual(host.serverList.slice(5).map((server: ServerListEntry) => server.relayDiscovered), [true, true]);
        assert.deepEqual(switcherWorlds(host.serverList, ON_DEFAULT).worlds.map((world) => world.id), [1, 2, 3, 4, 5, 6, 7]);
    }

    // ---- A list that didn't come ------------------------------------------------------------------
    // Our default world, which the login screen starts on, not the localhost "Local Development".
    setRelayWorlds(OURS);
    const localOnly = [{ name: "Local Development", address: "localhost:43594", secure: false }];
    for (const answers of [{}, { [SERVER_LIST_URL]: [] }, { [SERVER_LIST_URL]: localOnly }]) {
        onPage();
        stubFetch(answers);
        const host = newHost();
        await fetchServerList(host);
        assert.deepEqual(named(host.serverList), [{ name: "Kat-Net", address: "rs.kat-net.us", secure: true }], JSON.stringify(answers));
        assert.deepEqual(switcherWorlds(host.serverList, ON_DEFAULT), {
            worlds: [{ id: 1, properties: 1, activity: "Kat-Net", location: -1, population: 0, host: "rs.kat-net.us", index: 0 }],
            current: 1,
        });
    }
    // On the machine that runs the server, localhost is that machine: the fallback stays there.
    onPage({ protocol: "http:", host: "localhost:3000", hostname: "localhost" });
    stubFetch({});
    {
        const host = newHost();
        await fetchServerList(host);
        assert.deepEqual(named(host.serverList), named(FALLBACK_SERVERS));
    }
    setRelayWorlds(UPSTREAM);
    onPage();
    stubFetch({});
    {
        const host = newHost();
        await fetchServerList(host);
        assert.deepEqual(named(host.serverList), named(FALLBACK_SERVERS), "upstream's client keeps its fallback");
    }

    // ---- Addresses that name a relay world --------------------------------------------------------
    setRelayWorlds(OURS);
    const relayAddresses: Record<string, string>[] = [
        { pathname: "/play/browser-x" }, { pathname: "/browser-x" }, { pathname: "/host" },
        { search: "?browser-host-client=1&browser-host-world=x" },
    ];
    for (const location of relayAddresses) {
        onPage(location);
        assert.equal(getBrowserHostWorldConfig(), undefined, JSON.stringify(location));
    }
    onPage({ pathname: "/play/browser-x" });
    resetClientPreferencesCache();
    assert.deepEqual(where(new LoginState()), ["Kat-Net", "rs.kat-net.us", true, "websocket", undefined, undefined], "starts on our default world");
    setServerUrl("wss://rs.kat-net.us");
    assert.equal(connectionState.lastUrl, "wss://rs.kat-net.us");
    assert.equal(connectionState.webRtcConfig, undefined, "and connects there");

    setRelayWorlds(UPSTREAM);
    assert.deepEqual(getBrowserHostWorldConfig(), {
        signalUrl: "wss://worlds.rsps.app",
        iceServers: [{ urls: "stun:stun.rsps.app:3478" }],
        worldId: "browser-x",
    });
    assert.equal(new LoginState().serverName, "Browser World");
    onPage({ search: "?browser-host-client=1&browser-host-world=x" });
    assert.equal(getBrowserHostWorldConfig()?.worldId, "x");

    // ---- A relay world picked before --------------------------------------------------------------
    const relayPicks: LastServerPreference[] = [
        { name: "TobyScape", address: "worlds.rsps.app", secure: true, transport: "webrtc", signalUrl: "wss://worlds.rsps.app", worldId: "toby", iceServers: [] },
        { name: "Dedicated", address: "game.example.com/game?world=1", secure: true, transport: "websocket", signalUrl: "wss://worlds.rsps.app", worldId: "world-1", iceServers: [] },
    ];
    const ourPick: LastServerPreference = { name: "2 - Kat-Net - US Miami", address: "rs.kat-net.us/w/2", secure: true, transport: "websocket", iceServers: [] };
    onPage();
    setRelayWorlds(OURS);
    for (const pick of relayPicks) {
        resetClientPreferencesCache();
        setClientPreference("lastServer", pick);
        assert.deepEqual(where(new LoginState()), ["Kat-Net", "rs.kat-net.us", true, "websocket", undefined, undefined], pick.name);
        assert.equal(getClientPreference("lastServer"), undefined, `${pick.name} is forgotten`);
    }
    resetClientPreferencesCache();
    setClientPreference("lastServer", ourPick);
    assert.deepEqual(where(new LoginState()), [ourPick.name, ourPick.address, true, "websocket", undefined, undefined], "one of ours is kept");
    assert.equal(getClientPreference("lastServer")?.address, ourPick.address);

    setRelayWorlds(UPSTREAM);
    resetClientPreferencesCache();
    setClientPreference("lastServer", relayPicks[0]);
    assert.deepEqual(where(new LoginState()), ["TobyScape", "worlds.rsps.app", true, "webrtc", "wss://worlds.rsps.app", "toby"], "upstream's client goes back to it");
    resetClientPreferencesCache();

    // ---- A click in the picker --------------------------------------------------------------------
    // The panel is 380 wide from x 210, its one row from y 303 to 327, and an owner's name from x 360.
    const opened: string[] = [];
    (globalThis as any).window = { open: (url: string) => { opened.push(url); } };
    const clickHost = {
        probed: true,
        serverList: [{ name: "TobyScape", ownerUsername: "toby" }],
        canvasWidth: 800,
        canvasHeight: 600,
        contentScale: 1,
        layoutConfig: { isTouch: false, minTouchTarget: 44 },
        fontPlain12: { measure: (text: string) => text.length * 6 },
    } as any;
    setRelayWorlds(OURS);
    assert.deepEqual(handleServerListClick(clickHost, {} as any, 365, 310), { type: "select_server", index: 0 }, "a click on the owner's place picks the row");
    assert.deepEqual(opened, [], "and opens no profile");
    setRelayWorlds(UPSTREAM);
    assert.equal(handleServerListClick(clickHost, {} as any, 365, 310), undefined);
    assert.deepEqual(opened, ["https://rsps.app/public/u/toby"]);

    // ---- The picker as drawn ----------------------------------------------------------------------
    type Drawn = { text: string; x: number; color: string };
    const drawPicker = (servers: Partial<ServerListEntry>[]): Drawn[] => {
        const drawn: Drawn[] = [];
        const font = {
            draw: (_ctx: unknown, text: string, x: number, _y: number, color: string) => { drawn.push({ text, x, color }); },
            measure: (text: string) => text.length * 6,
        };
        const ctx = { save() {}, restore() {}, fillRect() {}, strokeRect() {}, createLinearGradient: () => ({ addColorStop() {} }) };
        const host = {
            fontBold12: font, fontPlain12: font, serverList: servers, probed: true, probing: false,
            canvasWidth: 800, canvasHeight: 600, renderScale: 1, renderOffsetX: 0, renderOffsetY: 0, renderSurfaceWidth: 800,
            textMeasureCache: new WeakMap(),
        };
        drawServerListOverlay(host as any, ctx as any, { serverSwitchConfirm: null, hoveredServerIndex: -1 } as any);
        return drawn;
    };
    const rows = [
        { name: "1 - Kat-Net - US Dallas", location: "Dallas", playerCount: 2 },
        { name: "Kat-Net", playerCount: -1 },
        { name: "TobyScape", ownerUsername: "toby", playerCount: 12 },
    ];
    const MIDDLE_X = 210 + 150; // the panel's left edge, and where its middle column starts
    const RSPS_LINE = "Register on RSPS.app to publish your own world";
    const middleColumn = (drawn: Drawn[]) => drawn.filter((entry) => entry.x === MIDDLE_X).map(({ text, color }) => [text, color]);

    setRelayWorlds(OURS);
    {
        const drawn = drawPicker(rows);
        const texts = drawn.map((entry) => entry.text);
        assert.ok(texts.includes("Server Name") && texts.includes("Players"));
        assert.ok(!texts.includes("Owner"), "no Owner column");
        assert.ok(!texts.includes(RSPS_LINE), "no RSPS.app line");
        assert.deepEqual(middleColumn(drawn), [["Location", "#ffcc00"], ["Dallas", "#cccccc"], ["—", "#777777"], ["—", "#777777"]]);
    }
    setRelayWorlds(UPSTREAM);
    {
        const drawn = drawPicker(rows);
        const texts = drawn.map((entry) => entry.text);
        assert.ok(!texts.includes("Location"));
        assert.ok(texts.includes(RSPS_LINE), "upstream's line");
        assert.deepEqual(middleColumn(drawn), [["Owner", "#ffcc00"], ["—", "#777777"], ["—", "#777777"], ["toby", "#ffcc00"]]);
    }
}

main()
    .then(() => console.log("Kat-Net world list test passed"), (error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => {
        globalThis.fetch = realFetch;
        (globalThis as any).WebSocket = realWebSocket;
        delete (globalThis as any).window;
    });
