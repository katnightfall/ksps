// Ours. The landing page's parts (landing/LandingParts.tsx, landing/WorldTable.tsx), rendered with
// sample worlds: the World Select's headings, stars, rows and filters, the boxes, the picture's
// caption, the cards and the count line, and that every link on the page is one we mean.
import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { readWorlds, type LandingWorld } from "../landing/landingApi";
import { zoomableViewport } from "../landing/LandingPage";
import {
    aboutCards, AboutCards, botsLine, captionLabel, CountLine, countFigures, LandingView, LINKS, peopleLine, PromoCaption, recommendedText, WorldsBox,
    type LandingViewProps,
} from "../landing/LandingParts";
import { filterRows, regionsOf, SORT_CHOICES, sortFromChoice, WorldSelect, WorldTable, type ListState } from "../landing/WorldTable";
import { buildRows, DEFAULT_SORT, sortRows, worldLink, type SortState, type WorldRow } from "../landing/worldSelect";

/** /worlds.json as the master sends it today: world 5 is down on the board (it still answers pings). */
const LIVE = {
    worlds: [
        { id: "1", name: "1 - Kat-Net - US Dallas", description: "Dallas", location: "Dallas", here: false, default: true, home: "/play", play: "/play",
            hiscores: "/hiscores", online: true, players: 0, bots: 1925, experienceRate: 25 },
        { id: "2", name: "2 - Kat-Net - US Miami", description: "Miami", location: "Miami", here: false, home: "/play?world=2", play: "/play?world=2",
            hiscores: "/hiscores?world=2", online: true, players: 3, bots: 1925, experienceRate: 25 },
        { id: "3", name: "3 - Kat-Net - US NYC", description: "New York", location: "New York", here: false, home: "/play?world=3", play: "/play?world=3",
            hiscores: "/hiscores?world=3", online: true, players: 1, bots: 1925, experienceRate: 25 },
        { id: "4", name: "4 - Kat-Net - US SD", description: "South Dakota", location: "SD", here: false, home: "/play?world=4", play: "/play?world=4",
            hiscores: "/hiscores?world=4", online: true, players: 0, bots: 1925, experienceRate: 25 },
        { id: "5", name: "5 - Kat-Net - UK", description: "United Kingdom", location: "United Kindom", here: false, home: "/play?world=5", play: "/play?world=5",
            hiscores: "/hiscores?world=5", online: false, players: null, bots: null },
    ],
};

const worlds = (answer: unknown = LIVE): LandingWorld[] => readWorlds(answer);
const pings = (entries: Record<string, number | null>) => new Map(Object.entries(entries));
const rowsOf = (list: LandingWorld[], times: Record<string, number | null> = {}, favourites: string[] = []): WorldRow[] =>
    buildRows(list, pings(times), new Set(favourites));

const render = (element: React.ReactElement): string => renderToStaticMarkup(element);
/** The text a person reads: tags dropped, entities read. */
const text = (markup: string): string =>
    markup.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const hrefs = (markup: string): string[] => [...markup.matchAll(/\shref="([^"]*)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
const tableRows = (markup: string): string[] => [...markup.matchAll(/<tr class="lp-ws-row[^"]*"[\s\S]*?<\/tr>/g)].map((match) => match[0]);

function table(rows: WorldRow[], sort: SortState = DEFAULT_SORT): string {
    return render(React.createElement(WorldTable, { rows: sortRows(rows, sort), sort, site: "rs.kat-net.us" }));
}

function page(props: Partial<LandingViewProps> = {}): string {
    const list = props.worlds ?? worlds();
    return render(React.createElement(LandingView, {
        state: "ready", worlds: list, rows: rowsOf(list, { 1: 40, 2: 70, 3: 100, 4: 115, 5: 165 }), sort: DEFAULT_SORT,
        hideOffline: false, region: "all", site: "rs.kat-net.us", ...props,
    }));
}

test("each heading sorts, and the sorted one says which way", () => {
    const rows = rowsOf(worlds());
    for (const [sort, column, look] of [
        [DEFAULT_SORT, "World", "up"],
        [{ key: "players", descending: true }, "Players", "down"],
        [{ key: "ping", descending: false }, "Ping", "up"],
    ] as const) {
        const markup = table(rows, sort);
        const headings = [...markup.matchAll(/<th scope="col" class="[^"]*"( aria-sort="([a-z]+)")?>([\s\S]*?)<\/th>/g)];
        assert.equal(headings.length, 8, "star, six columns, play");
        const sortable = headings.filter((heading) => heading[1]);
        assert.deepEqual(sortable.map((heading) => text(heading[3])), ["World", "Players", "Location", "Ping", "Type", "Activity"]);
        for (const heading of sortable) {
            assert.match(heading[3], /^<button type="button" class="lp-sort"/, "each heading is a button");
            const active = text(heading[3]) === column;
            assert.equal(heading[2], active ? (sort.descending ? "descending" : "ascending") : "none", text(heading[3]));
            assert.match(heading[3], new RegExp(`lp-sort-badge lp-sort-${active ? look : "off"}"`));
            assert.match(heading[3], /aria-hidden="true"/, "the round button is drawing only");
        }
        // Exactly one column is the order.
        assert.equal(sortable.filter((heading) => heading[2] !== "none").length, 1);
    }
});

test("each star is a toggle named for its world", () => {
    const markup = table(rowsOf(worlds(), {}, ["2"]));
    const stars = [...markup.matchAll(/<button type="button" class="lp-fav" aria-pressed="(true|false)" aria-label="([^"]+)"/g)];
    assert.equal(stars.length, 5);
    // Favourites first: world 2, then the rest by number.
    assert.deepEqual(stars.map((star) => [star[1], star[2]]), [
        ["true", "Remove World 2 from your favourites"],
        ["false", "Add World 1 to your favourites"],
        ["false", "Add World 3 to your favourites"],
        ["false", "Add World 4 to your favourites"],
        ["false", "Add World 5 to your favourites"],
    ]);
});

test("a world that is down has no way to play on it; one that answers its ping is up whatever the board says", () => {
    // World 5: down on the board, and no answer to its ping either.
    let rows = tableRows(table(rowsOf(worlds(), { 1: 40, 2: 70, 3: 100, 4: 115, 5: null })));
    assert.equal(rows.length, 5);
    const down = rows[4];
    assert.match(down, /lp-ws-off/);
    assert.doesNotMatch(down, /href=/, "no world link and no Play button");
    assert.match(down, /<span class="lp-ws-link">World 5<\/span>/);
    assert.match(down, /<span class="lp-ws-offline">Offline<\/span>/);
    assert.match(down, /lp-ws-count lp-ws-down">Offline</);
    for (const [index, row] of rows.slice(0, 4).entries()) {
        // World 1 too: the default world's bare /play would open the world last picked in the game.
        const play = `/play?world=${index + 1}`;
        assert.match(row, /lp-ws-on/);
        assert.deepEqual(hrefs(row), [play, play], "the world link and its Play button");
        assert.match(row, new RegExp(`aria-label="Play on World ${index + 1}"`));
    }
    // World 5 answers its ping (the board is wrong): it can be played, and says how quick it is.
    rows = tableRows(table(rowsOf(worlds(), { 5: 165 })));
    assert.match(rows[4], /lp-ws-on/);
    assert.deepEqual(hrefs(rows[4]), ["/play?world=5", "/play?world=5"]);
    assert.match(rows[4], /lp-ws-count">Online</);
    assert.match(rows[4], /lp-ping-fair[^>]*>165 ms</);
});

test("Best is on the recommended row only, and only once a ping picked it", () => {
    const rounds: Record<string, number | null>[] = [{ 1: 40, 2: 70, 3: 100, 4: 115, 5: 165 }, { 1: 90, 2: 30, 3: 35, 4: 140, 5: 160 }, { 3: 95 }];
    for (const times of rounds) {
        const rows = rowsOf(worlds(), times);
        const best = rows.find((row) => row.recommended);
        assert.ok(best);
        assert.equal(best.recommendedBy, "ping");
        const shown = tableRows(table(rows));
        const withChip = shown.filter((row) => />Best<\/span>/.test(row));
        assert.equal(withChip.length, 1);
        assert.match(withChip[0], new RegExp(`>World ${best.number}<`));
        assert.match(withChip[0], /lp-ws-best/);
        assert.equal(shown.filter((row) => /lp-ws-best/.test(row)).length, 1);
    }
    // With pings, the quickest (ties go to the emptier world).
    assert.equal(rowsOf(worlds(), { 1: 90, 2: 30, 3: 35, 4: 140 }).find((row) => row.recommended)?.number, 3);
    // Before any ping, and when no world answers, the default world is suggested, but nothing
    // says it is the quickest: no "Best" and no violet edge.
    const silent: Record<string, number | null>[] = [{}, { 1: null, 2: null, 3: null, 4: null, 5: null }];
    for (const times of silent) {
        const rows = rowsOf(worlds(), times);
        const pick = rows.find((row) => row.recommended);
        assert.equal(pick?.number, 1);
        assert.equal(pick?.recommendedBy, "default");
        const markup = table(rows);
        assert.doesNotMatch(markup, />Best</);
        assert.doesNotMatch(markup, /lp-ws-best/);
    }
});

test("a row says what the world is: name, players and bots, place and flag, ping, type and activity", () => {
    const [first] = tableRows(table(rowsOf(worlds(), { 1: 51 })));
    assert.match(first, /<a class="lp-ws-link" href="\/play\?world=1">World 1<\/a>/);
    assert.match(first, /<span class="lp-ws-name">Kat-Net - US Dallas<\/span>/);
    assert.match(first, /<span class="lp-ws-count">No one<\/span><span class="lp-ws-bots">1,925 bots<\/span>/);
    assert.match(first, /title="United States"><svg class="lp-flag"[^>]*>[\s\S]*?<\/svg><span>Dallas<\/span>/);
    assert.match(first, /lp-ws-ping lp-ping-good" title="Time for a message to reach the world and come back, from your browser through rs\.kat-net\.us">51 ms</);
    assert.match(first, /<td class="lp-ws-type">25x XP<\/td><td class="lp-ws-act">-<\/td>/);
    // Not measured yet, and no answer: shown as a mark, said in words.
    const [waiting] = tableRows(table(rowsOf(worlds())));
    assert.match(waiting, /<span aria-hidden="true">…<\/span><span class="lp-sr">Not measured yet<\/span>/);
    const [silent] = tableRows(table(rowsOf(worlds(), { 1: null })));
    assert.match(silent, /<span aria-hidden="true">–<\/span><span class="lp-sr">No answer<\/span>/);
});

test("the tools: hide offline worlds, the region list only when there are two countries, and the phone's sort list", () => {
    const rows = sortRows(rowsOf(worlds(), { 5: null }), DEFAULT_SORT);
    assert.deepEqual(filterRows(rows, { hideOffline: true, region: "all" }).map((row) => row.number), [1, 2, 3, 4]);
    assert.deepEqual(filterRows(rows, { hideOffline: false, region: "gb" }).map((row) => row.number), [5]);
    assert.deepEqual(filterRows(rows, { hideOffline: true, region: "gb" }), []);
    assert.deepEqual(regionsOf(rows), ["gb", "us"], "United Kingdom before United States");

    const select = (extra: { hideOffline?: boolean; region?: string; state?: ListState; rows?: WorldRow[] } = {}) => render(React.createElement(WorldSelect, {
        state: extra.state ?? "ready", rows: extra.rows ?? rows, sort: DEFAULT_SORT, site: "rs.kat-net.us",
        hideOffline: extra.hideOffline ?? false, region: extra.region ?? "all",
    }));
    let markup = select();
    assert.match(markup, /^<section id="world-select"/);
    assert.match(text(markup), /5 worlds · 4 online/);
    assert.match(markup, /<input type="checkbox"\/>Hide offline worlds/);
    assert.match(markup, /<option value="all" selected="">All regions<\/option><option value="gb">United Kingdom<\/option><option value="us">United States<\/option>/);
    assert.equal(tableRows(markup).length, 5);
    assert.match(text(markup), /Ping is measured from your browser, through rs\.kat-net\.us\. Favourites are kept in this browser\./);

    markup = select({ hideOffline: true });
    assert.match(markup, /<input type="checkbox" checked=""\/>/);
    assert.deepEqual(tableRows(markup).map((row) => />World (\d+)</.exec(row)?.[1]), ["1", "2", "3", "4"]);
    markup = select({ region: "gb" });
    assert.deepEqual(tableRows(markup).map((row) => />World (\d+)</.exec(row)?.[1]), ["5"]);
    markup = select({ region: "gb", hideOffline: true });
    assert.equal(tableRows(markup).length, 0);
    assert.match(text(markup), /No world matches\. Show every world/);
    // A region the list no longer has shows every world.
    assert.equal(tableRows(select({ region: "de" })).length, 5);

    // One country: no region list.
    const american = rows.filter((row) => row.flag === "us");
    assert.doesNotMatch(select({ rows: american }), /All regions/);

    // The phone's sort list names every column both ways, and reads back as the sort it says.
    assert.equal(SORT_CHOICES.length, 12);
    for (const choice of SORT_CHOICES) {
        const sort = sortFromChoice(choice.value);
        assert.ok(sort, choice.value);
        assert.equal(`${sort.key}-${sort.descending ? "desc" : "asc"}`, choice.value);
    }
    assert.equal(sortFromChoice("javascript-asc"), undefined);
    assert.match(select(), /<option value="world-asc" selected="">World, lowest number first<\/option>/);

    // Before the list, and when it does not come.
    assert.match(text(select({ state: "loading", rows: [] })), /Looking for worlds…/);
    assert.match(text(select({ state: "failed", rows: [] })), /The world list is not answering right now\. The game itself may still be up: try Play Now\./);
    assert.doesNotMatch(select({ state: "loading", rows: [] }), /<table/);
});

test("the count line: no one, one person, many people, and the bots", () => {
    assert.equal(peopleLine(0), "There is currently no one playing.");
    assert.equal(peopleLine(1), "There is currently 1 person playing!");
    assert.equal(peopleLine(14), "There are currently 14 people playing!");
    assert.equal(peopleLine(109339), "There are currently 109,339 people playing!");
    assert.equal(botsLine(7700, 4, 0), "…but 7,700 bots are playing across 4 worlds.");
    assert.equal(botsLine(7700, 4, 3), "…along with 7,700 bots across 4 worlds.");
    assert.equal(botsLine(1925, 1, 3), "…along with 1,925 bots.");
    assert.equal(botsLine(1, 1, 0), "…but 1 bot is playing.");
    assert.equal(botsLine(0, 0, 0), "Be the first!");
    assert.equal(botsLine(0, 0, 2), "");

    const line = (state: ListState, rows: WorldRow[]) => text(render(React.createElement(CountLine, { state, figures: countFigures(rows) })));
    assert.equal(line("loading", []), "Counting players…");
    assert.equal(line("failed", []), "The world list is not answering right now. The game itself may still be up: try Play Now.");
    assert.equal(line("ready", []), "No worlds are listed yet.");
    // The live list: 4 people on worlds 2 and 3, bots on worlds 1 to 4; world 5 is down.
    assert.equal(line("ready", rowsOf(worlds())), "There are currently 4 people playing!…along with 7,700 bots across 4 worlds.");
    const one = worlds({ worlds: [{ id: "a", online: true, players: 1, bots: 0 }] });
    assert.equal(line("ready", rowsOf(one)), "There is currently 1 person playing!");
    const empty = worlds({ worlds: [{ id: "a", online: true, players: 0, bots: 50 }, { id: "b", online: true, players: 0, bots: 25 }] });
    assert.equal(line("ready", rowsOf(empty)), "There is currently no one playing.…but 75 bots are playing across 2 worlds.");
    // The number of people stands out.
    assert.match(render(React.createElement(CountLine, { state: "ready", figures: countFigures(rowsOf(worlds())) })), /<strong class="lp-count-n">4<\/strong>/);
    // Who is on a world that answered its ping counts, as the table shows it up.
    const answered = worlds({ worlds: [{ id: "a", online: false, players: 2, bots: 10 }] });
    assert.equal(countFigures(rowsOf(answered)).players, 0);
    assert.equal(countFigures(rowsOf(answered, { a: 20 })).players, 2);
    // Every world down (and silent): no one can be the first to play.
    const down = worlds({ worlds: [{ id: "a", online: false }, { id: "b", online: false }] });
    assert.equal(line("ready", rowsOf(down, { a: null, b: null })), "No world is online right now. Please try again in a few minutes.");
    assert.equal(line("ready", rowsOf(down, { a: null, b: 30 })), "There is currently no one playing.Be the first!", "one answered: it is up");
});

test("the Worlds box lists the first 8 worlds, then a link to all of them", () => {
    const many = worlds({ worlds: Array.from({ length: 12 }, (_, index) => ({ id: `w${index + 1}`, name: `World ${index + 1}`, online: index !== 2, players: index,
        play: `/play?world=w${index + 1}`, location: index % 2 ? "London" : "Dallas" })) });
    const markup = render(React.createElement(WorldsBox, { rows: sortRows(rowsOf(many), DEFAULT_SORT), state: "ready" }));
    const lines = [...markup.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    assert.equal(lines.length, 8);
    assert.match(lines[0], /^<a class="lp-wb-row" href="\/play\?world=w1">/);
    assert.match(text(lines[0]), /^World 1, Dallas: No one$/);
    assert.match(text(lines[1]), /^World 2, London: 1 player$/);
    // World 3 is down: not a link, and it says so.
    assert.match(lines[2], /^<span class="lp-wb-row lp-wb-off">/);
    assert.match(lines[2], /lp-wb-status lp-wb-down">Offline</);
    assert.match(markup, /<a class="lp-wb-all" href="#world-select">[\s\S]*?All worlds…<\/a><\/section>$/);
    // Five worlds: no "All worlds".
    assert.doesNotMatch(render(React.createElement(WorldsBox, { rows: rowsOf(worlds()), state: "ready" })), /All worlds/);
    assert.match(text(render(React.createElement(WorldsBox, { rows: [], state: "loading" }))), /Looking for worlds…/);
});

test("the picture's caption: the world we suggest, then a button to play on it", () => {
    const rows = rowsOf(worlds(), { 1: 90, 2: 74, 3: 100, 4: 115, 5: 165 });
    const best = rows.find((row) => row.recommended);
    assert.equal(best?.number, 2);
    assert.equal(recommendedText(best!), "World 2 · Miami · 74 ms");
    const markup = render(React.createElement(PromoCaption, { row: best, state: "ready" }));
    assert.match(text(markup), /^Recommended worldWorld 2 · Miami · 74 msPlay$/);
    assert.deepEqual(hrefs(markup), ["/play?world=2"]);
    assert.match(markup, /aria-label="Play on World 2"/);
    // Before pings, or when no world answers: the default world, called what it is, with no ping.
    const silent: Record<string, number | null>[] = [{}, { 1: null, 2: null, 3: null, 4: null, 5: null }];
    for (const times of silent) {
        const main = rowsOf(worlds(), times).find((row) => row.recommended)!;
        assert.equal(recommendedText(main), "World 1 · Dallas");
        assert.equal(captionLabel(main), "Our main world");
        assert.match(text(render(React.createElement(PromoCaption, { row: main, state: "ready" }))), /^Our main worldWorld 1 · DallasPlay$/);
    }
    // The default world down, and no ping in: the first world up.
    const noDefault = worlds({ worlds: LIVE.worlds.map((entry) => (entry.default ? { ...entry, online: false } : entry)) });
    const first = rowsOf(noDefault).find((row) => row.recommended)!;
    assert.equal(first.number, 2);
    assert.equal(captionLabel(first), "Online now");
    // A world with no place said: its country.
    const nowhere = rowsOf(worlds({ worlds: [{ id: "x", name: "Kat-Net - UK", online: true }] }));
    assert.equal(recommendedText(nowhere[0]), "World 1 · United Kingdom");
    assert.equal(text(render(React.createElement(PromoCaption, { row: undefined, state: "ready" }))), "No world is online right now.");
    assert.equal(text(render(React.createElement(PromoCaption, { row: undefined, state: "loading" }))), "Finding the best world for you…");
    assert.doesNotMatch(render(React.createElement(PromoCaption, { row: undefined, state: "failed" })), /href=/);
});

test("the cards on the scroll follow what the worlds say", () => {
    const titles = (list: LandingWorld[], bots: number) => aboutCards(list, bots).map((card) => card.title);
    assert.deepEqual(titles(worlds(), 7700), ["One character, every world", "25x experience", "Plays in your browser", "Never a quiet world", "Hiscores"]);
    const cards = aboutCards(worlds(), 7700);
    assert.equal(cards[1].text, "Skills level up 25 times faster than the usual pace. Each world shows its rate in the World Select.");
    assert.equal(cards[3].text, "7,700 bots train their skills, trade at the Grand Exchange and fight across the worlds, so there is always someone around.");
    // Rates that differ: "Up to" the highest.
    const mixed = worlds({ worlds: [{ id: "a", experienceRate: 25 }, { id: "b", experienceRate: 10 }, { id: "c" }] });
    assert.equal(aboutCards(mixed, 0)[1].title, "Up to 25x experience");
    assert.match(aboutCards(mixed, 0)[1].text, /^Skills level up as much as 25 times faster/);
    assert.equal(aboutCards(worlds({ worlds: [{ id: "a", experienceRate: 1.5 }] }), 0)[1].title, "1.5x experience");
    // No rate said, no bots: neither card.
    assert.deepEqual(titles(worlds({ worlds: [{ id: "a" }] }), 0), ["One character, every world", "Plays in your browser", "Hiscores"]);

    const markup = render(React.createElement(AboutCards, { cards }));
    assert.equal(markup.match(/<li class="lp-card">/g)?.length, 5);
    assert.match(markup, /<h3><a href="#world-select">One character, every world<\/a><\/h3>/);
    assert.match(text(markup), /Worlds \| , Kat-Net RSPS/);
    // The picture is a second way to the same place: kept out of the keyboard's and the reader's way.
    assert.equal(markup.match(/<a class="lp-card-figure" href="[^"]+" tabindex="-1" aria-hidden="true">/g)?.length, 5);
});

test("every link on the page is a world's own (as read) or one of the page's; none runs script", () => {
    // A hostile list: its links are read as safe ones (landingApi.ts) before they reach the page.
    const script = ["javascript", "alert(1)"].join(":");
    const hostile = worlds({ worlds: [
        ...LIVE.worlds,
        { id: "evil", name: "<script>alert(1)</script>", online: true, players: 1, play: script, hiscores: "data:text/html,hi", home: "vbscript:x" },
        { id: "far", name: "Elsewhere", online: true, play: "https://far.example.com/play", hiscores: "https://far.example.com/hiscores", home: "https://far.example.com/" },
    ] });
    for (const props of [{}, { worlds: hostile, rows: rowsOf(hostile, {}, ["evil"]) }, { state: "loading" as const, worlds: [], rows: [] }, { state: "failed" as const, worlds: [], rows: [] }]) {
        const markup = page(props);
        const list = props.worlds ?? worlds();
        const allowed = new Set<string>([...Object.values(LINKS), ...list.flatMap((world) => [world.play, worldLink(world), world.hiscores])]);
        const found = hrefs(markup);
        assert.ok(found.length > 10);
        for (const href of found) {
            assert.ok(allowed.has(href), `unexpected link ${href}`);
            assert.doesNotMatch(href, /^\s*(javascript|data|vbscript):/i);
        }
        assert.doesNotMatch(markup, /javascript:|data:text|vbscript:/i);
        assert.doesNotMatch(markup, /<script/i, "names are text, never markup");
    }
    // The one outside link opens in a new tab and says so.
    assert.match(page(), /<a href="https:\/\/kat-net\.us" target="_blank" rel="noopener noreferrer">Kat-Net Servers<svg class="lp-ext"[\s\S]*?<span class="lp-sr"> \(opens in a new tab\)<\/span><\/a>/);
});

test("every link to World 1, the default world, names it; Play Now stays the bare /play", () => {
    // The bare /play opens the world the player last picked in the game, which may be another one.
    const list = worlds();
    assert.equal(list[0].play, "/play", "as the master sends it");
    assert.equal(worldLink(list[0]), "/play?world=1");
    assert.deepEqual(list.slice(1).map(worldLink), ["/play?world=2", "/play?world=3", "/play?world=4", "/play?world=5"], "the others as they are");
    // With World 1 the quickest: the table's World link and Play button, the Worlds box and the caption.
    const markup = page({ rows: rowsOf(list, { 1: 30, 2: 70, 3: 100, 4: 115, 5: 165 }) });
    const [row] = tableRows(markup);
    assert.deepEqual(hrefs(row), ["/play?world=1", "/play?world=1"]);
    assert.match(markup, /<a class="lp-wb-row" href="\/play\?world=1">/);
    assert.match(markup, /<span class="lp-cap-label">Recommended world<\/span><span class="lp-cap-world">World 1 · Dallas · 30 ms<\/span><\/p><a class="lp-stone lp-stone-small" href="\/play\?world=1"/);
    // The ways in that do not name a world.
    assert.match(markup, /<a class="lp-stone lp-stone-main" href="\/play"><span>Play Now<\/span><\/a>/);
    assert.match(markup, /<nav class="lp-strip-links" aria-label="Site"><a href="\/play">Play Now<\/a>/);
    // A world's own site (not the master): its bare /play is its own, and stays as it is.
    const own = readWorlds({ worlds: [{ id: "solo", here: true, default: true, home: "/", play: "/play", hiscores: "/hiscores", online: true }] });
    assert.equal(worldLink(own[0]), "/play");
    // Only a world marked default, played at /play, with an id that is one.
    assert.equal(worldLink(readWorlds({ worlds: [{ id: "a", play: "/play" }] })[0]), "/play");
    assert.equal(worldLink({ ...list[0], id: "Bad Id" }), "/play");
    assert.equal(worldLink({ ...list[0], play: "https://far.example.com/play" }), "https://far.example.com/play");
});

test("the page lets a phone zoom: the game's viewport tag without its zoom lock", () => {
    assert.equal(zoomableViewport("width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"),
        "width=device-width, initial-scale=1, viewport-fit=cover");
    assert.equal(zoomableViewport("width=device-width,initial-scale=1,maximum-scale=1,minimum-scale=1,User-Scalable=0"), "width=device-width, initial-scale=1");
    assert.equal(zoomableViewport("width=device-width, initial-scale=1"), "width=device-width, initial-scale=1");
    assert.equal(zoomableViewport(""), "");
});

test("the whole page: one of each id, the logo as its heading, and the World Select in reach", () => {
    const markup = page();
    const ids = [...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    const seen = new Set<string>();
    for (const id of ids) {
        assert.ok(!seen.has(id), `id "${id}" appears twice`);
        seen.add(id);
    }
    for (const [, ref] of markup.matchAll(/url\(#([^)]+)\)/g)) assert.ok(seen.has(ref), `url(#${ref}) has nothing to point at`);
    for (const [, ref] of markup.matchAll(/aria-labelledby="([^"]+)"/g)) assert.ok(seen.has(ref), `aria-labelledby="${ref}" has nothing to point at`);
    assert.ok(seen.has("world-select"));
    // The page's heading is the logo, named Kat-Net RSPS.
    assert.match(markup, /<h1 class="lp-masthead"><svg class="lp-logo" viewBox="0 0 520 150" role="img" aria-label="Kat-Net RSPS">/);
    assert.equal(markup.match(/<h1/g)?.length, 1);
    assert.match(text(markup), /Welcome to Kat-Net RSPS!/);
    assert.match(text(markup), /Kat-Net RSPS is a fan-made server\. It is not affiliated with or endorsed by Jagex Ltd\./);
    // The strip's link home is named once, not by both of its pictures.
    assert.match(markup, /<a class="lp-strip-home" href="\/" aria-label="Kat-Net RSPS"><svg class="lp-strip-logo" viewBox="0 0 172 24" aria-hidden="true"/);
    // Stone buttons, as on the old-school page.
    assert.deepEqual([...markup.matchAll(/<a class="lp-stone[^"]*" href="([^"]+)"><span>([^<]+)<\/span><\/a>/g)].map((match) => [match[1], match[2]]),
        [["/play", "Play Now"], ["#world-select", "World Select"], ["/hiscores", "Hiscores"]]);
    // After the strip, the keyboard and screen readers reach the buttons and the picture before
    // the boxes, the order a narrow screen shows them in (a wide one puts the boxes on the left).
    const order = ['class="lp-home-main"', "lp-stone lp-stone-main", 'class="lp-cap"', 'class="lp-home-nav"', 'id="lp-box-game"', 'id="world-select"']
        .map((mark) => markup.indexOf(mark));
    assert.ok(order.every((at) => at >= 0), String(order));
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    // On one world's own site, its name and description show under the logo.
    const own = worlds({ worlds: [{ id: "solo", name: "Solo World", description: "A quiet place", here: true, online: true, players: 2 }] });
    assert.match(text(page({ worlds: own, rows: rowsOf(own) })), /Solo WorldA quiet place/);
    assert.match(page({ worlds: own, rows: rowsOf(own) }), />This world</);
});
