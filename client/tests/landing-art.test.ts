// Ours. The landing page's own art (landing/art): every picture renders as an <svg>, ids never
// clash when the pictures share a page, and the CSS textures are small, self-contained SVG files
// with the sizes the CSS in landing/art/index.tsx relies on.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CardPicture, Emblem, FavouriteStar, Flag, Icon, PromoScene, type CardArt, type FlagCode, type IconName } from "../landing/art";

// Records, so a new code or name in the art has to be added here too.
const FLAGS = Object.keys({ us: 1, gb: 1, ca: 1, au: 1, nl: 1, se: 1, fi: 1, de: 1, unknown: 1 } satisfies Record<FlagCode, 1>) as FlagCode[];
const ICONS = Object.keys({ play: 1, worlds: 1, hiscores: 1, bots: 1, guide: 1, external: 1 } satisfies Record<IconName, 1>) as IconName[];
const CARDS = Object.keys({ worlds: 1, experience: 1, browser: 1, bots: 1, hiscores: 1 } satisfies Record<CardArt, 1>) as CardArt[];

const render = (element: React.ReactElement) => renderToStaticMarkup(element);
const flag = (code: FlagCode) => render(React.createElement(Flag, { code }));
const icon = (name: IconName) => render(React.createElement(Icon, { name }));
const card = (name: CardArt) => render(React.createElement(CardPicture, { name }));
const ids = (markup: string) => [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const refs = (markup: string) => [...markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);

test("every picture is one <svg> with a viewBox", () => {
    const all = [
        ...FLAGS.map(flag), ...ICONS.map(icon), ...CARDS.map(card),
        render(React.createElement(FavouriteStar, { on: true })), render(React.createElement(FavouriteStar, { on: false })),
        render(React.createElement(Emblem, {})), render(React.createElement(PromoScene, {})),
        render(React.createElement(PromoScene, { title: "A castle on a hill" })),
    ];
    for (const markup of all) {
        assert.match(markup, /^<svg[^>]* viewBox="0 0 \d+ \d+"/);
        assert.ok(markup.endsWith("</svg>"));
        assert.equal(markup.match(/<svg/g)?.length, 1);
    }
    assert.match(render(React.createElement(Flag, { code: "gb", className: "lp-flag" })), /^<svg class="lp-flag"/);
    assert.match(render(React.createElement(Emblem, { className: "lp-emblem" })), /^<svg class="lp-emblem"/);
});

test("each flag, icon and card picture is its own drawing", () => {
    assert.equal(new Set(FLAGS.map(flag)).size, FLAGS.length);
    assert.equal(new Set(ICONS.map(icon)).size, ICONS.length);
    assert.equal(new Set(CARDS.map(card)).size, CARDS.length);
    for (const code of FLAGS) assert.match(flag(code), /viewBox="0 0 30 15"/, code);
    for (const name of CARDS) assert.match(card(name), /viewBox="0 0 175 130"/, name);
    assert.match(icon("play"), /viewBox="0 0 19 16"/);
    assert.match(icon("external"), /viewBox="0 0 11 11"/);
    assert.match(render(React.createElement(FavouriteStar, { on: true })), /viewBox="0 0 19 19"/);
    assert.match(render(React.createElement(PromoScene, {})), /viewBox="0 0 480 269"/);
    // on and off are the gold and the silver star
    assert.match(render(React.createElement(FavouriteStar, { on: true })), /#f3ca42/);
    assert.match(render(React.createElement(FavouriteStar, { on: false })), /#b6b6b6/);
});

test("the pixel icons are crisp and stay inside their box", () => {
    for (const name of ICONS) {
        const markup = icon(name);
        assert.match(markup, /shape-rendering="crispEdges"/, name);
        const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(markup)!.map(Number);
        const runs = [...markup.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)];
        assert.ok(runs.length > 0, name);
        for (const [, x, y, n] of runs) {
            assert.ok(Number(x) + Number(n) <= w && Number(y) < h, `${name}: pixels at ${x},${y} run past ${w}x${h}`);
        }
    }
});

test("flags, icons and stars use no ids, so a page can show any number of them", () => {
    for (const markup of [...FLAGS.map(flag), ...ICONS.map(icon), render(React.createElement(FavouriteStar, { on: true })), render(React.createElement(FavouriteStar, { on: false }))]) {
        assert.deepEqual(ids(markup), []);
        assert.deepEqual(refs(markup), []);
    }
});

test("no id appears twice when everything shares one page, and every url(#id) is on it", () => {
    const page = [
        ...FLAGS.map(flag), ...ICONS.map(icon), ...CARDS.map(card),
        render(React.createElement(FavouriteStar, { on: true })), render(React.createElement(FavouriteStar, { on: false })),
        render(React.createElement(Emblem, {})),
        render(React.createElement(Emblem, { idPrefix: "kn-emblem-foot-" })),
        render(React.createElement(PromoScene, { title: "Kat-Net" })),
    ].join("\n");
    const all = ids(page);
    const seen = new Set<string>();
    for (const id of all) {
        assert.ok(!seen.has(id), `id "${id}" appears twice`);
        seen.add(id);
    }
    assert.ok(all.length > 20);
    for (const ref of refs(page)) assert.ok(seen.has(ref), `url(#${ref}) has no element with that id`);
    // Each picture keeps to its own prefix.
    for (const id of ids(render(React.createElement(Emblem, {})))) assert.match(id, /^kn-emblem-/);
    for (const id of ids(render(React.createElement(Emblem, { idPrefix: "kn-emblem-foot-" })))) assert.match(id, /^kn-emblem-foot-/);
    for (const id of ids(render(React.createElement(PromoScene, {})))) assert.match(id, /^kn-promo-/);
    for (const name of CARDS) for (const id of ids(card(name))) assert.ok(id.startsWith(`kn-card-${name}-`), id);
});

test("pictures are hidden from screen readers unless the promo is given a title", () => {
    for (const markup of [flag("us"), icon("play"), card("bots"), render(React.createElement(FavouriteStar, { on: true })), render(React.createElement(Emblem, {}))]) {
        assert.match(markup, /^<svg[^>]* aria-hidden="true"/);
    }
    const untitled = render(React.createElement(PromoScene, {}));
    assert.match(untitled, /^<svg[^>]* aria-hidden="true"/);
    assert.doesNotMatch(untitled, /<title>/);
    const titled = render(React.createElement(PromoScene, { title: "Castle & river" }));
    assert.match(titled, /^<svg[^>]* role="img"/);
    assert.match(titled, /<title>Castle &amp; river<\/title>/);
    assert.doesNotMatch(titled, /aria-hidden/);
});

test("the textures are small, self-contained SVG with the sizes the CSS uses", () => {
    const dir = join(__dirname, "..", "landing", "art");
    // file -> the viewBox its CSS slices and sizes are written for (see landing/art/index.tsx)
    const textures: Record<string, string> = {
        "stone-wall.svg": "0 0 320 320",
        "pillar.svg": "0 0 48 288",
        "parchment.svg": "0 0 745 400",
        "roller.svg": "0 0 800 50",
        "stone-tile.svg": "0 0 152 126",
        "frame.svg": "0 0 480 270",
    };
    for (const [file, viewBox] of Object.entries(textures)) {
        const path = join(dir, file);
        assert.ok(existsSync(path), `${file} is missing`);
        assert.ok(statSync(path).size < 30 * 1024, `${file} is ${statSync(path).size} bytes`);
        const text = readFileSync(path, "utf8");
        assert.match(text, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, file);
        assert.ok(text.trimEnd().endsWith("</svg>"), file);
        assert.ok(text.includes(`viewBox="${viewBox}"`), `${file}: viewBox ${viewBox}`);
        const [, , w, h] = viewBox.split(" ");
        assert.ok(text.includes(`width="${w}" height="${h}"`), `${file}: an intrinsic ${w}x${h} size`);
        assert.doesNotMatch(text, /<script|<foreignObject|<image|<text|@import|@font-face|javascript:/i, file);
        for (const [url] of text.matchAll(/https?:\/\/[^\s"'<>)]+/g)) assert.equal(url, "http://www.w3.org/2000/svg", `${file} refers to ${url}`);
        // Only references to its own ids.
        for (const [, ref] of text.matchAll(/(?:href="|url\()#([^")]+)/g)) assert.ok(text.includes(`id="${ref}"`), `${file}: #${ref}`);
        assert.doesNotMatch(text, /href="(?!#)/, `${file} links outside itself`);
    }
    assert.match(readFileSync(join(dir, "roller.svg"), "utf8"), /preserveAspectRatio="none"/);
});
