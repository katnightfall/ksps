/**
 * Ours. The Kat-Net RSPS brand, drawn here: the mark (kat-net.us's rounded-square "K" on a violet to
 * amber face, set as enamel in a gold bezel) and the logo (the mark, "KAT-NET" in gold capitals,
 * "RSPS" in pixel letters on a violet ribbon). Inline SVG with no fonts, images or outside links.
 *
 * Brand palette for the old-school page. Its base stays as it is (links #90c040, box borders #382418,
 * black boxes, white text, stone and parchment); Kat-Net's colours mark what is ours or special:
 *   violet   #8b5cf6  ribbons, the brand gradient, the edge of a selected world row (fills only:
 *                     4.2:1 on the wall). Violet text on black: #b197fc (8.7:1).
 *   chips    #6d28d9 fill, 1px #8b5cf6 border, bold white text (7.1:1): "Best", "This world", "New".
 *   amber    #f5a623  highlights: the recommended world's caption, counts, hover glow (10:1 on black,
 *                     6.7:1 on the world table's #362d1a rows).
 *   gold     #ffd66b  titles on black boxes and stone buttons (8.8:1 on the stone).
 *   gradient linear-gradient(135deg, #8b5cf6, #f5a623): small accents only (a meter, a rule).
 *   focus    2px solid #f5a623 on dark (wall, boxes, table); 2px solid #4c1d95 on parchment (4.3:1).
 *   page     #0a0a0f outside the column (Kat-Net's background; theme-color matches).
 *
 * Use (no width/height attributes: size them in CSS, height follows the viewBox):
 *   <KatNetLogo />                    banner, viewBox 0 0 520 150, for the masthead on the stone wall.
 *                                     Pixel letters are crisp at 520x150 and 1040x300.
 *   <KatNetLogo variant="compact" />  one line, viewBox 0 0 172 24, for a strip about 24-28 px tall.
 *   <KatNetMark />                    square, viewBox 0 0 128 128, reads from 16 px.
 * Each is role="img" with aria-label "Kat-Net RSPS" (or `title`); title="" hides it from screen
 * readers when the name is already written beside it. Ids: "kn-brand-mark-", "kn-brand-logo-banner-"
 * and "kn-brand-logo-compact-", so one of each can share a page; a second copy of the same one needs
 * its own idPrefix. The favicons (public/favicon) and the share card (public/og-image.png) are
 * renders of these.
 */
// React in scope: tsx (the test runner) compiles this folder's JSX the classic way.
import React, { type JSX, type SVGProps } from "react";

import { BRAND_FULL_NAME } from "../../config/brand";

// ------------------------------------------------------------------------------------------------
// Shapes. Letters are Sora ExtraBold (SIL Open Font License 1.1), the parent brand's display face,
// turned into outlines and merged so each letter is one clean shape. Every path starts its
// sub-paths with an absolute M and moves on with relative steps, so shift() can move a copy.

/** The mark's K, cap height 64 in the 128 box (y 32 to 96). */
const MARK_K = "M32 32h16.3v29.9l22.7-29.9h18.8l-20.9 27.5l25.3 36.5h-19.6l-20.8-29.9h-5.5v29.9h-16.3z";

/** "KAT NET" for the banner (cap height 56, baseline 80). The hyphen is drawn as a gem. */
const BANNER_WORD =
    "M136 24h14.3v26.2l19.8-26.2h16.5l-18.3 24.1l22.2 31.9h-17.2l-18.2-26.2h-4.8v26.2h-14.3z" +
    "M192.8 80l18-56h22.9l18.5 56h-14.7l-4.1-13h-22.3l-4 13zM214.6 55.4h15.2l-6.3-19.9h-2.8z" +
    "M252.2 24h45v12.4h-15.4v43.6h-14.2v-43.6h-15.4z" +
    "M344.9 24h23.4l18.6 44.6h1.2v-44.6h13.3v56h-23.5l-18.7-44.6h-1.1v44.6h-13.2z" +
    "M415.8 24h35.5v11.7h-21.6v10h20.4v11.7h-20.4v10.9h22v11.7h-35.9z" +
    "M460.2 24h44.9v12.4h-15.3v43.6h-14.3v-43.6h-15.3z";
/** Where the hyphen sits in BANNER_WORD (a little taller than the font's, as a gem). */
const BANNER_HYPHEN = { x1: 299.8, x2: 333.4, y1: 50.6, y2: 65.8 };

/** "KAT-NET" for the compact strip (cap height 12, baseline 18). */
const COMPACT_WORD =
    "M30 6h3.1v5.6l4.2-5.6h3.5l-3.9 5.2l4.8 6.8h-3.7l-3.9-5.6h-1v5.6h-3.1z" +
    "M42.5 18l3.9-12h4.9l3.9 12h-3.1l-.9-2.8h-4.8l-.8 2.8zM47.2 12.7h3.2l-1.3-4.2h-.6z" +
    "M55.6 6h9.6v2.7h-3.3v9.3h-3.1v-9.3h-3.2zM66.1 12h7.2v2.7h-7.2z" +
    "M76.1 6h5l4 9.6h.2v-9.6h2.9v12h-5.1l-3.9-9.6h-.3v9.6h-2.8z" +
    "M91.6 6h7.6v2.5h-4.6v2.2h4.4v2.5h-4.4v2.3h4.7v2.5h-7.7z" +
    "M101.4 6h9.7v2.7h-3.3v9.3h-3.1v-9.3h-3.3z";

/** A copy of a path moved by (dx, dy): only the absolute M points move. */
function shift(d: string, dx: number, dy: number): string {
    return d.replace(/M(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `M${+(Number(x) + dx).toFixed(2)} ${+(Number(y) + dy).toFixed(2)}`);
}

/** A rounded rectangle as a path (absolute M, relative after it). */
function roundRect(x: number, y: number, w: number, h: number, r: number): string {
    const a = `a${r} ${r} 0 0 1`;
    return `M${x + r} ${y}h${w - 2 * r}${a} ${r} ${r}v${h - 2 * r}${a} ${-r} ${r}h${-(w - 2 * r)}${a} ${-r} ${-r}v${-(h - 2 * r)}${a} ${r} ${-r}z`;
}

/** A box far bigger than any drawing here; with even-odd, "BIG + shape" is everything but the shape. */
const BIG = "M-600-600h1800v1800h-1800z";

/** Pixel letters in the spirit of the old-school bold font, our own drawing: 8 wide, 10 high. */
const PIXEL_GLYPHS: Record<string, readonly string[]> = {
    R: ["#######.", "########", "##....##", "##....##", "########", "#######.", "##..###.", "##...###", "##....##", "##....##"],
    S: [".######.", "########", "##....##", "##......", "#######.", ".#######", "......##", "##....##", "########", ".######."],
    P: ["#######.", "########", "##....##", "##....##", "########", "#######.", "##......", "##......", "##......", "##......"],
    "*": ["..#..", ".###.", "#####", ".###.", "..#.."],
};

/**
 * Pixel text as one path per band of rows (top to bottom) and all of it in one path (for its
 * shadow). Each lit run is "M x y h w v px h -w z"; `bands` lists the last row of each band.
 */
function pixelText(text: string, x: number, y: number, px: number, gap: number, bands: readonly number[]): { bands: string[]; all: string } {
    const out = bands.map(() => "");
    let pen = x;
    for (const ch of text) {
        const rows = PIXEL_GLYPHS[ch];
        for (let r = 0; r < rows.length; r++) {
            let band = 0;
            while (band < out.length - 1 && r > bands[band]) band++;
            const row = rows[r];
            for (let c = 0; c < row.length; ) {
                if (row[c] !== "#") { c++; continue; }
                let end = c;
                while (row[end] === "#") end++;
                out[band] += `M${pen + c * px} ${y + r * px}h${(end - c) * px}v${px}h${-(end - c) * px}z`;
                c = end;
            }
        }
        pen += (rows[0].length + gap) * px;
    }
    return { bands: out, all: out.join("") };
}

function labelProps(title: string | undefined): SVGProps<SVGSVGElement> {
    const label = title ?? BRAND_FULL_NAME;
    return label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: "false" };
}

// ------------------------------------------------------------------------------------------------
// The mark (drawn in a 128 box). The K's stem, top and baseline sit on the 8-unit grid, whole pixels
// at 16 px. public/favicon/favicon.svg is this mark without the fine detail (bezel, face and K).

const MARK_FACE = roundRect(9.5, 9.5, 109, 109, 26.5);
/** Studs on the bezel's corner curves, half way round each. */
const MARK_STUDS = [[14.1, 14.1], [113.9, 14.1], [113.9, 113.9], [14.1, 113.9]] as const;

function MarkArt({ p }: { p: string }): JSX.Element {
    const id = (name: string) => `${p}${name}`;
    const url = (name: string) => `url(#${p}${name})`;
    return (
        <>
            <defs>
                <linearGradient id={id("rim")} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff6cf" />
                    <stop offset=".25" stopColor="#f6d27a" />
                    <stop offset=".55" stopColor="#d9a441" />
                    <stop offset=".8" stopColor="#a86f22" />
                    <stop offset="1" stopColor="#6e4310" />
                </linearGradient>
                <linearGradient id={id("rim-in")} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#6e4310" />
                    <stop offset=".5" stopColor="#b98330" />
                    <stop offset="1" stopColor="#ffe9a8" />
                </linearGradient>
                <linearGradient id={id("enamel")} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#8b5cf6" />
                    <stop offset="1" stopColor="#f5a623" />
                </linearGradient>
                <linearGradient id={id("sheen")} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff" stopOpacity=".34" />
                    <stop offset="1" stopColor="#fff" stopOpacity=".05" />
                </linearGradient>
                <radialGradient id={id("stud")} cx=".35" cy=".3" r=".75">
                    <stop offset="0" stopColor="#fff6d0" />
                    <stop offset=".45" stopColor="#d9a441" />
                    <stop offset="1" stopColor="#6e4310" />
                </radialGradient>
                <radialGradient id={id("depth")} cx=".46" cy=".42" r=".72">
                    <stop offset=".6" stopColor="#1a0b2e" stopOpacity="0" />
                    <stop offset="1" stopColor="#1a0b2e" stopOpacity=".24" />
                </radialGradient>
                <clipPath id={id("face")}>
                    <path d={MARK_FACE} />
                </clipPath>
                <clipPath id={id("k")}>
                    <path d={MARK_K} />
                </clipPath>
            </defs>
            {/* bezel: dark edge, gold slope, inner slope, seat */}
            <rect width="128" height="128" rx="36" fill="#1a1005" />
            <rect x="1.5" y="1.5" width="125" height="125" rx="34.5" fill={url("rim")} />
            <rect x="6" y="6" width="116" height="116" rx="30" fill={url("rim-in")} />
            <rect x="8.5" y="8.5" width="111" height="111" rx="27.5" fill="#2a1806" />
            {/* enamel face, a little sunk under the bezel, with a glassy sheen */}
            <path d={MARK_FACE} fill={url("enamel")} />
            <g clipPath={url("face")}>
                <path d={MARK_FACE} fill={url("depth")} />
                <path d={BIG + shift(MARK_FACE, 2.5, 3)} fillRule="evenodd" fill="#1c0f33" opacity=".5" />
                <path d="M0 0H128V17Q64 24 0 48Z" fill={url("sheen")} />
            </g>
            {/* the K, carved in: a faint lip under it, the floor, the shaded upper walls, the lit lower walls */}
            <path d={shift(MARK_K, 0.8, 1)} fill="#fff" opacity=".22" />
            <path d={MARK_K} fill="#1d1529" />
            <g clipPath={url("k")}>
                <path d={BIG + shift(MARK_K, 3.4, 3.8)} fillRule="evenodd" fill="#050308" opacity=".92" />
                <path d={BIG + shift(MARK_K, -1.6, -1.8)} fillRule="evenodd" fill={url("enamel")} opacity=".62" />
            </g>
            {/* a stud in each corner of the bezel, and a glint on the top left one */}
            {MARK_STUDS.map(([x, y]) => (
                <g key={`${x},${y}`}>
                    <circle cx={x} cy={y} r="2.7" fill="#3a2206" />
                    <circle cx={x} cy={y} r="2.1" fill={url("stud")} />
                </g>
            ))}
            <path d="M14.1 8.7l1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4 4-1.4z" fill="#fffbe6" />
        </>
    );
}

/** Kat-Net's mark, square: use it where the logo would be too wide (16 px and up). */
export function KatNetMark({ className, title, idPrefix = "kn-brand-mark-" }: { className?: string; title?: string; idPrefix?: string }): JSX.Element {
    return (
        <svg className={className} viewBox="0 0 128 128" {...labelProps(title)}>
            <MarkArt p={idPrefix} />
        </svg>
    );
}

// ------------------------------------------------------------------------------------------------
// The logo.

const RIBBON = (() => {
    const x0 = 236, x1 = 406, y0 = 89, y1 = 123, drop = 7, fold = 9, tail = 30, notch = 9;
    const mid = (y0 + y1) / 2 + drop;
    const tailL = `M${x0 + fold} ${y0 + drop}H${x0 - tail}L${x0 - tail + notch} ${mid}L${x0 - tail} ${y1 + drop}H${x0 + fold}Z`;
    const tailR = `M${x1 - fold} ${y0 + drop}H${x1 + tail}L${x1 + tail - notch} ${mid}L${x1 + tail} ${y1 + drop}H${x1 - fold}Z`;
    const foldL = `M${x0} ${y1}L${x0 + fold} ${y1 + drop}V${y1}Z`;
    const foldR = `M${x1} ${y1}L${x1 - fold} ${y1 + drop}V${y1}Z`;
    const band = `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
    return { x0, x1, y0, y1, tails: tailL + tailR, folds: foldL + foldR, band };
})();

const RSPS = pixelText("RSPS", 283, 96, 2, 2, [1, 4, 7, 9]);
const DIAMONDS = pixelText("*", 267, 101, 2, 0, [4]).all + pixelText("*", 365, 101, 2, 0, [4]).all;

/** A long six-sided gem in a box (absolute commands: move it with a transform, not shift()). */
function hexagon(x1: number, x2: number, y1: number, y2: number, upperOnly = false): string {
    const h = (y2 - y1) / 2, cy = (y1 + y2) / 2;
    const f = (n: number) => +n.toFixed(2);
    return upperOnly
        ? `M${f(x1)} ${f(cy)}L${f(x1 + h)} ${f(y1)}H${f(x2 - h)}L${f(x2)} ${f(cy)}Z`
        : `M${f(x1)} ${f(cy)}L${f(x1 + h)} ${f(y1)}H${f(x2 - h)}L${f(x2)} ${f(cy)}L${f(x2 - h)} ${f(y2)}H${f(x1 + h)}Z`;
}
const GEM = hexagon(BANNER_HYPHEN.x1, BANNER_HYPHEN.x2, BANNER_HYPHEN.y1, BANNER_HYPHEN.y2);
const GEM_CROWN = hexagon(BANNER_HYPHEN.x1, BANNER_HYPHEN.x2, BANNER_HYPHEN.y1, BANNER_HYPHEN.y2, true);
const GEM_TABLE = hexagon(BANNER_HYPHEN.x1 + 4.5, BANNER_HYPHEN.x2 - 4.5, BANNER_HYPHEN.y1 + 3.2, BANNER_HYPHEN.y2 - 3.2);

function BannerArt({ p }: { p: string }): JSX.Element {
    const id = (name: string) => `${p}${name}`;
    const url = (name: string) => `url(#${p}${name})`;
    const ribbon = RIBBON.tails + RIBBON.folds + RIBBON.band;
    return (
        <>
            <defs>
                <linearGradient id={id("gold")} x1="0" y1="24" x2="0" y2="80" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#fff7d1" />
                    <stop offset=".2" stopColor="#ffe08a" />
                    <stop offset=".47" stopColor="#f9b938" />
                    <stop offset=".53" stopColor="#e48a18" />
                    <stop offset=".62" stopColor="#f5a623" />
                    <stop offset="1" stopColor="#ffd473" />
                </linearGradient>
                <linearGradient id={id("edge")} x1="0" y1="24" x2="0" y2="80" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#b77a22" />
                    <stop offset="1" stopColor="#6a3a08" />
                </linearGradient>
                <linearGradient id={id("gem")} x1="304" y1="54" x2="329" y2="62" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#9d74f8" />
                    <stop offset="1" stopColor="#f8b13a" />
                </linearGradient>
                <linearGradient id={id("gem-deep")} x1="300" y1="51" x2="333" y2="66" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#5b21b6" />
                    <stop offset="1" stopColor="#b45309" />
                </linearGradient>
                <linearGradient id={id("band")} x1="0" y1={RIBBON.y0} x2="0" y2={RIBBON.y1} gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#a283fa" />
                    <stop offset=".35" stopColor="#8b5cf6" />
                    <stop offset=".75" stopColor="#7444e8" />
                    <stop offset="1" stopColor="#5b2fc4" />
                </linearGradient>
                <linearGradient id={id("tail")} x1="0" y1={RIBBON.y0 + 7} x2="0" y2={RIBBON.y1 + 7} gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#6d43dc" />
                    <stop offset="1" stopColor="#4a23a8" />
                </linearGradient>
                <clipPath id={id("letters")}>
                    <path d={BANNER_WORD} />
                </clipPath>
            </defs>
            {/* the mark, with its shadow on the wall */}
            <rect x="6.5" y="21" width="115.2" height="115.2" rx="32.4" fill="#000" opacity=".5" />
            <g transform="translate(4 18) scale(.9)">
                <MarkArt p={`${p}mark-`} />
            </g>
            {/* KAT-NET: shadow, dark outline, bronze edge, gold face, lit top edges, shaded lower edges */}
            <g transform="translate(2.5 3.5)" opacity=".6">
                <path d={BANNER_WORD + GEM} fill="#000" stroke="#000" strokeWidth="6" strokeLinejoin="round" />
            </g>
            <path d={BANNER_WORD + GEM} fill="#1a0d03" stroke="#1a0d03" strokeWidth="6" strokeLinejoin="round" />
            <path d={BANNER_WORD} fill={url("gold")} stroke={url("edge")} strokeWidth="2" strokeLinejoin="round" paintOrder="stroke" />
            <g clipPath={url("letters")}>
                <path d={BIG + shift(BANNER_WORD, 0, 2.2)} fillRule="evenodd" fill="#fffbe8" opacity=".85" />
                <path d={BIG + shift(BANNER_WORD, 0, -2)} fillRule="evenodd" fill="#9a5208" opacity=".55" />
            </g>
            {/* the hyphen: a cut gem in the brand colours (deep crown, bright table) */}
            <path d={GEM} fill={url("gem-deep")} stroke={url("edge")} strokeWidth="2" strokeLinejoin="round" paintOrder="stroke" />
            <path d={GEM_CROWN} fill="#fff" opacity=".22" />
            <path d={GEM_TABLE} fill={url("gem")} />
            <path d={`M${BANNER_HYPHEN.x1 + 12.2} ${BANNER_HYPHEN.y1 + 3.9}H${BANNER_HYPHEN.x2 - 12.2}`} stroke="#fff" strokeWidth="1" opacity=".6" />
            {/* a glint on the N */}
            <path d="M347 21l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z" fill="#fffbe6" />
            {/* RSPS on a violet ribbon */}
            <path d={ribbon} transform="translate(2 3)" fill="#000" opacity=".55" />
            <path d={RIBBON.tails} fill={url("tail")} stroke="#160a2c" strokeWidth="1.6" strokeLinejoin="round" />
            <path d={RIBBON.folds} fill="#2e1270" stroke="#160a2c" strokeWidth="1.6" strokeLinejoin="round" />
            <path d={RIBBON.band} fill={url("band")} stroke="#160a2c" strokeWidth="1.6" strokeLinejoin="round" />
            <path d={`M${RIBBON.x0 + 3} ${RIBBON.y0 + 3.5}H${RIBBON.x1 - 3}M${RIBBON.x0 + 3} ${RIBBON.y1 - 3.5}H${RIBBON.x1 - 3}`} stroke="#f2c35a" strokeWidth="1.2" strokeDasharray="3 2" opacity=".9" />
            <g shapeRendering="crispEdges">
                <path d={shift(RSPS.all + DIAMONDS, 2, 2)} fill="#1d0a40" />
                <path d={DIAMONDS} fill="#f5a623" />
                <path d={RSPS.bands[0]} fill="#fff1b0" />
                <path d={RSPS.bands[1]} fill="#ffd75e" />
                <path d={RSPS.bands[2]} fill="#f7b631" />
                <path d={RSPS.bands[3]} fill="#e8901c" />
            </g>
        </>
    );
}

const COMPACT_RSPS = pixelText("RSPS", 122, 7, 1, 2, [1, 4, 7, 9]);

function CompactArt({ p }: { p: string }): JSX.Element {
    const id = (name: string) => `${p}${name}`;
    const url = (name: string) => `url(#${p}${name})`;
    return (
        <>
            <defs>
                <linearGradient id={id("gold")} x1="0" y1="6" x2="0" y2="18" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#fff1b8" />
                    <stop offset=".5" stopColor="#ffc845" />
                    <stop offset="1" stopColor="#f5a623" />
                </linearGradient>
            </defs>
            <g transform="translate(1 1) scale(.171875)">
                <MarkArt p={`${p}mark-`} />
            </g>
            <path d={shift(COMPACT_WORD, 1, 1)} fill="#000" />
            <path d={COMPACT_WORD} fill={url("gold")} />
            <path d="M117 4H168L164 12L168 20H117Z" fill="#7c4dee" stroke="#160a2c" strokeWidth="1" />
            <g shapeRendering="crispEdges">
                <path d={shift(COMPACT_RSPS.all, 1, 1)} fill="#1d0a40" />
                <path d={COMPACT_RSPS.bands[0] + COMPACT_RSPS.bands[1]} fill="#fff1b0" />
                <path d={COMPACT_RSPS.bands[2] + COMPACT_RSPS.bands[3]} fill="#ffc845" />
            </g>
        </>
    );
}

/**
 * The Kat-Net RSPS logo. "banner" (520x150) is the masthead on the stone wall; "compact"
 * (172x24) is one line for a strip about 24 px tall.
 */
export function KatNetLogo({ className, variant = "banner", title, idPrefix }: { className?: string; variant?: "banner" | "compact"; title?: string; idPrefix?: string }): JSX.Element {
    const p = idPrefix ?? `kn-brand-logo-${variant}-`;
    return variant === "compact" ? (
        <svg className={className} viewBox="0 0 172 24" {...labelProps(title)}>
            <CompactArt p={p} />
        </svg>
    ) : (
        <svg className={className} viewBox="0 0 520 150" {...labelProps(title)}>
            <BannerArt p={p} />
        </svg>
    );
}
