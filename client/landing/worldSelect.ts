/**
 * Ours. The landing page's world select, without React: what each world's row says, the order a
 * click on a column puts the rows in, the world we recommend, each world's ping from this browser,
 * and the worlds a player marked as favourites (kept in this browser). LandingPage.tsx draws it.
 *
 * A world's flag is the one the game's World Switcher draws for it (worldList.ts worldLocation),
 * and its number is the one the switcher shows (landingApi.ts readWorlds). Nothing here touches
 * the page or the browser when it loads: fetch, the clock and storage are handed in.
 */
import { WorldLocation, worldLocation } from "../game/worldswitcher/worldList";
import type { LandingWorld } from "./landingApi";

// ---- Flags ----------------------------------------------------------------------------------------

/** The countries the World Switcher has a flag for ("gb" is the United Kingdom), or "unknown". */
export type FlagCode = "us" | "gb" | "ca" | "au" | "nl" | "se" | "fi" | "de" | "unknown";

const FLAGS: Partial<Record<number, FlagCode>> = {
    [WorldLocation.UNITED_STATES]: "us", [WorldLocation.UNITED_KINGDOM]: "gb", [WorldLocation.CANADA]: "ca", [WorldLocation.AUSTRALIA]: "au",
    [WorldLocation.NETHERLANDS]: "nl", [WorldLocation.SWEDEN]: "se", [WorldLocation.FINLAND]: "fi", [WorldLocation.GERMANY]: "de",
};

const COUNTRY_NAMES: Record<FlagCode, string> = {
    us: "United States", gb: "United Kingdom", ca: "Canada", au: "Australia", nl: "Netherlands", se: "Sweden", fi: "Finland", de: "Germany",
    unknown: "",
};

/** The World Switcher's country for a world: from its stated location, else a place or a country code in its name. */
const countryOf = (world: LandingWorld): number => worldLocation(world.location, world.name);

/** The flag the game's World Switcher draws for the world. */
export function flagFor(world: LandingWorld): FlagCode {
    return FLAGS[countryOf(world)] ?? "unknown";
}

/** A flag's country in words ("United States"), for its label; "" for "unknown". */
export function flagName(flag: FlagCode): string {
    return COUNTRY_NAMES[flag] ?? "";
}

// ---- What a row says ------------------------------------------------------------------------------

/** "<n> - ", "<n>. ", "<n>: " or "<n> " at the start of a name: the owner numbers worlds so. */
const NUMBERED_NAME = /^(\d{1,6})(?:\s*[-–—]\s+|[.:]\s+|\s+)/;

/**
 * The world's name as its row shows it, next to its number: the owner's name without the number
 * it starts with ("1 - Kat-Net - US Dallas" is "Kat-Net - US Dallas" on world 1). Another number
 * stays ("4 - ..." on world 3), and so does a name that is nothing but its number. Never "".
 */
export function displayName(world: LandingWorld): string {
    const name = typeof world.name === "string" ? world.name.trim() : "";
    const numbered = NUMBERED_NAME.exec(name);
    if (numbered && Number(numbered[1]) === world.number) {
        const rest = name.slice(numbered[0].length).replace(/^[\s\-–—.:]+/, "");
        if (rest) return rest;
    }
    return name || (world.number > 0 ? `World ${world.number}` : "World");
}

/** Where the world runs, as its owner wrote it ("Dallas", "SD"); "" when not said. */
export function placeText(world: LandingWorld): string {
    return typeof world.location === "string" ? world.location.trim() : "";
}

/** US states and the District of Columbia by postal code: "SD" written out is "South Dakota". */
const US_STATES = new Map(Object.entries({
    al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut", de: "delaware",
    fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho", il: "illinois", in: "indiana", ia: "iowa", ks: "kansas", ky: "kentucky",
    la: "louisiana", me: "maine", md: "maryland", ma: "massachusetts", mi: "michigan", mn: "minnesota", ms: "mississippi", mo: "missouri",
    mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire", nj: "new jersey", nm: "new mexico", ny: "new york",
    nc: "north carolina", nd: "north dakota", oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania", ri: "rhode island",
    sc: "south carolina", sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington",
    wv: "west virginia", wi: "wisconsin", wy: "wyoming", dc: "district of columbia",
}));
const US_STATE_NAMES = new Set(US_STATES.values());

/** Longer than this, a description says more than where the world is. */
const MOST_PLACE_WORDS = 12;

/**
 * A text's words as they are compared: lower case, without accents or punctuation. Letters
 * written with dots are one word ("U.K." is "uk").
 */
function wordsOf(text: unknown): string[] {
    return String(text ?? "")
        .replace(/\b([a-z])\.([a-z])\b\.?/gi, "$1$2")
        .normalize("NFKD")
        .replace(/\p{M}+/gu, "")
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean);
}

const isNumber = (word: string): boolean => /^\p{N}+$/u.test(word);

/**
 * Whether a phrase is a place of `country` and nothing more: the World Switcher finds the country
 * in it (worldLocation) and needs every word for that. "new york" is one; "dallas pvp" is not,
 * since "dallas" alone is found too.
 */
function isPlaceIn(phrase: string, country: number): boolean {
    if (worldLocation(phrase) !== country) return false;
    const words = phrase.split(" ");
    return words.length === 1
        || (worldLocation(words.slice(1).join(" ")) !== country && worldLocation(words.slice(0, -1).join(" ")) !== country);
}

/** Whether the words are places from first to last (a number counts as part of one: "Dallas 2"), with at least one place. */
function onlyPlaces(words: string[], isPlace: (phrase: string) => boolean, longest: number): boolean {
    if (words.every(isNumber)) return false;
    // placed[i]: the first i words are places.
    const placed: boolean[] = [true];
    for (let end = 1; end <= words.length; end++) {
        placed[end] = placed[end - 1] && isNumber(words[end - 1]);
        for (let start = end - 1; !placed[end] && start >= Math.max(0, end - longest); start--) {
            placed[end] = placed[start] && isPlace(words.slice(start, end).join(" "));
        }
    }
    return placed[words.length];
}

/**
 * What the world is for, as OSRS's Activity column says it ("PvP world", "Skilling"): its
 * description, or "" when that only says where the world is, which its flag and place show
 * already. A description repeats the place when, numbers aside, it is made of nothing but:
 * - the location as written, or a US state's code written out ("SD" is "South Dakota");
 * - places the World Switcher finds in the world's own country (its flag): "Dallas", "New York",
 *   "US", "United Kingdom", a US state by name. "Dallas PvP" says more, and so does "London" on a
 *   world in the United States.
 * The world's name said again says nothing new either.
 */
export function activityText(world: LandingWorld): string {
    const description = typeof world.description === "string" ? world.description.trim() : "";
    const words = wordsOf(description);
    if (words.length === 0) return "";
    const text = words.join(" ");
    const location = wordsOf(world.location).join(" ");
    const longForm = US_STATES.get(location) ?? "";
    if ([location, longForm, wordsOf(world.name).join(" "), wordsOf(displayName(world)).join(" ")].includes(text)) return "";
    if (words.length > MOST_PLACE_WORDS) return description;
    const country = countryOf(world);
    const own = [location, longForm].filter(Boolean);
    const isPlace = (phrase: string): boolean => own.includes(phrase)
        || (country !== WorldLocation.UNKNOWN && (isPlaceIn(phrase, country) || (country === WorldLocation.UNITED_STATES && US_STATE_NAMES.has(phrase))));
    const longest = Math.max(4, ...own.map((phrase) => phrase.split(" ").length));
    return onlyPlaces(words, isPlace, longest) ? "" : description;
}

/** The world's type, where OSRS says Free or Members: its experience rate ("25x XP", "1.5x XP"); "" when it did not say. */
export function typeText(world: LandingWorld): string {
    const rate = world.experienceRate;
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) return "";
    const shown = rate.toLocaleString("en-US", { maximumFractionDigits: 2 });
    return shown === "0" ? "" : `${shown}x XP`;
}

const knownCount = (value: unknown): number | undefined => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined);

/**
 * Who is on a world, in words: "Offline", "Online" (up, but it did not say how many), "No one",
 * "1 player", "1,234 players". Bots are not players. `online` is the world's own word unless the
 * page knows better: pass its row's `online` (it answered a ping) to have it say "Online".
 */
export function playersLabel(world: LandingWorld, online: boolean = world.online): string {
    if (!online) return "Offline";
    const players = knownCount(world.players);
    if (players === undefined) return "Online";
    if (players === 0) return "No one";
    return `${players.toLocaleString("en-US")} ${players === 1 ? "player" : "players"}`;
}

/** The world's bots, in words: "1,925 bots", "1 bot"; "" when it has none or did not say. */
export function botsLabel(world: LandingWorld): string {
    const bots = knownCount(world.bots);
    if (!bots) return "";
    return `${bots.toLocaleString("en-US")} ${bots === 1 ? "bot" : "bots"}`;
}

/** Everyone on the worlds that are up (bots apart), how many worlds are up, and how many there are. */
export function totals(worlds: LandingWorld[]): { players: number; bots: number; online: number; worlds: number } {
    let players = 0;
    let bots = 0;
    let online = 0;
    for (const world of worlds) {
        if (!world.online) continue;
        online++;
        players += knownCount(world.players) ?? 0;
        bots += knownCount(world.bots) ?? 0;
    }
    return { players, bots, online, worlds: worlds.length };
}

// ---- Ping -----------------------------------------------------------------------------------------

const WORLD_ID = /^[a-z0-9-]{1,40}$/;
/** Every world answers it with a small constant body (the engine's own ContentApi); the in-game Ping Grapher times it too. */
const WORLD_INFO = "/api/world-info";
const PING_TIMEOUT_MS = 5000;
const MOST_SAMPLES = 10;

/** An absolute http(s) address with no sign-in in it, else null. */
function absoluteUrl(link: unknown): URL | null {
    if (typeof link !== "string") return null;
    try {
        const url = new URL(link);
        return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url : null;
    } catch {
        return null;
    }
}

/**
 * Where to time a world from this page, or null when it cannot be: its /api/world-info.
 * - A world played through this site (its link is /play, or /play?world=<id>): the master carries
 *   its /api at /w/<id>, so "/w/<id>/api/world-info" (the default world's too). The world this
 *   site itself runs ("here"): "/api/world-info".
 * - A world played through another site's master (https://<master>/play?world=<id>): that
 *   master's /w/<id>/api/world-info.
 * - A world with a site of its own (home https://<site>/, played at https://<site>/play): that
 *   site's /api/world-info.
 * An http address on an https page is never asked (the browser would refuse it, mixed content),
 * and nothing but the world's validated links and id goes into the address.
 */
export function pingUrl(world: LandingWorld, page: { origin: string; protocol: string }): string | null {
    const id = world?.id;
    if (typeof id !== "string" || !WORLD_ID.test(id)) return null;
    if (world.play === "/play" || world.play === `/play?world=${id}`) {
        return world.here && world.play === "/play" ? WORLD_INFO : `/w/${id}${WORLD_INFO}`;
    }
    const play = absoluteUrl(world.play);
    if (!play || !(play.protocol === "https:" || page?.protocol === "http:")) return null;
    // An absolute link to this very site is asked as this site's own address.
    const site = play.origin === page?.origin ? "" : play.origin;
    if (play.pathname === "/play" && play.search === `?world=${id}`) return `${site}/w/${id}${WORLD_INFO}`;
    const home = absoluteUrl(world.home);
    const ownSite = home !== null && home.origin === play.origin && home.pathname === "/" && home.search === ""
        && play.pathname === "/play" && play.search === "";
    return ownSite ? `${site}${WORLD_INFO}` : null;
}

/** A signal that aborts after `ms`: AbortSignal.timeout, or a timer where the browser lacks it. */
function timeLimit(ms: number): AbortSignal | undefined {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
    if (typeof AbortController !== "function") return undefined;
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
}

let asked = 0;
/** A number no other request has used (the time, then a count), so no cache on the way can answer for the world. */
const cacheBuster = (): string => `${Date.now()}${String(asked++ % 1000).padStart(3, "0")}`;

/** Lets go of an answer's body unread, so its connection is free again. */
function discard(response: Response): void {
    try {
        response.body?.cancel().catch(() => undefined);
    } catch {
        // Already read or locked: nothing to let go of.
    }
}

/**
 * One timed request: its time in ms when the world answered (2xx with JSON), else null; and
 * whether to ask no more this time: it ran out of time, or it was refused (any answer that is not
 * 2xx, such as the master's 404 or 502), which the next request would be too.
 */
async function timeOnce(url: string, fetchImpl: typeof fetch, now: () => number): Promise<{ ms: number | null; final: boolean }> {
    let signal: AbortSignal | undefined;
    try {
        signal = timeLimit(PING_TIMEOUT_MS);
        const address = `${url}${url.includes("?") ? "&" : "?"}t=${cacheBuster()}`;
        const started = now();
        const response = await fetchImpl(address, { cache: "no-store", signal });
        if (!response.ok) {
            discard(response);
            return { ms: null, final: true };
        }
        await response.json();
        const ms = now() - started;
        return { ms: Number.isFinite(ms) && ms >= 0 ? ms : null, final: false };
    } catch (error) {
        const name = (error as { name?: unknown } | null | undefined)?.name;
        return { ms: null, final: signal?.aborted === true || name === "TimeoutError" || name === "AbortError" };
    }
}

/**
 * A world's round trip from this browser in whole ms, or null when it did not answer. It asks
 * `url` (pingUrl) `samples` times, one after another, each with cache "no-store", a ?t= no cache
 * has seen, and 5 s to answer. Only a 2xx answer whose body is JSON counts: the master's "There is
 * no such world." (404) or "not answering" (502) is no answer. The first answer also pays for
 * setting up the connection, so the ping is the fastest of the later answers, or the first when
 * no later one came. A request that runs out of time, or is refused (not 2xx), ends it: the next
 * would wait as long, or be refused too. Never throws.
 */
export async function measurePing(url: string, fetchImpl: typeof fetch, now: () => number, samples = 3): Promise<number | null> {
    const times: (number | null)[] = [];
    const count = Number.isInteger(samples) && samples > 0 ? Math.min(samples, MOST_SAMPLES) : 3;
    for (let sample = 0; sample < count; sample++) {
        const { ms, final } = await timeOnce(url, fetchImpl, now);
        times.push(ms);
        if (final) break;
    }
    const later = times.slice(1).filter((ms): ms is number => ms !== null);
    const best = later.length > 0 ? Math.min(...later) : times[0] ?? null;
    return best === null ? null : Math.round(best);
}

/**
 * The link that plays on this very world, for the World Select's links to it. It is the world's
 * own link (`play`), except on the master's default world: that one is played at the bare /play,
 * which opens the world the player last picked in the game (LoginState's lastServer), so a link
 * that means this world names it, /play?world=<id>, which the master carries at /w/<id> as it
 * does any other world's. Play Now keeps the bare /play.
 */
export function worldLink(world: LandingWorld): string {
    const named = world.isDefault === true && world.here !== true && world.play === "/play" && typeof world.id === "string" && WORLD_ID.test(world.id);
    return named ? `/play?world=${world.id}` : world.play;
}

/** How a ping reads: "good" under 100 ms, "fair" under 200, "poor" from 200; "unknown" when there is none. */
export function pingLevel(ms: number | null | undefined): "good" | "fair" | "poor" | "unknown" {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "unknown";
    return ms < 100 ? "good" : ms < 200 ? "fair" : "poor";
}

/** A ping in words: "…" not measured yet, "–" no answer, "51 ms". */
export function pingLabel(ms: number | null | undefined): string {
    if (ms === undefined) return "…";
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "–";
    return `${Math.round(ms).toLocaleString("en-US")} ms`;
}

// ---- Favourites -----------------------------------------------------------------------------------

/** Where this browser keeps the player's favourite worlds: a JSON list of world ids. */
export const FAVOURITES_KEY = "kat-net:favourite-worlds";
const MOST_FAVOURITES = 50;

/** World ids only, each once; the latest MOST_FAVOURITES when there are more. */
function cleanIds(ids: Iterable<unknown>): string[] {
    const kept = new Set<string>();
    for (const id of ids) if (typeof id === "string" && WORLD_ID.test(id)) kept.add(id);
    return [...kept].slice(-MOST_FAVOURITES);
}

/**
 * The favourite worlds this browser keeps, by id. Empty when there is no storage, it cannot be
 * read (a private window, blocked site data) or what it holds is not ours.
 */
export function loadFavourites(storage: Pick<Storage, "getItem"> | null | undefined): Set<string> {
    try {
        const kept = storage?.getItem(FAVOURITES_KEY);
        if (typeof kept !== "string" || kept === "") return new Set();
        const ids: unknown = JSON.parse(kept);
        return new Set(Array.isArray(ids) ? cleanIds(ids) : []);
    } catch {
        return new Set();
    }
}

/**
 * Keeps the favourite worlds in this browser: valid world ids only (^[a-z0-9-]{1,40}$), at most 50
 * (the latest). Without storage, or when it refuses, they last as long as the page.
 */
export function saveFavourites(storage: Pick<Storage, "setItem"> | null | undefined, ids: Iterable<string>): void {
    try {
        storage?.setItem(FAVOURITES_KEY, JSON.stringify(cleanIds(typeof ids === "string" ? [ids] : ids)));
    } catch {
        // Not kept: the page goes on with what it has.
    }
}

// ---- Rows, the recommended world and the order --------------------------------------------------------

/** The columns the list sorts by. */
export type SortKey = "world" | "players" | "location" | "ping" | "type" | "activity";
export interface SortState { key: SortKey; descending: boolean }
/** By world number, lowest first, as OSRS's lists start. */
export const DEFAULT_SORT: SortState = Object.freeze({ key: "world", descending: false });
const SORT_KEYS: ReadonlySet<string> = new Set<SortKey>(["world", "players", "location", "ping", "type", "activity"]);

/** Why a world is the one we suggest: see recommendation. */
export type RecommendReason = "ping" | "default";

/** One world as the list shows it. */
export interface WorldRow {
    world: LandingWorld;
    number: number;
    name: string;
    flag: FlagCode;
    place: string;
    activity: string;
    type: string;
    /** Where the row's links to play on it go (worldLink). */
    link: string;
    /** Its ping from this browser in ms: undefined until measured, null when it did not answer. */
    ping: number | null | undefined;
    /** Up: the server's board says so, or it answered a ping (a world that answers is up, whatever the board said). */
    online: boolean;
    favourite: boolean;
    /** The one world we suggest (recommend); at most one row has it. */
    recommended: boolean;
    /** Why the recommended row is suggested (recommendation); undefined on every other row. */
    recommendedBy: RecommendReason | undefined;
}

/** A ping as a row keeps it: undefined not measured, null no answer (anything that is not a time is none). */
const pingOf = (value: unknown): number | null | undefined =>
    value === undefined ? undefined : typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

/** The worlds as rows, in the order given: `pings` by world id (measurePing's answers so far), `favourites` by world id. */
export function buildRows(worlds: LandingWorld[], pings: ReadonlyMap<string, number | null>, favourites: ReadonlySet<string>): WorldRow[] {
    const rows = worlds.map((world): WorldRow => {
        const ping = pingOf(pings?.get(world.id));
        return {
            world,
            number: world.number,
            name: displayName(world),
            flag: flagFor(world),
            place: placeText(world),
            activity: activityText(world),
            type: typeText(world),
            link: worldLink(world),
            ping,
            online: world.online === true || typeof ping === "number",
            favourite: favourites?.has(world.id) === true,
            recommended: false,
            recommendedBy: undefined,
        };
    });
    const best = recommendation(rows);
    if (best) {
        best.row.recommended = true;
        best.row.recommendedBy = best.reason;
    }
    return rows;
}

/** Pings this close to the best one are as good: the emptier world is then the better pick. */
const PING_TIE_MS = 15;

/**
 * The world we suggest, among the worlds that are up, and why.
 * - "ping": a world has answered its ping. The lowest ping, where pings within 15 ms of it count
 *   as a tie, settled by fewer players (a count it did not say is the most), then the lower number.
 * - "default": no world has answered yet (or none answered at all), so nothing says which is
 *   quickest: the default world when it is up, else the first world up by number.
 * Undefined when no world is up.
 */
export function recommendation(rows: WorldRow[]): { row: WorldRow; reason: RecommendReason } | undefined {
    const up = rows.filter((row) => row.online);
    const timed = up.filter((row): row is WorldRow & { ping: number } => typeof row.ping === "number");
    if (timed.length > 0) {
        const best = Math.min(...timed.map((row) => row.ping));
        const crowd = (row: WorldRow): number => knownCount(row.world.players) ?? Infinity;
        const row = timed.filter((entry) => entry.ping - best <= PING_TIE_MS).sort((a, b) => crowd(a) - crowd(b) || a.number - b.number)[0];
        return { row, reason: "ping" };
    }
    const row = up.find((entry) => entry.world.isDefault) ?? [...up].sort((a, b) => a.number - b.number)[0];
    return row ? { row, reason: "default" } : undefined;
}

/** The world we suggest (recommendation), or undefined when no world is up. */
export function recommend(rows: WorldRow[]): WorldRow | undefined {
    return recommendation(rows)?.row;
}

/**
 * The sort after a column's heading is clicked: the column already sorted by turns round; another
 * column starts ascending (world 1 first, fewest players, A to Z, lowest ping, lowest rate).
 */
export function nextSort(current: SortState, key: SortKey): SortState {
    return current?.key === key ? { key, descending: !current.descending } : { key, descending: false };
}

let collator: Intl.Collator | undefined;
/** Text as people order it: case and accents aside, numbers by value ("World 2" before "World 10"). */
function compareText(a: string, b: string): number {
    try {
        if (!collator) collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
        return collator.compare(a, b);
    } catch {
        const [x, y] = [a.toLowerCase(), b.toLowerCase()];
        return x < y ? -1 : x > y ? 1 : 0;
    }
}

/** What a row is sorted by, most telling first; undefined where it is not known (it goes last). */
function sortValues(row: WorldRow, key: SortKey): (string | number | undefined)[] {
    switch (key) {
        case "players":
            return [row.online ? knownCount(row.world.players) : undefined];
        case "location":
            // What the cell shows: the place as written, else the flag's country; then the country.
            return [row.place || flagName(row.flag) || undefined, flagName(row.flag) || undefined];
        case "ping":
            return [typeof row.ping === "number" ? row.ping : undefined];
        case "type": {
            const rate = row.world.experienceRate;
            return [typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : undefined];
        }
        case "activity":
            return [row.activity || undefined];
        default:
            return [row.number];
    }
}

function compareValues(a: (string | number | undefined)[], b: (string | number | undefined)[], descending: boolean): number {
    for (let index = 0; index < Math.max(a.length, b.length); index++) {
        const [x, y] = [a[index], b[index]];
        if (x === undefined || y === undefined) {
            // Not known goes last, whichever way the column is sorted.
            if (x !== y) return x === undefined ? 1 : -1;
            continue;
        }
        const order = typeof x === "number" && typeof y === "number" ? x - y : compareText(String(x), String(y));
        if (order) return descending ? -order : order;
    }
    return 0;
}

/**
 * The rows in a column's order, as a new list. Favourites come first, each group in the column's
 * order; what is not known (no ping, no text, the players of a world that is down) goes last
 * whichever the direction; ties go by world number. Players are people (bots aside), location is
 * what its cell shows (the place as written, else the flag's country), type is the experience rate.
 */
export function sortRows(rows: WorldRow[], sort: SortState): WorldRow[] {
    const key: SortKey = SORT_KEYS.has(sort?.key) ? sort.key : DEFAULT_SORT.key;
    const descending = sort?.descending === true;
    return rows
        .map((row, index) => ({ row, index, values: sortValues(row, key) }))
        .sort((a, b) => Number(b.row.favourite) - Number(a.row.favourite)
            || compareValues(a.values, b.values, descending)
            || a.row.number - b.row.number
            || a.index - b.index)
        .map(({ row }) => row);
}
