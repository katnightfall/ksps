/**
 * Ours. The landing page's list of worlds: /worlds.json, answered by the server's front door
 * (deploy/front.mjs from deploy/worlds.mjs) with every world we list and who is on it now.
 */
export interface LandingWorld {
    id: string;
    /**
     * Its world number: its place in the list as the server sent it, from 1. That is the number
     * /servers.json gives it and the game's World Switcher shows (deploy/worlds.mjs serverList).
     */
    number: number;
    name: string;
    description: string;
    /** Where it runs, as its owner wrote it ("Dallas", "SD"); "" when not said. */
    location: string;
    /** The world this site itself runs: its links stay on this site. */
    here: boolean;
    /** The world this site's own /play opens: the master's default world. */
    isDefault: boolean;
    home: string;
    play: string;
    hiscores: string;
    online: boolean;
    /** People connected now; null when the world did not say. Bots are counted apart. */
    players: number | null;
    bots: number | null;
    experienceRate?: number;
}

/** Only links we would follow: this site's own paths, or another world's http(s) address. */
function safeLink(value: unknown, fallback: string): string {
    if (typeof value !== "string") return fallback;
    // This site's own pages; a world played through the master is /play?world=<id>. Never "//host"
    // or "/\host": the browser reads those as another site's address.
    if (/^\/(?![/\\])[a-z0-9/_-]*(\?world=[a-z0-9-]{1,40})?$/i.test(value)) return value;
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : fallback;
    } catch {
        return fallback;
    }
}

const count = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);

/**
 * Text shown as it was written, or "" when it is not plain text: 1 to `max` characters and no
 * control characters. The same rule as the game's world list (serverList.ts validPublicText), so a
 * location the World Switcher drops is dropped here too.
 */
function plainText(value: unknown, max: number): string {
    if (typeof value !== "string" || value.length < 1 || value.length > max) return "";
    const control = Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return code < 32 || code === 127;
    });
    return control ? "" : value;
}

/** The answer as the page uses it; anything not shaped as expected is dropped. */
export function readWorlds(answer: unknown): LandingWorld[] {
    const worlds = (answer as { worlds?: unknown })?.worlds;
    if (!Array.isArray(worlds)) return [];
    return worlds
        // A world's number is its place in the list as sent: one dropped below does not renumber the others.
        .map((world: unknown, index) => ({ world, number: index + 1 }))
        .filter((entry): entry is { world: Record<string, unknown>; number: number } => !!entry.world && typeof entry.world === "object")
        .map(({ world, number }) => ({
            id: String(world.id ?? ""),
            number,
            name: typeof world.name === "string" && world.name ? world.name.slice(0, 40) : "World",
            description: typeof world.description === "string" ? world.description.slice(0, 160) : "",
            location: plainText(world.location, 40),
            here: world.here === true,
            isDefault: world.default === true,
            home: safeLink(world.home, "/"),
            play: safeLink(world.play, "/play"),
            hiscores: safeLink(world.hiscores, "/hiscores"),
            online: world.online === true,
            players: count(world.players),
            bots: count(world.bots),
            experienceRate: typeof world.experienceRate === "number" && world.experienceRate > 0 ? world.experienceRate : undefined,
        }))
        .filter((world) => world.id !== "");
}

export async function fetchWorlds(signal?: AbortSignal): Promise<LandingWorld[]> {
    const response = await fetch("/worlds.json", { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`worlds.json: HTTP ${response.status}`);
    return readWorlds(await response.json());
}

/** "3 players", "1 player", "No one on"; "-" when the world is up but did not say. */
export function playersText(world: LandingWorld): string {
    if (!world.online) return "Offline";
    if (world.players === null) return "Online";
    if (world.players === 0) return "No one on";
    return `${world.players.toLocaleString("en-US")} ${world.players === 1 ? "player" : "players"}`;
}

/** Where the front page's query-less address goes: the landing page; anything else of the app is the game. */
export function isLandingAddress(pathname: string, search: string): boolean {
    // A front-page address with a query (?username=..., ?renderer=...) is a link or a tool from
    // before the game moved to /play: it still opens the game.
    return pathname === "/" && search === "";
}
