/**
 * Ours. The landing page's World Select: its box, its tools (how many worlds are up, a switch to
 * hide the offline ones, a region list and, on phones, a sort list) and the table, built like the
 * old-school world list: a bronze-edged heading row whose round buttons sort, a flag per world and
 * a green link to play on it. Ours adds each world's ping from this browser, favourites (a star
 * keeps a world at the top), the world we suggest ("Best") and a Play button per world.
 *
 * Nothing here holds state or asks the network: LandingPage.tsx does, and hands the rows in
 * (worldSelect.ts builds and sorts them). The table is a real table on every screen; on a phone
 * the less important columns are hidden and their facts move under the world's name.
 */
import React, { type JSX } from "react";

import { FavouriteStar, Flag } from "./art";
import { botsLabel, flagName, pingLabel, pingLevel, playersLabel, type FlagCode, type SortKey, type SortState, type WorldRow } from "./worldSelect";

/** Where the list of worlds is: still coming, here (maybe empty), or not answering with none yet. */
export type ListState = "loading" | "ready" | "failed";

/** What the ping column measures, for its tooltip. `site` is the address the page was opened at. */
export function pingTitle(site: string): string {
    return `Time for a message to reach the world and come back, from your browser through ${site}`;
}

const COLUMNS: readonly { key: SortKey; label: string; className: string }[] = [
    { key: "world", label: "World", className: "lp-ws-world" },
    { key: "players", label: "Players", className: "lp-ws-players" },
    { key: "location", label: "Location", className: "lp-ws-loc" },
    { key: "ping", label: "Ping", className: "lp-ws-ping" },
    { key: "type", label: "Type", className: "lp-ws-type" },
    { key: "activity", label: "Activity", className: "lp-ws-act" },
];

/** The phone's sort list: every column both ways, in words. The value is "<key>-asc" or "<key>-desc". */
export const SORT_CHOICES: readonly { value: string; label: string }[] = [
    { value: "world-asc", label: "World, lowest number first" },
    { value: "world-desc", label: "World, highest number first" },
    { value: "players-desc", label: "Players, most first" },
    { value: "players-asc", label: "Players, fewest first" },
    { value: "location-asc", label: "Location, A to Z" },
    { value: "location-desc", label: "Location, Z to A" },
    { value: "ping-asc", label: "Ping, lowest first" },
    { value: "ping-desc", label: "Ping, highest first" },
    { value: "type-desc", label: "XP rate, highest first" },
    { value: "type-asc", label: "XP rate, lowest first" },
    { value: "activity-asc", label: "Activity, A to Z" },
    { value: "activity-desc", label: "Activity, Z to A" },
];

const sortValue = (sort: SortState): string => `${sort.key}-${sort.descending ? "desc" : "asc"}`;

/** A sort list value back as a sort; undefined when it is not one of SORT_CHOICES. */
export function sortFromChoice(value: string): SortState | undefined {
    if (!SORT_CHOICES.some((choice) => choice.value === value)) return undefined;
    const [key, direction] = value.split("-");
    return { key: key as SortKey, descending: direction === "desc" };
}

/** The countries the rows are in (by flag), A to Z, with worlds of no known country last. */
export function regionsOf(rows: WorldRow[]): FlagCode[] {
    const found = [...new Set(rows.map((row) => row.flag))];
    return found.sort((a, b) => (a === "unknown" ? 1 : b === "unknown" ? -1 : flagName(a).localeCompare(flagName(b))));
}

/** A region's name in the region list. */
export const regionName = (flag: FlagCode): string => flagName(flag) || "Other places";

/** The rows the table shows: offline worlds left out when asked, and only the chosen region ("all": every one). */
export function filterRows(rows: WorldRow[], { hideOffline, region }: { hideOffline: boolean; region: string }): WorldRow[] {
    return rows.filter((row) => (!hideOffline || row.online) && (region === "all" || row.flag === region));
}

/**
 * A click on a world's row that is not on one of its controls plays on it: it clicks the row's
 * world link, so the browser follows a real link (and a Ctrl or middle click opens a tab, as on the
 * link itself). Selecting the row's text is not a click on it, and nor is a click in the star's
 * cell, which is all the star's (LandingPage.css): a click that just misses the star never opens
 * the game.
 */
function followRow(event: React.MouseEvent<HTMLTableRowElement>): void {
    if (event.defaultPrevented || event.button !== 0) return;
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== "function" || target.closest("a, button, input, select, label, textarea, .lp-ws-fav")) return;
    if (String(window.getSelection?.() ?? "") !== "") return;
    const link = event.currentTarget.querySelector<HTMLAnchorElement>("a.lp-ws-link");
    link?.dispatchEvent(new MouseEvent("click", {
        bubbles: true, cancelable: true, view: window,
        ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey,
    }));
}

function SortBadge({ state }: { state: "ascending" | "descending" | "none" }): JSX.Element {
    const look = state === "ascending" ? "up" : state === "descending" ? "down" : "off";
    return <span className={`lp-sort-badge lp-sort-${look}`} aria-hidden="true" />;
}

/** A ping in words, with what "…" and "–" mean said for screen readers. */
function PingText({ ms }: { ms: number | null | undefined }): JSX.Element {
    const text = pingLabel(ms);
    if (typeof ms === "number") return <>{text}</>;
    return (
        <>
            <span aria-hidden="true">{text}</span>
            <span className="lp-sr">{ms === undefined ? "Not measured yet" : "No answer"}</span>
        </>
    );
}

export interface WorldTableProps {
    /** The rows in the order to show them (sortRows, then filterRows). */
    rows: WorldRow[];
    sort: SortState;
    /** The address the page was opened at ("rs.kat-net.us"), for what the ping measures. */
    site: string;
    onSort?: (key: SortKey) => void;
    onToggleFavourite?: (id: string) => void;
}

function WorldTableRow({ row, site, onToggleFavourite }: { row: WorldRow; site: string; onToggleFavourite?: (id: string) => void }): JSX.Element {
    const { world } = row;
    const label = `World ${row.number}`;
    const players = playersLabel(world, row.online);
    const bots = row.online ? botsLabel(world) : "";
    const place = row.place || flagName(row.flag);
    const star = row.favourite ? `Remove ${label} from your favourites` : `Add ${label} to your favourites`;
    // "Best" only for a pick its ping made: before any world answers, nothing says which is quickest.
    const best = row.recommended && row.recommendedBy === "ping";
    const classes = ["lp-ws-row", row.online ? "lp-ws-on" : "lp-ws-off", best ? "lp-ws-best" : "", row.favourite ? "lp-ws-faved" : ""];
    const count = <span className={row.online ? "lp-ws-count" : "lp-ws-count lp-ws-down"}>{players}</span>;
    return (
        <tr className={classes.filter(Boolean).join(" ")} onClick={row.online ? followRow : undefined}>
            <td className="lp-ws-fav">
                <button type="button" className="lp-fav" aria-pressed={row.favourite} aria-label={star} title={star} onClick={() => onToggleFavourite?.(world.id)}>
                    <FavouriteStar on={row.favourite} />
                </button>
            </td>
            <td className="lp-ws-world">
                <span className="lp-ws-head">
                    {row.online ? <a className="lp-ws-link" href={row.link}>{label}</a> : <span className="lp-ws-link">{label}</span>}
                    {world.here && <span className="lp-chip">This world</span>}
                    {best && <span className="lp-chip" title="The world we suggest for you: the quickest from your browser, then the emptiest">Best</span>}
                </span>
                {row.name !== label && <span className="lp-ws-name">{row.name}</span>}
                {/* On a phone the hidden columns' facts show here. */}
                <span className="lp-ws-more">
                    {/* Each fact stays on one line; the line breaks between them. */}
                    <span className="lp-ws-more-line">
                        <span className="lp-ws-fact">
                            <Flag code={row.flag} className="lp-flag lp-flag-small" />
                            {place}
                        </span>
                        {place && <span aria-hidden="true"> · </span>}
                        {count}
                        {row.type && <><span aria-hidden="true"> · </span><span className="lp-ws-fact">{row.type}</span></>}
                    </span>
                    {row.activity && <span className="lp-ws-more-line lp-ws-more-act">{row.activity}</span>}
                </span>
            </td>
            <td className="lp-ws-players">
                {count}
                {bots && <span className="lp-ws-bots">{bots}</span>}
            </td>
            <td className="lp-ws-loc">
                <span className="lp-ws-place" title={flagName(row.flag) || undefined}>
                    <Flag code={row.flag} className="lp-flag" />
                    <span>{place || "-"}</span>
                </span>
            </td>
            <td className={`lp-ws-ping lp-ping-${pingLevel(row.ping)}`} title={pingTitle(site)}>
                <PingText ms={row.ping} />
            </td>
            <td className="lp-ws-type">{row.type || "-"}</td>
            <td className="lp-ws-act">{row.activity || "-"}</td>
            <td className="lp-ws-go">
                {row.online
                    ? <a className="lp-stone lp-stone-small" href={row.link} aria-label={`Play on ${label}`}>Play</a>
                    : <span className="lp-ws-offline">Offline</span>}
            </td>
        </tr>
    );
}

/** The world list as a table: a sorting button in each heading, one row per world. */
export function WorldTable({ rows, sort, site, onSort, onToggleFavourite }: WorldTableProps): JSX.Element {
    return (
        <table className="lp-ws-table">
            <thead>
                <tr>
                    <th scope="col" className="lp-ws-fav"><span className="lp-sr">Favourite</span></th>
                    {COLUMNS.map((column) => {
                        const state = sort.key === column.key ? (sort.descending ? "descending" : "ascending") : "none";
                        return (
                            <th key={column.key} scope="col" className={column.className} aria-sort={state}>
                                <button type="button" className="lp-sort" title={`Sort by ${column.label.toLowerCase()}`} onClick={() => onSort?.(column.key)}>
                                    <SortBadge state={state} />
                                    {column.label}
                                </button>
                            </th>
                        );
                    })}
                    <th scope="col" className="lp-ws-go"><span className="lp-sr">Play</span></th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => <WorldTableRow key={row.world.id} row={row} site={site} onToggleFavourite={onToggleFavourite} />)}
            </tbody>
        </table>
    );
}

export interface WorldSelectProps extends WorldTableProps {
    state: ListState;
    hideOffline: boolean;
    /** A flag code from regionsOf, or "all". */
    region: string;
    onHideOffline?: (hide: boolean) => void;
    onRegion?: (region: string) => void;
    /** The phone's sort list. */
    onSortChoice?: (sort: SortState) => void;
}

/** The World Select box: what it is for, its tools, the table and a note on pings and favourites. */
export function WorldSelect(props: WorldSelectProps): JSX.Element {
    const { state, rows, sort, site, hideOffline, onHideOffline, onRegion, onSortChoice } = props;
    const regions = regionsOf(rows);
    const region = regions.length > 1 && (regions as string[]).includes(props.region) ? props.region : "all";
    const shown = filterRows(rows, { hideOffline, region });
    const online = rows.filter((row) => row.online).length;
    return (
        <section id="world-select" className="lp-box lp-ws" aria-labelledby="lp-ws-title">
            <h2 id="lp-ws-title" className="lp-legend lp-legend-big"><span>World Select</span></h2>
            <p className="lp-ws-intro">Click a world to play on it. Click a heading to sort the list. Star the worlds you like to keep them at the top.</p>
            {state === "loading" && <p className="lp-quiet">Looking for worlds…</p>}
            {state === "failed" && <p className="lp-quiet">The world list is not answering right now. The game itself may still be up: try <a href="/play">Play Now</a>.</p>}
            {state === "ready" && rows.length === 0 && <p className="lp-quiet">No worlds are listed yet.</p>}
            {state === "ready" && rows.length > 0 && (
                <>
                    <div className="lp-ws-tools">
                        <p className="lp-ws-sum">
                            {rows.length} {rows.length === 1 ? "world" : "worlds"} <span aria-hidden="true">·</span> {online} online
                        </p>
                        <div className="lp-ws-filters">
                            <label className="lp-check">
                                <input type="checkbox" checked={hideOffline} onChange={(event) => onHideOffline?.(event.target.checked)} />
                                Hide offline worlds
                            </label>
                            {regions.length > 1 && (
                                <label className="lp-pick">
                                    <span>Region</span>
                                    <select value={region} onChange={(event) => onRegion?.(event.target.value)}>
                                        <option value="all">All regions</option>
                                        {regions.map((flag) => <option key={flag} value={flag}>{regionName(flag)}</option>)}
                                    </select>
                                </label>
                            )}
                            <label className="lp-pick lp-ws-sortpick">
                                <span>Sort by</span>
                                <select
                                    value={sortValue(sort)}
                                    onChange={(event) => {
                                        const chosen = sortFromChoice(event.target.value);
                                        if (chosen) onSortChoice?.(chosen);
                                    }}
                                >
                                    {SORT_CHOICES.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
                                </select>
                            </label>
                        </div>
                    </div>
                    {shown.length > 0 ? (
                        <WorldTable rows={shown} sort={sort} site={site} onSort={props.onSort} onToggleFavourite={props.onToggleFavourite} />
                    ) : (
                        <p className="lp-quiet">
                            No world matches.{" "}
                            <button type="button" className="lp-textbutton" onClick={() => { onHideOffline?.(false); onRegion?.("all"); }}>Show every world</button>
                        </p>
                    )}
                    <p className="lp-ws-note">Ping is measured from your browser, through {site}. Favourites are kept in this browser.</p>
                </>
            )}
        </section>
    );
}
