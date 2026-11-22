/**
 * Ours. The landing page's parts, laid out as the old-school home page lays its own out: a black
 * strip along the top, the logo, how many are playing, legend-titled boxes of green links down the
 * left, riveted stone buttons and a framed picture (with the world we suggest) on the right, the
 * World Select (WorldTable.tsx), a parchment scroll of cards, and the footer. The art is ours
 * (landing/art), the name and colours are Kat-Net RSPS's.
 *
 * Each part draws only what it is given: no state, no requests, no timers. LandingPage.tsx holds
 * the state and draws LandingView; tests render the parts on their own.
 */
import React, { type JSX, type ReactNode } from "react";

import { BRAND_FULL_NAME } from "../config/brand";
import { CardPicture, Flag, Icon, PromoScene, type CardArt, type IconName } from "./art";
import { KatNetLogo, KatNetMark } from "./art/brand";
import type { LandingWorld } from "./landingApi";
import { WorldSelect, type ListState } from "./WorldTable";
import { DEFAULT_SORT, flagName, pingLabel, playersLabel, sortRows, type SortKey, type SortState, type WorldRow } from "./worldSelect";

/** In-page and site links the page uses besides the worlds' own (validated by landingApi.ts). */
export const LINKS = {
    play: "/play",
    worldSelect: "#world-select",
    hiscores: "/hiscores",
    unofficialHiscores: "/hiscores?list=unofficial",
    home: "/",
    katNet: "https://kat-net.us",
} as const;

/** How many worlds the Worlds box lists before "All worlds…". */
export const WORLDS_BOX_LIMIT = 8;

const formatNumber = (value: number): string => value.toLocaleString("en-US");
const known = (value: unknown): number => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0);

// ---- The top: strip, logo, count ------------------------------------------------------------------

/** The black strip along the top: the logo home, and the three ways in. */
export function TopStrip(): JSX.Element {
    return (
        <div className="lp-strip">
            <a className="lp-strip-home" href={LINKS.home} aria-label={BRAND_FULL_NAME}>
                <KatNetLogo variant="compact" className="lp-strip-logo" title="" />
                <KatNetMark className="lp-strip-mark" idPrefix="kn-brand-mark-strip-" title="" />
            </a>
            <nav className="lp-strip-links" aria-label="Site">
                <a href={LINKS.play}>Play Now</a>
                <a href={LINKS.worldSelect}>World Select</a>
                <a href={LINKS.hiscores}>Hiscores</a>
            </nav>
        </div>
    );
}

/** The logo (the page's heading), and the world's own name when the site is one world's. */
export function Banner({ here }: { here?: LandingWorld }): JSX.Element {
    return (
        <header className="lp-banner">
            <h1 className="lp-masthead">
                <KatNetLogo className="lp-logo" />
            </h1>
            {here && (
                <p className="lp-here">
                    <strong>{here.name}</strong>
                    {here.description && <span>{here.description}</span>}
                </p>
            )}
            <p className="lp-tagline">Play in your browser. Nothing to download.</p>
        </header>
    );
}

/** What the count line counts: people and bots on the worlds that are up (a world that answered a ping is up). */
export interface CountFigures {
    players: number;
    bots: number;
    /** Worlds that are up and have bots on them. */
    botWorlds: number;
    online: number;
    worlds: number;
}

export function countFigures(rows: WorldRow[]): CountFigures {
    const figures: CountFigures = { players: 0, bots: 0, botWorlds: 0, online: 0, worlds: rows.length };
    for (const row of rows) {
        if (!row.online) continue;
        figures.online++;
        figures.players += known(row.world.players);
        const bots = known(row.world.bots);
        figures.bots += bots;
        if (bots > 0) figures.botWorlds++;
    }
    return figures;
}

/** "There are currently 14 people playing!", as the old-school home page counts them. */
export function peopleLine(players: number): string {
    if (players <= 0) return "There is currently no one playing.";
    if (players === 1) return "There is currently 1 person playing!";
    return `There are currently ${formatNumber(players)} people playing!`;
}

/** The line under it: the bots, or a nudge when there is no one at all. */
export function botsLine(bots: number, botWorlds: number, players: number): string {
    if (bots <= 0) return players <= 0 ? "Be the first!" : "";
    const what = `${formatNumber(bots)} ${bots === 1 ? "bot" : "bots"}`;
    const where = botWorlds > 1 ? ` across ${botWorlds} worlds` : "";
    return players <= 0 ? `…but ${what} ${bots === 1 ? "is" : "are"} playing${where}.` : `…along with ${what}${where}.`;
}

export function CountLine({ state, figures }: { state: ListState; figures: CountFigures }): JSX.Element {
    if (state === "loading") return <div className="lp-count"><p>Counting players…</p></div>;
    if (state === "failed") {
        return <div className="lp-count"><p>The world list is not answering right now. The game itself may still be up: try Play Now.</p></div>;
    }
    if (figures.worlds === 0) return <div className="lp-count"><p>No worlds are listed yet.</p></div>;
    // Every world down: no one can be the first to play.
    if (figures.online === 0) return <div className="lp-count"><p>No world is online right now. Please try again in a few minutes.</p></div>;
    const { players } = figures;
    const second = botsLine(figures.bots, figures.botWorlds, players);
    return (
        <div className="lp-count">
            <p>
                {players <= 0 ? peopleLine(players) : (
                    <>
                        There {players === 1 ? "is" : "are"} currently <strong className="lp-count-n">{formatNumber(players)}</strong> {players === 1 ? "person" : "people"} playing!
                    </>
                )}
            </p>
            {second && <p className="lp-count-bots">{second}</p>}
        </div>
    );
}

// ---- The left column: legend-titled boxes of links ------------------------------------------------

const GAME_LINKS: readonly { href: string; label: string; icon: IconName }[] = [
    { href: LINKS.play, label: "Play Now", icon: "play" },
    { href: LINKS.worldSelect, label: "World Select", icon: "worlds" },
    { href: LINKS.hiscores, label: "Hiscores", icon: "hiscores" },
    // The hiscores page's other list: everyone in the world, bots included.
    { href: LINKS.unofficialHiscores, label: "Unofficial Hiscores", icon: "bots" },
];

/** A box's title, sitting on its top edge on a black patch of its own. */
function Legend({ id, children }: { id: string; children: ReactNode }): JSX.Element {
    return <h2 id={id} className="lp-legend"><span>{children}</span></h2>;
}

export function GameBox(): JSX.Element {
    return (
        <nav className="lp-box lp-navbox" aria-labelledby="lp-box-game">
            <Legend id="lp-box-game">Game</Legend>
            <ul className="lp-links">
                {GAME_LINKS.map((link) => (
                    <li key={link.href}>
                        <a href={link.href}>
                            <Icon name={link.icon} className="lp-icon" />
                            {link.label}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

function WorldsBoxRow({ row }: { row: WorldRow }): JSX.Element {
    const status = playersLabel(row.world, row.online);
    const place = row.place || flagName(row.flag);
    const inside = (
        <>
            <Flag code={row.flag} className="lp-wb-flag" />
            <span className="lp-wb-name">World {row.number}</span>
            {place && <span className="lp-wb-place"><span className="lp-sr">, </span>{place}</span>}
            <span className="lp-sr">: </span>
            <span className={row.online ? "lp-wb-status" : "lp-wb-status lp-wb-down"}>{status}</span>
        </>
    );
    return <li>{row.online ? <a className="lp-wb-row" href={row.link}>{inside}</a> : <span className="lp-wb-row lp-wb-off">{inside}</span>}</li>;
}

/** One line per world (the first WORLDS_BOX_LIMIT), each a link to play on it while it is up. */
export function WorldsBox({ rows, state, limit = WORLDS_BOX_LIMIT }: { rows: WorldRow[]; state: ListState; limit?: number }): JSX.Element {
    const shown = rows.slice(0, Math.max(0, limit));
    return (
        <section className="lp-box lp-navbox lp-worldsbox" aria-labelledby="lp-box-worlds">
            <Legend id="lp-box-worlds">Worlds</Legend>
            {state === "loading" && <p className="lp-box-quiet">Looking for worlds…</p>}
            {state === "failed" && <p className="lp-box-quiet">The world list is not answering right now.</p>}
            {state === "ready" && rows.length === 0 && <p className="lp-box-quiet">No worlds are listed yet.</p>}
            {shown.length > 0 && <ul className="lp-wb">{shown.map((row) => <WorldsBoxRow key={row.world.id} row={row} />)}</ul>}
            {rows.length > shown.length && (
                <a className="lp-wb-all" href={LINKS.worldSelect}>
                    <Icon name="worlds" className="lp-icon" />
                    All worlds…
                </a>
            )}
        </section>
    );
}

const FIRST_STEPS = [
    "Press Play Now.",
    "Make your character at the login screen.",
    "Your character goes with you to every world.",
    "Pick a world near you for the smoothest play.",
];

export function NewHereBox(): JSX.Element {
    return (
        <section className="lp-box lp-navbox lp-newbox" aria-labelledby="lp-box-new">
            <Legend id="lp-box-new">New here?</Legend>
            <ol className="lp-steps">
                {FIRST_STEPS.map((step) => (
                    <li key={step}>
                        <Icon name="guide" className="lp-icon" />
                        {step}
                    </li>
                ))}
            </ol>
        </section>
    );
}

// ---- The right column: stone buttons and the framed picture ---------------------------------------

export function StoneButtons(): JSX.Element {
    return (
        <div className="lp-stones">
            <a className="lp-stone lp-stone-main" href={LINKS.play}><span>Play Now</span></a>
            <a className="lp-stone" href={LINKS.worldSelect}><span>World Select</span></a>
            <a className="lp-stone" href={LINKS.hiscores}><span>Hiscores</span></a>
        </div>
    );
}

/** "World 2 · Miami · 74 ms": the world, where it is, and its ping once measured. */
export function recommendedText(row: WorldRow): string {
    return [`World ${row.number}`, row.place || flagName(row.flag), typeof row.ping === "number" ? pingLabel(row.ping) : ""].filter(Boolean).join(" · ");
}

/**
 * What the caption calls the world it shows, as it was picked (worldSelect.ts recommendation):
 * "Recommended world" when its ping picked it; before any world answers (or when none does),
 * nothing says which is quickest, so "Our main world" for the default world and "Online now" for
 * the first world up when the default one is down.
 */
export function captionLabel(row: WorldRow): string {
    if (row.recommendedBy === "ping") return "Recommended world";
    return row.world.isDefault ? "Our main world" : "Online now";
}

/** The bar along the bottom of the picture: the world we suggest, and a button to play on it. */
export function PromoCaption({ row, state }: { row: WorldRow | undefined; state: ListState }): JSX.Element {
    if (state === "loading") return <div className="lp-cap"><p className="lp-cap-text"><span className="lp-cap-world">Finding the best world for you…</span></p></div>;
    if (!row) {
        return (
            <div className="lp-cap">
                <p className="lp-cap-text">
                    <span className="lp-cap-world">{state === "failed" ? "The world list is not answering right now." : "No world is online right now."}</span>
                </p>
            </div>
        );
    }
    return (
        <div className="lp-cap">
            <p className="lp-cap-text">
                <span className="lp-cap-label">{captionLabel(row)}</span>
                <span className="lp-cap-world">{recommendedText(row)}</span>
            </p>
            <a className="lp-stone lp-stone-small" href={row.link} aria-label={`Play on World ${row.number}`}>Play</a>
        </div>
    );
}

export function Promo({ row, state }: { row: WorldRow | undefined; state: ListState }): JSX.Element {
    return (
        <div className="lp-promo">
            <PromoScene className="lp-promo-scene" />
            <PromoCaption row={row} state={state} />
        </div>
    );
}

// ---- The scroll: welcome and cards ----------------------------------------------------------------

export interface AboutCard {
    art: CardArt;
    title: string;
    /** The card's kind, before "| Kat-Net RSPS" on its meta line. */
    kind: string;
    text: string;
    href: string;
    /** The link at the end of the text. */
    more: string;
}

/** A rate as people write it: 25, 1.5. */
const rateText = (rate: number): string => rate.toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * The cards on the scroll, from what the worlds say: the experience card only when a world says its
 * rate ("Up to" when they differ), the bots card only when there are bots on the worlds that are up.
 */
export function aboutCards(worlds: LandingWorld[], bots: number): AboutCard[] {
    const cards: AboutCard[] = [{
        art: "worlds", title: "One character, every world", kind: "Worlds",
        text: "Your character, bank and levels are the same on every world. Hop to whichever world is closest to you.",
        href: LINKS.worldSelect, more: "Choose a world…",
    }];
    const rates = worlds.map((world) => world.experienceRate).filter((rate): rate is number => typeof rate === "number" && Number.isFinite(rate) && rate > 0);
    if (rates.length > 0) {
        const top = Math.max(...rates);
        const same = rates.every((rate) => rate === top);
        const pace = top > 1
            ? `Skills level up ${same ? "" : "as much as "}${rateText(top)} times faster than the usual pace.`
            : "Skills level up at the usual pace.";
        cards.push({
            art: "experience", title: `${same ? "" : "Up to "}${rateText(top)}x experience`, kind: "Skills",
            text: `${pace} Each world shows its rate in the World Select.`,
            href: LINKS.worldSelect, more: "See each world's rate…",
        });
    }
    cards.push({
        art: "browser", title: "Plays in your browser", kind: "Getting started",
        text: `No download and no launcher: ${BRAND_FULL_NAME} runs in your web browser.`,
        href: LINKS.play, more: "Play now…",
    });
    if (bots > 0) {
        const many = bots !== 1;
        cards.push({
            art: "bots", title: "Never a quiet world", kind: "Worlds",
            text: many
                ? `${formatNumber(bots)} bots train their skills, trade at the Grand Exchange and fight across the worlds, so there is always someone around.`
                : "1 bot trains its skills, trades at the Grand Exchange and fights across the worlds, so there is always someone around.",
            href: LINKS.worldSelect, more: "See the worlds…",
        });
    }
    cards.push({
        art: "hiscores", title: "Hiscores", kind: "Hiscores",
        text: "See how your skills rank against everyone else's.",
        href: LINKS.hiscores, more: "Open the hiscores…",
    });
    return cards;
}

export function AboutCards({ cards }: { cards: AboutCard[] }): JSX.Element {
    return (
        <ul className="lp-cards">
            {cards.map((card) => (
                <li key={card.art} className="lp-card">
                    {/* The picture is a second way to the same link: mouse only, so readers hear it once. */}
                    <a className="lp-card-figure" href={card.href} tabIndex={-1} aria-hidden="true">
                        <CardPicture name={card.art} />
                    </a>
                    <div className="lp-card-body">
                        <h3><a href={card.href}>{card.title}</a></h3>
                        <p className="lp-card-meta">{card.kind}<span aria-hidden="true"> | </span><span className="lp-sr">, </span>{BRAND_FULL_NAME}</p>
                        <p className="lp-card-text">
                            {card.text} <a href={card.href}>{card.more}</a>
                        </p>
                    </div>
                </li>
            ))}
        </ul>
    );
}

export function WelcomeScroll({ worlds, bots }: { worlds: LandingWorld[]; bots: number }): JSX.Element {
    return (
        <div className="lp-scroll">
            <section className="lp-paper" aria-labelledby="lp-welcome">
                <h2 id="lp-welcome" className="lp-welcome">Welcome to <span className="lp-nowrap">{BRAND_FULL_NAME}!</span></h2>
                <p className="lp-intro">
                    {BRAND_FULL_NAME} is a free Old School RuneScape private server that you play in your web browser. There is nothing to
                    download: press Play Now, make your character at the login screen, and you are in. Your character goes with you to every
                    Kat-Net world.
                </p>
                <h2 className="lp-about">About {BRAND_FULL_NAME}</h2>
                <AboutCards cards={aboutCards(worlds, bots)} />
                <p className="lp-close">
                    Ready? <a href={LINKS.play}>Play now</a> or <a href={LINKS.worldSelect}>choose a world</a>.
                </p>
            </section>
        </div>
    );
}

// ---- The footer -------------------------------------------------------------------------------------

export function Footer(): JSX.Element {
    return (
        <footer className="lp-footer">
            <KatNetMark className="lp-foot-mark" title="" />
            <nav className="lp-foot-links" aria-label="Footer">
                <a href={LINKS.play}>Play Now</a>
                <span aria-hidden="true">|</span>
                <a href={LINKS.worldSelect}>World Select</a>
                <span aria-hidden="true">|</span>
                <a href={LINKS.hiscores}>Hiscores</a>
            </nav>
            <p>
                {BRAND_FULL_NAME} is part of{" "}
                <a href={LINKS.katNet} target="_blank" rel="noopener noreferrer">
                    Kat-Net Servers
                    <Icon name="external" className="lp-ext" />
                    <span className="lp-sr"> (opens in a new tab)</span>
                </a>
            </p>
            <p className="lp-disclaimer">
                {BRAND_FULL_NAME} is a fan-made server. It is not affiliated with or endorsed by Jagex Ltd. Old School RuneScape and
                RuneScape are trademarks of Jagex Ltd.
            </p>
        </footer>
    );
}

// ---- The whole page ---------------------------------------------------------------------------------

export interface LandingViewProps {
    state: ListState;
    /** The worlds as read (landingApi.ts); [] until the list has come. */
    worlds: LandingWorld[];
    /** buildRows(worlds, pings, favourites), in the list's order. */
    rows: WorldRow[];
    sort: SortState;
    hideOffline: boolean;
    region: string;
    /** The address the page was opened at ("rs.kat-net.us"). */
    site: string;
    onSort?: (key: SortKey) => void;
    onSortChoice?: (sort: SortState) => void;
    onToggleFavourite?: (id: string) => void;
    onHideOffline?: (hide: boolean) => void;
    onRegion?: (region: string) => void;
}

export function LandingView(props: LandingViewProps): JSX.Element {
    const { state, worlds, rows } = props;
    const here = worlds.find((world) => world.here);
    const figures = countFigures(rows);
    const recommended = rows.find((row) => row.recommended);
    return (
        <div className="lp-page">
            <div className="lp-column">
                <TopStrip />
                <Banner here={here} />
                <main className="lp-main">
                    <CountLine state={state} figures={figures} />
                    <div className="lp-home">
                        {/* The buttons first, for the keyboard and screen readers as on a narrow screen; a wide one puts them on the right (LandingPage.css). */}
                        <div className="lp-home-main">
                            <StoneButtons />
                            <a className="lp-manual" href={LINKS.worldSelect}>Manually select world</a>
                            <Promo row={recommended} state={state} />
                        </div>
                        <div className="lp-home-nav">
                            <GameBox />
                            {/* Favourites first, then by number, as the World Select starts. */}
                            <WorldsBox rows={sortRows(rows, DEFAULT_SORT)} state={state} />
                            <NewHereBox />
                        </div>
                    </div>
                    <WorldSelect
                        state={state}
                        rows={sortRows(rows, props.sort)}
                        sort={props.sort}
                        site={props.site}
                        hideOffline={props.hideOffline}
                        region={props.region}
                        onSort={props.onSort}
                        onSortChoice={props.onSortChoice}
                        onToggleFavourite={props.onToggleFavourite}
                        onHideOffline={props.onHideOffline}
                        onRegion={props.onRegion}
                    />
                    <WelcomeScroll worlds={worlds} bots={figures.bots} />
                </main>
                <Footer />
            </div>
        </div>
    );
}
