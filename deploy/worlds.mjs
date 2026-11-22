/**
 * The list of worlds this server shows: on its landing page (/worlds.json, with who is online)
 * and in the game's own world picker on the login screen (/servers.json).
 *
 * The list is a file we control (deploy/worlds.json): nobody lists a world but us. Every world
 * started from this project reads the same file and looks for itself in it by its own name (the
 * "name" in its world.json or world.local.json, or the egg's World name). A world that is on the
 * list shows the whole list, with itself marked; one that is not (somebody else's world from the
 * Pterodactyl egg) shows itself alone and nothing of ours.
 *
 *   [
 *     { "id": "kat-net", "name": "Kat-Net", "world": "Kat-Net", "address": "rs.kat-net.us",
 *       "secure": true, "description": "..." }
 *   ]
 *
 *   name     what the list calls the world
 *   world    the world's own name, as its game server reports it: how a world knows itself
 *   address  where the world answers: its website, its game connection and its /api, as one
 *            address (what deploy/front.mjs gives a world)
 *   secure   true for https/wss. A page on https cannot open a game connection to a world
 *            without it, so such a world is left out of an https page's world picker.
 *   location where the world is hosted, in words ("Dallas, US", "United Kingdom"; for a world
 *            made on the admin page, its node's name). Optional. The game's World Switcher
 *            picks the world's flag from it.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";

/** How long a world's answer is kept, and how long it is given to answer. */
export const STATUS_TTL_MS = 20_000;
export const STATUS_TIMEOUT_MS = 4_000;

const text = (value, max) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "");

/** A list entry as written by hand, checked: null when it cannot be used. */
export function cleanWorld(entry) {
    if (!entry || typeof entry !== "object") return null;
    const address = text(entry.address, 255).toLowerCase();
    // A host, with a port if it has one: nothing that could carry a path or a login.
    if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/.test(address)) return null;
    // A port there is: connecting to one that is not (70000) throws where it is asked for, which
    // stopped the front door, and every player's connection with it, at the first visitor.
    const port = address.includes(":") ? Number(address.split(":")[1]) : 1;
    if (port < 1 || port > 65535) return null;
    const name = text(entry.name, 40);
    if (!name) return null;
    const id = text(entry.id, 40).toLowerCase().replace(/[^a-z0-9-]+/g, "-") || address.replace(/[^a-z0-9]+/g, "-");
    return { id, name, world: text(entry.world, 40) || name, address, secure: entry.secure !== false, here: false, description: text(entry.description, 160),
        // A world with no website of its own (made on the master's admin page): played on the master's site.
        ...(entry.headless === true ? { headless: true } : {}),
        ...(text(entry.location, 40) ? { location: text(entry.location, 40) } : {}) };
}

/** The worlds in `file`, or [] when there is no file or it cannot be read as a list. */
export function loadWorlds(file) {
    if (!file) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
        if (!Array.isArray(parsed)) return [];
        const seen = new Set();
        return parsed.map(cleanWorld).filter((world) => world && !seen.has(world.id) && seen.add(world.id));
    } catch {
        return [];
    }
}

/**
 * The list as the world named `ownName` shows it: itself marked "here" (its status is asked of
 * the game server beside it, its links stay on its own site). [] when that world is not listed.
 */
export function listFor(worlds, ownName) {
    const mine = ownName ? worlds.find((world) => world.world === ownName) : undefined;
    return mine ? worlds.map((world) => ({ ...world, here: world === mine })) : [];
}

/** The master's /world-list.json answer as a list: checked entry by entry, as a file's is. */
export function worldsFrom(answer) {
    const entries = Array.isArray(answer?.worlds) ? answer.worlds : [];
    const seen = new Set();
    return entries.map(cleanWorld).filter((world) => world && !seen.has(world.id) && seen.add(world.id));
}

/**
 * Through the master. A world with no https of its own (a panel server on a bare address and
 * port, a headless world with no website at all) is played on the master's site: the master
 * carries its game connection and its /api at /w/<id> (deploy/front.mjs), so the one https
 * address serves every world. A world with https of its own is reached directly.
 */
export const throughMaster = (world) => !world.here && !world.secure;
export const masterPath = (id) => `/w/${id}`;
/** "/w/<id>" at the start of a request's address: [id, the rest] or null. */
export function masterRoute(url) {
    const match = /^\/w\/([a-z0-9-]{1,40})(?=[/?]|$)(.*)$/.exec(String(url ?? ""));
    return match ? [match[1], match[2] || "/"] : null;
}

/**
 * /servers.json: the list as the game's world picker reads it (client/game/login/renderer/serverList.ts).
 * `site`, on the master: { host, secure } of the page asking; worlds played through the master
 * are then listed at its own address.
 *
 * For the game's World Switcher each entry also says which world it is: its id (the one
 * /worlds.json counts players under), its number (its place on the whole list, from 1, which
 * `numberOf` gives when `worlds` is only part of the list) and its location when it has one. A
 * client from before these were added does not read them.
 */
export function serverList(worlds, site = null, numberOf = (world) => worlds.indexOf(world) + 1) {
    return worlds.map((world) => ({
        ...(site && throughMaster(world)
            ? { name: world.name, address: `${site.host}${masterPath(world.id)}`, secure: site.secure, maxPlayers: 2047 }
            : { name: world.name, address: world.address, secure: world.secure, maxPlayers: 2047 }),
        id: world.id, number: numberOf(world), ...(world.location ? { location: world.location } : {}),
    }));
}

/**
 * Where a world's site is, and where its game is played. `masterUrl`: "" on the master itself,
 * the master's address on another world that knows it, undefined on a world that knows no master.
 */
export function worldUrls(world, masterUrl = undefined) {
    if (world.here) return { home: "/", play: "/play", hiscores: "/hiscores" };
    // A headless world has no site of its own to link to, https or not: the master's is its site.
    if ((throughMaster(world) || world.headless) && masterUrl !== undefined) {
        const play = `${masterUrl}/play?world=${world.id}`;
        return { home: play, play, hiscores: `${masterUrl}/hiscores?world=${world.id}` };
    }
    const base = `${world.secure ? "https" : "http"}://${world.address}`;
    return { home: `${base}/`, play: `${base}/play`, hiscores: `${base}/hiscores` };
}

// A visitor's address, as the master states it to a world it carries a connection to. The world
// would otherwise see every player arriving from the master's own address (an IP ban would then
// ban them all). Signed with a key both hold
// (MASTER_PROXY_KEY), and good for two minutes: only the master can state it.
const VISITOR_SECONDS = 120;
const visitorMac = (ip, expires, key) => crypto.createHmac("sha256", key).update(`${ip}|${expires}`).digest("base64url");
export const VISITOR_HEADER = "x-master-visitor";
export function signVisitor(ip, key, now = Date.now()) {
    const expires = Math.floor(now / 1000) + VISITOR_SECONDS;
    return `${ip}|${expires}|${visitorMac(ip, expires, key)}`;
}
/** The address a signed header states, or null when it is not the master's, or stale. */
export function verifyVisitor(header, key, now = Date.now()) {
    if (!key || typeof header !== "string") return null;
    const [ip, expires, mac] = header.split("|");
    const left = Number(expires) - Math.floor(now / 1000);
    if (!ip || !mac || !(left >= 0 && left <= VISITOR_SECONDS * 2)) return null;
    const want = Buffer.from(visitorMac(ip, expires, key)), got = Buffer.from(mac);
    return got.length === want.length && crypto.timingSafeEqual(got, want) ? ip : null;
}

/** What a world's /api/world-status said, as the landing page shows it. Anything unexpected is left out. */
export function readStatus(answer) {
    const count = (value) => (Number.isInteger(value) && value >= 0 && value < 1_000_000 ? value : null);
    if (!answer || typeof answer !== "object") return { online: true, players: null, bots: null };
    const rate = Number(answer.experienceRate);
    return {
        online: true,
        players: count(answer.players),
        bots: count(answer.bots),
        ...(text(answer.name, 40) ? { reportedName: text(answer.name, 40) } : {}),
        ...(text(answer.description, 160) ? { reportedDescription: text(answer.description, 160) } : {}),
        ...(Number.isFinite(rate) && rate > 0 && rate <= 10_000 ? { experienceRate: rate } : {}),
    };
}

/**
 * Asks worlds how they are and remembers each answer for STATUS_TTL_MS, so a busy landing page
 * costs each world one question every twenty seconds. `ask(world)` resolves to the world's
 * /api/world-status answer (parsed), or rejects when the world does not answer.
 */
export function createStatusBoard(ask, now = () => Date.now(), masterUrl = undefined) {
    const kept = new Map();
    async function statusOf(world) {
        const cached = kept.get(world.id);
        if (cached && now() - cached.at < STATUS_TTL_MS) return cached.status;
        // One question at a time per world: callers that arrive meanwhile share it.
        if (cached?.pending) return cached.pending;
        const pending = (async () => {
            let status;
            try {
                status = readStatus(await ask(world));
            } catch {
                status = { online: false, players: null, bots: null };
            }
            kept.set(world.id, { at: now(), status });
            return status;
        })();
        kept.set(world.id, { ...(cached ?? { at: -Infinity, status: null }), pending });
        return pending;
    }
    /** /worlds.json: every world with its links and how it is now. */
    return async function board(worlds) {
        const statuses = await Promise.all(worlds.map(statusOf));
        return {
            worlds: worlds.map((world, index) => {
                const { reportedName, reportedDescription, ...status } = statuses[index];
                return {
                    id: world.id,
                    name: world.name || reportedName || "World",
                    description: world.description || reportedDescription || "",
                    here: world.here,
                    ...(world.location ? { location: world.location } : {}),
                    ...worldUrls(world, masterUrl),
                    ...status,
                };
            }),
        };
    };
}

/**
 * The ports browsers will not connect to, WebSockets included: the Fetch standard's "bad ports"
 * (the same list Node's fetch refuses). A world at one of them can only be played through the
 * master, at /w/<id>, whether or not it answers on https.
 */
const BAD_PORTS = new Set([1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102, 103, 104, 109, 110, 111,
    113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601,
    636, 989, 990, 993, 995, 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);
/** Whether browsers refuse the port of a host[:port] address (world 5's :6000 is one). */
export const browserRefuses = (address) => BAD_PORTS.has(Number(String(address ?? "").split(":")[1]));

/** The most a JSON answer may be: a world's status is a few hundred bytes, the master's list a few kB. */
export const FETCH_MAX_BYTES = 1_048_576;

/**
 * GET an http(s) JSON address with a time limit: resolves to the parsed answer. An answer that is
 * not 2xx (a redirect is not followed), one over FETCH_MAX_BYTES, one that is not JSON, and one
 * not all there within `timeoutMs` are errors, and nothing of them is left open.
 *
 * Not fetch: Node's fetch refuses the bad ports above before it even connects, so world 5 (UK, at
 * :6000) always showed as offline although it was up and played (carry() in front.mjs uses
 * http.request, which has no such list). An https address's certificate is checked as ever.
 */
export function fetchJson(url, timeoutMs = STATUS_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
        const address = new URL(url);
        const client = address.protocol === "https:" ? https : address.protocol === "http:" ? http : null;
        if (!client) throw new Error(`Not an http(s) address: ${address.protocol}`);
        let settled = false;
        let timer;
        const settle = (error, answer) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (!error) return resolve(answer);
            request.destroy(); // and its socket
            reject(error);
        };
        // A connection of its own, closed after the answer: a world is asked every twenty seconds
        // at most, so there is nothing to reuse. The User-Agent fetch sent (Cloudflare, in front of
        // the master, may turn away a request without one), and no compression, which fetch undid.
        const request = client.get(address, { agent: false, headers: { Accept: "application/json", "Accept-Encoding": "identity", "User-Agent": "node" } }, (response) => {
            response.on("error", settle);
            response.on("close", () => settle(new Error("The answer was cut short.")));
            const status = response.statusCode ?? 0;
            if (status < 200 || status > 299) return settle(new Error(`HTTP ${status}`));
            const tooBig = () => new Error(`The answer is over ${FETCH_MAX_BYTES} bytes.`);
            if (Number(response.headers["content-length"]) > FETCH_MAX_BYTES) return settle(tooBig());
            const chunks = [];
            let size = 0;
            response.on("data", (chunk) => {
                size += chunk.length;
                if (size > FETCH_MAX_BYTES) settle(tooBig());
                else chunks.push(chunk);
            });
            response.on("end", () => {
                let answer;
                try {
                    answer = JSON.parse(Buffer.concat(chunks).toString("utf8"));
                } catch {
                    return settle(new Error("The answer is not JSON."));
                }
                settle(null, answer);
            });
        });
        request.on("error", settle);
        timer = setTimeout(() => settle(new Error(`No answer within ${timeoutMs} ms.`)), timeoutMs);
    });
}
