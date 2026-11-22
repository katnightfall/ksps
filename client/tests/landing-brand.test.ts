// Ours. The Kat-Net RSPS brand (landing/art/brand.tsx) and the files made from it: the mark and
// both logos are named for screen readers and draw their letters as shapes, one of each can share a
// page, every icon the page head and the app manifest point to exists at its stated size, and link
// previews get the 1200x630 share card the head describes.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BRAND_FULL_NAME, BRAND_NAME } from "../config/brand";
import { KatNetLogo, KatNetMark } from "../landing/art/brand";

const PUBLIC = join(__dirname, "..", "public");
const render = (element: React.ReactElement) => renderToStaticMarkup(element);
const mark = (props: Parameters<typeof KatNetMark>[0] = {}) => render(React.createElement(KatNetMark, props));
const logo = (props: Parameters<typeof KatNetLogo>[0] = {}) => render(React.createElement(KatNetLogo, props));
const ids = (markup: string) => [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const refs = (markup: string) => [...markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);

/** Width and height from a PNG's header: the signature, then the IHDR chunk. */
function pngSize(path: string): { width: number; height: number } {
    const head = readFileSync(path).subarray(0, 24);
    assert.ok(head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), `${path} is not a PNG`);
    assert.equal(head.toString("latin1", 12, 16), "IHDR", path);
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

test("the mark and both logos are one svg each, named for screen readers", () => {
    const cases: [string, string][] = [
        [mark(), "0 0 128 128"],
        [logo(), "0 0 520 150"],
        [logo({ variant: "banner" }), "0 0 520 150"],
        [logo({ variant: "compact" }), "0 0 172 24"],
    ];
    for (const [markup, viewBox] of cases) {
        assert.match(markup, new RegExp(`^<svg[^>]* viewBox="${viewBox}"`));
        assert.equal(markup.match(/<svg/g)?.length, 1);
        assert.ok(markup.endsWith("</svg>"));
        assert.match(markup, /^<svg[^>]* role="img"/);
        assert.match(markup, new RegExp(`^<svg[^>]* aria-label="${BRAND_FULL_NAME}"`));
        assert.doesNotMatch(markup, /aria-hidden/);
    }
    assert.equal(BRAND_FULL_NAME, "Kat-Net RSPS");
    assert.ok(BRAND_FULL_NAME.startsWith(BRAND_NAME));
    // A class reaches the svg, a title replaces the name, and an empty title hides the picture.
    assert.match(logo({ className: "lp-logo" }), /^<svg class="lp-logo"/);
    assert.match(mark({ className: "lp-mark" }), /^<svg class="lp-mark"/);
    assert.match(logo({ title: "Kat-Net RSPS & friends" }), /^<svg[^>]* aria-label="Kat-Net RSPS &amp; friends"/);
    for (const markup of [mark({ title: "" }), logo({ title: "" }), logo({ variant: "compact", title: "" })]) {
        assert.match(markup, /^<svg[^>]* aria-hidden="true"/);
        assert.doesNotMatch(markup, /role="img"|aria-label/);
    }
});

test("the letters are shapes: nothing needs a font, a picture file or another site", () => {
    for (const markup of [mark(), logo(), logo({ variant: "compact" })]) {
        assert.doesNotMatch(markup, /<text|<image|<foreignObject|<script|font-family|@font-face|href=/i);
    }
    // the pixel letters of RSPS keep their hard edges
    assert.match(logo(), /shape-rendering="crispEdges"/);
    assert.match(logo({ variant: "compact" }), /shape-rendering="crispEdges"/);
});

test("a banner logo, a compact logo and a mark share a page without an id clash", () => {
    const parts = { mark: mark(), banner: logo(), compact: logo({ variant: "compact" }) };
    const all = ids(Object.values(parts).join("\n"));
    assert.ok(all.length >= 20);
    assert.equal(new Set(all).size, all.length, `repeated: ${all.filter((id, i) => all.indexOf(id) !== i).join(", ")}`);
    for (const id of ids(parts.mark)) assert.match(id, /^kn-brand-mark-/);
    for (const id of ids(parts.banner)) assert.match(id, /^kn-brand-logo-banner-/);
    for (const id of ids(parts.compact)) assert.match(id, /^kn-brand-logo-compact-/);
    // Each picture only points at its own ids, so none depends on another being on the page.
    for (const markup of Object.values(parts)) {
        const own = ids(markup);
        for (const ref of refs(markup)) assert.ok(own.includes(ref), `url(#${ref}) has no element with that id`);
    }
    // A second mark with its own prefix adds no clash either.
    const second = ids(mark({ idPrefix: "kn-brand-mark-foot-" }));
    assert.ok(second.length > 0);
    for (const id of second) assert.ok(!all.includes(id), id);
});

test("every icon the page head and the app manifest name exists at its stated size", () => {
    const html = readFileSync(join(PUBLIC, "index.html"), "utf8");
    const links = [...html.matchAll(/<link\s[^>]*rel="(?:icon|apple-touch-icon)"[^>]*>/g)].map((m) => m[0]);
    assert.ok(links.length >= 3, "icon links");
    for (const link of links) {
        const href = /href="%PUBLIC_URL%\/([^"]+)"/.exec(link)?.[1];
        assert.ok(href, link);
        const file = join(PUBLIC, href);
        assert.ok(existsSync(file), `${href} is missing`);
        if (href.endsWith(".png")) {
            const sizes = /sizes="(\d+)x(\d+)"/.exec(link);
            assert.ok(sizes, `${href} has no sizes`);
            assert.deepEqual(pngSize(file), { width: Number(sizes[1]), height: Number(sizes[2]) }, href);
        } else {
            assert.match(link, /type="image\/svg\+xml"/);
            const svg = readFileSync(file, "utf8");
            assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+"/);
            // The K is a shape (a tab icon cannot count on the visitor's fonts), the mark's own K.
            assert.doesNotMatch(svg, /<text|font-family|<image|href=/);
            const k = /<path d="([^"]+)" fill="#0a0a0f"\/>/.exec(svg)?.[1];
            assert.ok(k && mark().includes(`d="${k}"`), `${href} draws the mark's K`);
        }
    }
    const manifestHref = /<link rel="manifest" href="%PUBLIC_URL%\/([^"]+)"/.exec(html)?.[1];
    assert.ok(manifestHref, "manifest link");
    const manifest = JSON.parse(readFileSync(join(PUBLIC, manifestHref), "utf8"));
    assert.ok(manifest.icons.length >= 2);
    for (const icon of manifest.icons) {
        const file = join(PUBLIC, dirname(manifestHref), icon.src);
        assert.ok(existsSync(file), `${icon.src} is missing`);
        const [width, height] = String(icon.sizes).split("x").map(Number);
        assert.deepEqual(pngSize(file), { width, height }, icon.src);
        assert.equal(icon.type, "image/png");
    }
    // The installed app says the same as the page.
    assert.equal(manifest.name, BRAND_FULL_NAME);
    assert.equal(manifest.theme_color, /<meta name="theme-color" content="([^"]+)"/.exec(html)?.[1]);
    assert.equal(manifest.description, /<meta\s+name="description"\s+content="([^"]+)"/.exec(html)?.[1]);
});

test("link previews show the 1200x630 share card", () => {
    const card = join(PUBLIC, "og-image.png");
    assert.ok(existsSync(card), "og-image.png is missing");
    assert.deepEqual(pngSize(card), { width: 1200, height: 630 });
    assert.ok(statSync(card).size < 600 * 1024, `og-image.png is ${statSync(card).size} bytes`);
    const html = readFileSync(join(PUBLIC, "index.html"), "utf8");
    const meta = (key: string) => new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"`).exec(html)?.[1];
    assert.equal(meta("og:image"), "https://rs.kat-net.us/og-image.png");
    assert.equal(meta("og:image:width"), "1200");
    assert.equal(meta("og:image:height"), "630");
    assert.equal(meta("og:site_name"), BRAND_FULL_NAME);
    assert.equal(meta("og:type"), "website");
    assert.equal(meta("og:url"), "https://rs.kat-net.us/");
    assert.equal(meta("og:description"), meta("description"));
    assert.equal(meta("twitter:card"), "summary_large_image");
    assert.match(html, new RegExp(`<title>${BRAND_FULL_NAME}</title>`));
});
