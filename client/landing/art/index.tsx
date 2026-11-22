/**
 * Ours. The landing page's own art, all drawn here: nothing from the game cache and nothing from
 * the official site. The look follows the old-school home page (dark flagstone wall between vine
 * pillars, a parchment scroll, riveted stone buttons, a wooden picture frame); every shape, colour
 * choice and texture below is our own drawing. Brand: Kat-Net, the gold "K" coin.
 *
 * Components (inline SVG, pure functions):
 *   Flag, Icon, FavouriteStar  may appear many times on a page, so they use no ids (flat fills).
 *   Emblem                     ids "kn-emblem-…"; give a second copy on the same page its own
 *                              idPrefix, e.g. <Emblem idPrefix="kn-emblem-foot-" />.
 *   PromoScene                 ids "kn-promo-…"     (once per page)
 *   CardPicture                ids "kn-card-<name>-…" (each name once per page)
 *
 * Textures in this folder, for CSS url() (paths below are from client/landing/*.css; CRA bundles
 * them as hashed files). Self-contained SVG: no scripts, fonts or outside references.
 *
 *   stone-wall.svg  320x320, seamless both ways. The 915px page column:
 *       .lp-column { background: #1b170e url(./art/stone-wall.svg) 0 0 / 320px 320px repeat; }
 *
 *   pillar.svg      48x288: six 48px drums, each with a vine of its own; seamless top to bottom,
 *                   transparent around it. Down both edges of the column, the right one mirrored
 *                   and started three drums on (144px), so the two never match side by side:
 *       .lp-column { position: relative; }
 *       .lp-column::before, .lp-column::after { content: ""; position: absolute; top: 0; bottom: 0;
 *           width: 48px; pointer-events: none; background: url(./art/pillar.svg) 0 0 / 48px 288px repeat-y; }
 *       .lp-column::before { left: 0; }
 *       .lp-column::after { right: 0; background-position: 0 144px; transform: scaleX(-1); }
 *
 *   parchment.svg   745x400: the whole width of the paper, torn sides and the lighter middle
 *                   included; seamless top to bottom. It scales to any paper width:
 *       .lp-paper { width: 745px; max-width: 100%; background: url(./art/parchment.svg) center top / 100% auto repeat-y; }
 *
 *   roller.svg      800x50 with preserveAspectRatio="none": the rolled top and bottom of the
 *                   scroll, made to stretch sideways. 27px wider than the paper on each side (so
 *                   800px over 745px of paper) and overlapping it by 11px; its lower 10px is a soft
 *                   shadow. With .lp-scroll as the paper-wide box that holds .lp-paper:
 *       .lp-scroll { width: 745px; max-width: calc(100% - 54px); margin: 0 auto; }
 *       .lp-scroll::before, .lp-scroll::after { content: ""; display: block; position: relative; z-index: 1;
 *           height: 50px; margin: 0 -27px; background: url(./art/roller.svg) 0 0 / 100% 100% no-repeat; }
 *       .lp-scroll::before { margin-bottom: -11px; }
 *       .lp-scroll::after { margin-top: -11px; }
 *
 *   stone-tile.svg  152x126 stone button in a riveted steel frame, for a 9-slice of 14px. The
 *                   rivets and stones repeat across (never stretched) and the sides scale a
 *                   little in height, so 152x125, 202x117 and wider buttons all look drawn:
 *       .lp-stone { box-sizing: border-box; border: 14px solid transparent;
 *           border-image: url(./art/stone-tile.svg) 14 fill / 14px repeat round; }
 *       Size the button by its border box (e.g. width: 152px; height: 125px). A gold look for a
 *       special button: filter: saturate(190%) brightness(1.3) (it tints the label too, so give the
 *       label its own colour or a weaker filter back).
 *
 *   frame.svg       480x270 wooden picture frame with steel corner brackets, transparent middle,
 *                   for a 9-slice of 20px. Lay it over the picture:
 *       .lp-promo { position: relative; width: 480px; aspect-ratio: 480 / 269; }
 *       .lp-promo::after { content: ""; position: absolute; inset: 0; pointer-events: none;
 *           border: 20px solid transparent; border-image: url(./art/frame.svg) 20 / 20px stretch; }
 *
 * Palette notes: wall #1b170e (stones #221d13 / #1f1a10, mortar #0b0904–#110f08), pillars
 * #3a2d1a with vines #313922, paper #b89f6e (middle #d6c08a), rollers #a69061, button stone
 * #3c3428 in a #5d5d5d–#767677 steel frame, frame wood #504733–#655a45 with #757166 steel.
 */
// React in scope: tsx (the test runner) compiles this folder's JSX the classic way.
import React, { type JSX, type SVGProps } from "react";

// ------------------------------------------------------------------------------------------------
// Flags (viewBox 0 0 30 15). No ids: a page lists one per world.

export type FlagCode = "us" | "gb" | "ca" | "au" | "nl" | "se" | "fi" | "de" | "unknown";

type Pt = readonly [number, number];
const pts = (list: readonly Pt[], s = 1, dx = 0, dy = 0): string =>
    list.map(([x, y]) => `${+(x * s + dx).toFixed(3)},${+(y * s + dy).toFixed(3)}`).join(" ");

/** A union flag 60x30 units, drawn at scale s from (dx, dy): saltires counterchanged as polygons. */
function unionJack(s: number, dx = 0, dy = 0): JSX.Element {
    const white: Pt[][] = [
        [[6.708, 0], [60, 26.646], [60, 30], [53.292, 30], [0, 3.354], [0, 0]],
        [[53.292, 0], [0, 26.646], [0, 30], [6.708, 30], [60, 3.354], [60, 0]],
    ];
    const red: Pt[][] = [
        [[0, 0], [30, 15], [25.528, 15], [0, 2.236]],
        [[60, 30], [30, 15], [34.472, 15], [60, 27.764]],
        [[30, 15], [60, 0], [55.528, 0], [30, 12.764]],
        [[30, 15], [0, 30], [4.472, 30], [30, 17.236]],
    ];
    const r = (x: number, y: number, w: number, h: number) => ({ x: x * s + dx, y: y * s + dy, width: w * s, height: h * s });
    return (
        <g>
            <rect {...r(0, 0, 60, 30)} fill="#012169" />
            {white.map((p, i) => <polygon key={`w${i}`} points={pts(p, s, dx, dy)} fill="#fff" />)}
            {red.map((p, i) => <polygon key={`r${i}`} points={pts(p, s, dx, dy)} fill="#c8102e" />)}
            <rect {...r(25, 0, 10, 30)} fill="#fff" />
            <rect {...r(0, 10, 60, 10)} fill="#fff" />
            <rect {...r(27, 0, 6, 30)} fill="#c8102e" />
            <rect {...r(0, 12, 60, 6)} fill="#c8102e" />
        </g>
    );
}

/** A star with n points as a polygon. */
function starPoints(cx: number, cy: number, outer: number, inner: number, n: number, turn = -90): string {
    const list: Pt[] = [];
    for (let k = 0; k < n * 2; k++) {
        const a = ((turn + (k * 180) / n) * Math.PI) / 180;
        const r = k % 2 ? inner : outer;
        list.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts(list);
}

const US_STRIPE = 15 / 13;
const US_RED = Array.from({ length: 7 }, (_, i) => `M0 ${+(i * 2 * US_STRIPE).toFixed(3)}h30v${+US_STRIPE.toFixed(3)}h-30z`).join("");
const US_STARS: Pt[] = [];
for (let row = 0; row < 5; row++) {
    const xs = row % 2 ? [3.1, 6, 8.9] : [1.65, 4.55, 7.45, 10.35];
    for (const x of xs) US_STARS.push([x, 1.05 + row * 1.5]);
}
const MAPLE: Pt[] = [
    [0, -10], [1.8, -6.6], [4, -7.6], [3.2, -2.8], [6.6, -6], [7.4, -4.2], [10, -4.8], [8.8, -1], [10, -0.2],
    [5, 3.6], [5.8, 5.6], [0.8, 5], [1, 10], [-1, 10], [-0.8, 5], [-5.8, 5.6], [-5, 3.6], [-10, -0.2],
    [-8.8, -1], [-10, -4.8], [-7.4, -4.2], [-6.6, -6], [-3.2, -2.8], [-4, -7.6], [-1.8, -6.6],
];

function flagBody(code: FlagCode): JSX.Element {
    switch (code) {
        case "us":
            return (
                <>
                    <rect width="30" height="15" fill="#fff" />
                    <path d={US_RED} fill="#b22234" />
                    <rect width="12" height={+(US_STRIPE * 7).toFixed(3)} fill="#3c3b6e" />
                    {US_STARS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r=".5" fill="#fff" />)}
                </>
            );
        case "gb":
            return unionJack(0.5);
        case "ca":
            return (
                <>
                    <rect width="30" height="15" fill="#fff" />
                    <rect width="7.5" height="15" fill="#d52b1e" />
                    <rect x="22.5" width="7.5" height="15" fill="#d52b1e" />
                    <polygon points={pts(MAPLE, 0.46, 15, 7.4)} fill="#d52b1e" />
                </>
            );
        case "au":
            return (
                <>
                    <rect width="30" height="15" fill="#012169" />
                    {unionJack(0.25)}
                    <polygon points={starPoints(7.5, 11.25, 2.1, 0.95, 7)} fill="#fff" />
                    <polygon points={starPoints(22.5, 12.4, 1.05, 0.48, 7)} fill="#fff" />
                    <polygon points={starPoints(18.9, 6.6, 1.05, 0.48, 7)} fill="#fff" />
                    <polygon points={starPoints(22.5, 2.6, 1.05, 0.48, 7)} fill="#fff" />
                    <polygon points={starPoints(25.8, 5.6, 0.9, 0.42, 7)} fill="#fff" />
                    <polygon points={starPoints(24.2, 8.2, 0.6, 0.27, 5)} fill="#fff" />
                </>
            );
        case "nl":
            return (
                <>
                    <rect width="30" height="5" fill="#ae1c28" />
                    <rect y="5" width="30" height="5" fill="#fff" />
                    <rect y="10" width="30" height="5" fill="#21468b" />
                </>
            );
        case "se":
            return (
                <>
                    <rect width="30" height="15" fill="#006aa7" />
                    <rect x="9" width="3" height="15" fill="#fecc02" />
                    <rect y="6" width="30" height="3" fill="#fecc02" />
                </>
            );
        case "fi":
            return (
                <>
                    <rect width="30" height="15" fill="#fff" />
                    <rect x="8" width="4" height="15" fill="#002f6c" />
                    <rect y="5.5" width="30" height="4" fill="#002f6c" />
                </>
            );
        case "de":
            return (
                <>
                    <rect width="30" height="5" fill="#000" />
                    <rect y="5" width="30" height="5" fill="#dd0000" />
                    <rect y="10" width="30" height="5" fill="#ffce00" />
                </>
            );
        default:
            // Somewhere we have no flag for: a small globe.
            return (
                <>
                    <circle cx="15" cy="7.5" r="6.6" fill="#1c4f7c" />
                    <circle cx="15" cy="7.5" r="5.9" fill="#3b8ac9" />
                    <path d="M11.2 3.6c1.6-.9 3.4-.5 3.6.7.2 1.1-1.3 1.3-1.1 2.5.2 1 1.9.8 2.1 2 .2 1.3-1.2 2.3-2.4 2.3-.9-1-.6-2.3-1.6-3.1-.9-.7-2.3-.2-2.6-1.4-.2-1.2 1-2.4 2-3z" fill="#4fa83a" />
                    <path d="M17.6 3.4c1.2.1 2.6 1 3.1 2.2-.6.4-1.5-.1-2 .5-.5.7.4 1.6-.2 2.2-.7.7-1.8-.3-1.9-1.3-.1-1 .8-1.4.6-2.3-.1-.6-.4-.9.4-1.3z" fill="#4fa83a" />
                    <path d="M18.4 10.4c.8-.6 2-.7 2.3.1.2.8-.9 1.6-1.9 1.9-.7.2-1.1-.4-.9-.9.1-.4.2-.8.5-1.1z" fill="#4fa83a" />
                    <path d="M11 4.6c.8-1.2 2.2-1.9 3.4-2" fill="none" stroke="#bfe2fb" strokeWidth=".8" strokeLinecap="round" opacity=".8" />
                </>
            );
    }
}

export function Flag({ code, className }: { code: FlagCode; className?: string }): JSX.Element {
    return (
        <svg className={className} viewBox="0 0 30 15" aria-hidden="true" focusable="false">
            {flagBody(code)}
            {code !== "unknown" && (
                <>
                    {/* a little light on the top half and shade on the bottom, as on a waving flag */}
                    <path d="M0 0h30v5.5C21 3.8 9 7.2 0 5.5z" fill="#fff" opacity=".1" />
                    <path d="M0 11.5c9 1.4 21-1.4 30 0V15H0z" fill="#000" opacity=".1" />
                    <rect x=".25" y=".25" width="29.5" height="14.5" fill="none" stroke="#000" strokeOpacity=".4" strokeWidth=".5" />
                </>
            )}
        </svg>
    );
}

// ------------------------------------------------------------------------------------------------
// Link icons: 19x16 pixel art (external: 11x11), one path per colour, crisp edges. No ids.

export type IconName = "play" | "worlds" | "hiscores" | "bots" | "guide" | "external";

interface PixelArt {
    readonly size: readonly [number, number];
    readonly palette: Readonly<Record<string, string>>;
    readonly rows: readonly string[];
}

const ICON_ART: Readonly<Record<IconName, PixelArt>> = {
    // a chunky green arrow pointing on
    play: {
        size: [19, 16],
        palette: { K: "#12340a", H: "#b4ea7c", G: "#63be30", S: "#3d8c1e" },
        rows: [
            "...................",
            "..........K........",
            "..........KK.......",
            "..........KHK......",
            "..........KHGK.....",
            "..KKKKKKKKKHGGK....",
            "..KHHHHHHHHHGGGK...",
            "..KGGGGGGGGGGGGGK..",
            "..KGGGGGGGGGGGGGK..",
            "..KSSSSSSSSGGGSK...",
            "..KKKKKKKKKGGSK....",
            "..........KGSK.....",
            "..........KSK......",
            "..........KK.......",
            "..........K........",
            "...................",
        ],
    },
    // a little globe, sea and land, lit from the top left
    worlds: {
        size: [19, 16],
        palette: { K: "#0f2238", b: "#2f72b8", l: "#8cc8f0", d: "#1d4a80", g: "#4ea12c", G: "#9ad65a", h: "#2a7a1c" },
        rows: [
            "...................",
            "......KKKKKK.......",
            "....KKbbGggbKK.....",
            "...KlbbgGggbbbK....",
            "...KlbbbgggbbgK....",
            "..KllbbbbgbbbGgK...",
            "..KlbbbbbbbbgGgK...",
            "..KbGgbbbbbbgghK...",
            "..KgGggbbbbbbghK...",
            "..KbgggbbbbbbbdK...",
            "..KbbghbbbGbbddK...",
            "...KbbhbbghbddK....",
            "...KbbbbbbbbddK....",
            "....KKbbbbddKK.....",
            "......KKKKKK.......",
            "...................",
        ],
    },
    // a gold cup
    hiscores: {
        size: [19, 16],
        palette: { K: "#3b2306", w: "#ffe98a", Y: "#fff6c8", y: "#e9b52a", d: "#a8770f" },
        rows: [
            "...................",
            "....KKKKKKKKKKK....",
            ".KKKKwwwwwwwwwKKKK.",
            ".K..KYyyyyyyydK..K.",
            ".K..KYyyyyyyydK..K.",
            ".KKKKYyyyyyyydKKKK.",
            ".....KYyyyyydK.....",
            "......KYyyydK......",
            ".......KyydK.......",
            "........KyK........",
            "........KyK........",
            "......KKKyKKK......",
            ".....KwyyyyydK.....",
            ".....KdddddddK.....",
            ".....KKKKKKKKK.....",
            "...................",
        ],
    },
    // a little stone-and-iron golem's head with glowing eyes
    bots: {
        size: [19, 16],
        palette: {
            K: "#1a1d22", w: "#c9ced6", g: "#8d949e", d: "#5a616b", m: "#b0b6bf",
            e: "#3fd6ff", E: "#d8fbff", M: "#22262c", t: "#8d949e", r: "#ff7a2e",
        },
        rows: [
            "........KKK........",
            "........KrK........",
            "........KKK........",
            ".........K.........",
            "....KKKKKKKKKKK....",
            "....KwwwwwwwwwK....",
            "....KwgggggggdK....",
            "..KKKwEegggEedKKK..",
            "..KmKweegggeedKmK..",
            "..KKKwgggggggdKKK..",
            "....KwgggggggdK....",
            "....KwgMMMMMgdK....",
            "....KwgMtMtMgdK....",
            "....KdddddddddK....",
            "....KKKKKKKKKKK....",
            "...................",
        ],
    },
    // an open scroll with lines of writing
    guide: {
        size: [19, 16],
        palette: { K: "#3a2610", h: "#f0dcac", s: "#c9a466", p: "#e8d3a0", l: "#8a6a3a", r: "#b8322a" },
        rows: [
            "...................",
            "...................",
            ".KKK...........KKK.",
            ".KhKKKKKKKKKKKKKhK.",
            ".KhKpppppppppppKhK.",
            ".KhKpplllllllppKhK.",
            ".KhKpppppppppppKhK.",
            ".KhKpplllllppppKhK.",
            ".KsKpppppppppppKsK.",
            ".KsKppllllllpppKsK.",
            ".KsKpppppppprrpKsK.",
            ".KsKppllllpprrpKsK.",
            ".KsKKKKKKKKKKKKKsK.",
            ".KKK...........KKK.",
            "...................",
            "...................",
        ],
    },
    // opens in a new window
    external: {
        size: [11, 11],
        palette: { G: "#90c040" },
        rows: [
            "......GGGGG",
            ".........GG",
            "GGGGG...G.G",
            "G......G..G",
            "G.....G...G",
            "G....G.....",
            "G...G...G..",
            "G.......G..",
            "G.......G..",
            "G.......G..",
            "GGGGGGGGG..",
        ],
    },
};

/** One path per colour: each run of same-coloured pixels in a row becomes a 1px-high rectangle. */
function pixelPaths(art: PixelArt): readonly { fill: string; d: string }[] {
    const byColour = new Map<string, string>();
    art.rows.forEach((row, y) => {
        for (let x = 0; x < row.length;) {
            const c = row[x];
            let end = x + 1;
            while (end < row.length && row[end] === c) end++;
            const fill = art.palette[c];
            if (fill) byColour.set(fill, `${byColour.get(fill) ?? ""}M${x} ${y}h${end - x}v1h-${end - x}z`);
            x = end;
        }
    });
    return [...byColour].map(([fill, d]) => ({ fill, d }));
}

const ICON_PATHS = Object.fromEntries(
    (Object.keys(ICON_ART) as IconName[]).map((name) => [name, pixelPaths(ICON_ART[name])]),
) as Record<IconName, readonly { fill: string; d: string }[]>;

export function Icon({ name, className }: { name: IconName; className?: string }): JSX.Element {
    const [w, h] = ICON_ART[name].size;
    return (
        <svg className={className} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" shapeRendering="crispEdges">
            {ICON_PATHS[name].map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
        </svg>
    );
}

// ------------------------------------------------------------------------------------------------
// Favourite star (viewBox 0 0 19 19): bevelled, gold when on, silver when off. No ids.

interface Facet { d: string; light: number }

const STAR = (() => {
    const cx = 9.5, cy = 10.1, outer = 8.7, inner = 4.15;
    const at = (deg: number, r: number): Pt => [cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r];
    const tips = [0, 1, 2, 3, 4].map((k) => at(-90 + k * 72, outer));
    const notches = [0, 1, 2, 3, 4].map((k) => at(-54 + k * 72, inner));
    const f = (p: Pt) => `${+p[0].toFixed(2)} ${+p[1].toFixed(2)}`;
    const light: Pt = [-0.55, -0.83];
    const facets: Facet[] = [];
    for (let k = 0; k < 5; k++) {
        for (const notch of [notches[(k + 4) % 5], notches[k]]) {
            const tip = tips[k];
            // the facet leans towards the outside of its outer edge
            const ex = notch[0] - tip[0], ey = notch[1] - tip[1];
            let nx = -ey, ny = ex;
            const mx = (tip[0] + notch[0]) / 2 - cx, my = (tip[1] + notch[1]) / 2 - cy;
            if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
            const len = Math.hypot(nx, ny);
            facets.push({ d: `M${f([cx, cy])}L${f(tip)}L${f(notch)}Z`, light: (nx * light[0] + ny * light[1]) / len });
        }
    }
    const outline = `M${tips.map((t, k) => `${f(t)}L${f(notches[k])}`).join("L")}Z`;
    return { facets, outline };
})();

const STAR_COLOURS = {
    on: { light: "#f8d04b", mid: "#f3ca42", dark: "#e5b828", glint: "#fceec1" },
    off: { light: "#cdcdcd", mid: "#b6b6b6", dark: "#878787", glint: "#f2f2f2" },
};

export function FavouriteStar({ on, className }: { on: boolean; className?: string }): JSX.Element {
    const c = on ? STAR_COLOURS.on : STAR_COLOURS.off;
    return (
        <svg className={className} viewBox="0 0 19 19" aria-hidden="true" focusable="false">
            {STAR.facets.map((facet, i) => (
                <path key={i} d={facet.d} fill={facet.light > 0.3 ? c.light : facet.light > -0.3 ? c.mid : c.dark} />
            ))}
            <path d="M7.2 6.4l.8 2.1 2.1.4-2.1.4-.8 2.1-.8-2.1-2.1-.4 2.1-.4z" fill={c.glint} />
            <path d={STAR.outline} fill="none" stroke="#382418" strokeWidth="1" strokeLinejoin="round" />
        </svg>
    );
}

// ------------------------------------------------------------------------------------------------
// Emblem: our gold "K" coin (favicon.svg's design) with more relief, for 64–128px and up.

/** The K: stem, serifs, arm and leg as clockwise shapes that the nonzero rule joins into one. */
const K_PATH =
    "M40 36H54V92H40ZM32.5 33.5H61.5V38.5H32.5ZM36.6 38.5L40.6 38.5L40.6 41.9Q40 38.5 36.6 38.5ZM57.4 38.5Q54 38.5 53.4 41.9L53.4 38.5Z" +
    "M32.5 89.5H62V94.5H32.5ZM36.6 89.5Q40 89.5 40.6 86.1L40.6 89.5ZM57.4 89.5L53.4 89.5L53.4 86.1Q54 89.5 57.4 89.5Z" +
    "M54 60.5L85.5 36L94.5 36L54 72.5ZM76 33.5H98V38.5H76ZM78.8 38.5H82.3L79.5 40.6Q80.4 38.9 78.8 38.5Z" +
    "M58 62L70 53L97 92L80 92ZM72 89.5H100V94.5H72ZM99 89.5H95L91.6 84.5Q93.6 89 99 89.5Z";

const BEADS = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return [+(64 + Math.cos(a) * 59.2).toFixed(2), +(64 + Math.sin(a) * 59.2).toFixed(2)] as const;
});

export function Emblem({ className, idPrefix = "kn-emblem-" }: { className?: string; idPrefix?: string }): JSX.Element {
    const id = (name: string) => `${idPrefix}${name}`;
    const url = (name: string) => `url(#${idPrefix}${name})`;
    return (
        <svg className={className} viewBox="0 0 128 128" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id={id("bronze")} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#e0b964" />
                    <stop offset=".35" stopColor="#b88a3a" />
                    <stop offset=".65" stopColor="#966e28" />
                    <stop offset="1" stopColor="#4a3210" />
                </linearGradient>
                <linearGradient id={id("bronze-in")} x1="1" y1="1" x2="0" y2="0">
                    <stop offset="0" stopColor="#d8b062" />
                    <stop offset=".5" stopColor="#8a6424" />
                    <stop offset="1" stopColor="#4a3210" />
                </linearGradient>
                <linearGradient id={id("gold")} x1="0" y1="0" x2=".7" y2="1">
                    <stop offset="0" stopColor="#fff3c2" />
                    <stop offset=".3" stopColor="#f2d27a" />
                    <stop offset=".6" stopColor="#e6be5a" />
                    <stop offset="1" stopColor="#9a7224" />
                </linearGradient>
                <radialGradient id={id("disc")} cx=".42" cy=".38" r=".7">
                    <stop offset="0" stopColor="#3d3326" />
                    <stop offset=".7" stopColor="#2b241b" />
                    <stop offset="1" stopColor="#1a150f" />
                </radialGradient>
                <linearGradient id={id("k")} x1="0" y1="0" x2=".25" y2="1">
                    <stop offset="0" stopColor="#fff1b8" />
                    <stop offset=".35" stopColor="#f0cd6c" />
                    <stop offset=".7" stopColor="#e6be5a" />
                    <stop offset="1" stopColor="#b98b33" />
                </linearGradient>
                <radialGradient id={id("shine")} cx=".3" cy=".22" r=".5">
                    <stop offset="0" stopColor="#fff" stopOpacity=".35" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </radialGradient>
            </defs>
            {/* rim: bronze, bevelled, with a ring of beads */}
            <circle cx="64" cy="65.5" r="63" fill="#000" opacity=".3" />
            <circle cx="64" cy="64" r="63" fill="#22170a" />
            <circle cx="64" cy="64" r="62" fill={url("bronze")} />
            <circle cx="64" cy="64" r="56.6" fill={url("bronze-in")} />
            {BEADS.map(([x, y]) => (
                <g key={`${x},${y}`}>
                    <circle cx={x + 0.35} cy={y + 0.45} r="1.45" fill="#3a2709" opacity=".7" />
                    <circle cx={x} cy={y} r="1.35" fill="#d9b25e" />
                    <circle cx={x - 0.4} cy={y - 0.45} r=".5" fill="#fff0c0" />
                </g>
            ))}
            {/* gold ring */}
            <circle cx="64" cy="64" r="55.2" fill="#3b2a0e" />
            <circle cx="64" cy="64" r="54.4" fill={url("gold")} />
            <circle cx="64" cy="64" r="50.6" fill="#3b2a0e" />
            {/* dark face, a touch hollow: shadow under the ring at the top */}
            <circle cx="64" cy="64" r="49.8" fill={url("disc")} />
            <path d="M18.6 58A46 46 0 0 1 109.4 58A46.6 46.6 0 0 0 18.6 58Z" fill="#000" opacity=".35" />
            <path d="M24 92A49 49 0 0 0 104 92" fill="none" stroke="#5b4a30" strokeWidth="1" opacity=".5" />
            {/* the K: drop shadow, dark lower edge, light upper edge, face */}
            <g transform="translate(-2 0)">
                <path d={K_PATH} fill="#0b0805" opacity=".75" transform="translate(2.4 3)" />
                <path d={K_PATH} fill="#6e4d14" transform="translate(1 1.2)" />
                <path d={K_PATH} fill="#fff4cc" transform="translate(-.8 -.8)" />
                <path d={K_PATH} fill={url("k")} />
            </g>
            {/* shine across the coin and a glint on the rim */}
            <circle cx="64" cy="64" r="62" fill={url("shine")} />
            <path d="M30 17.5l1.2 3.6 3.6 1.2-3.6 1.2-1.2 3.6-1.2-3.6-3.6-1.2 3.6-1.2z" fill="#fffbe6" />
        </svg>
    );
}

// ------------------------------------------------------------------------------------------------
// Promo picture (viewBox 0 0 480 269): our own landscape. A caption bar can sit over the
// bottom 70px, so nothing busy happens there.

function Pine({ x, y, h, dark, lit }: { x: number; y: number; h: number; dark: string; lit: string }): JSX.Element {
    const w = h * 0.42;
    const tiers = [0, 0.3, 0.55].map((t, i) => {
        const top = y - h + t * h * 0.95;
        const bottom = y - h * 0.08 - (2 - i) * h * 0.22;
        const half = w * (0.55 + i * 0.22);
        return { top, bottom, half };
    });
    return (
        <g>
            <rect x={x - h * 0.035} y={y - h * 0.12} width={h * 0.07} height={h * 0.13} fill="#3b2a1a" />
            {tiers.map(({ top, bottom, half }, i) => (
                <g key={i}>
                    <path d={`M${x} ${top}L${x + half} ${bottom}Q${x} ${bottom + h * 0.05} ${x - half} ${bottom}Z`} fill={dark} />
                    <path d={`M${x} ${top}L${x - half} ${bottom}Q${x - half * 0.5} ${bottom + h * 0.03} ${x} ${bottom + h * 0.02}Z`} fill={lit} />
                </g>
            ))}
        </g>
    );
}

function Oak({ x, y, s, dark, lit }: { x: number; y: number; s: number; dark: string; lit: string }): JSX.Element {
    return (
        <g>
            <path d={`M${x - s * 0.12} ${y}L${x - s * 0.08} ${y - s * 0.7}L${x + s * 0.08} ${y - s * 0.7}L${x + s * 0.12} ${y}Z`} fill="#4a3420" />
            <circle cx={x} cy={y - s * 1.05} r={s * 0.62} fill={dark} />
            <circle cx={x + s * 0.42} cy={y - s * 0.8} r={s * 0.45} fill={dark} />
            <circle cx={x - s * 0.45} cy={y - s * 0.82} r={s * 0.42} fill={dark} />
            <circle cx={x - s * 0.2} cy={y - s * 1.22} r={s * 0.42} fill={lit} />
            <circle cx={x - s * 0.5} cy={y - s * 0.92} r={s * 0.28} fill={lit} />
        </g>
    );
}

const PROMO_PINES = [
    { x: 282, y: 166, h: 22 }, { x: 292, y: 160, h: 26 }, { x: 303, y: 156, h: 20 }, { x: 272, y: 176, h: 18 },
    { x: 452, y: 150, h: 24 }, { x: 464, y: 146, h: 28 }, { x: 474, y: 152, h: 22 },
];
const PROMO_OAKS = [
    { x: 44, y: 150, s: 9 }, { x: 140, y: 132, s: 8 }, { x: 160, y: 142, s: 10 }, { x: 60, y: 160, s: 7 },
    { x: 312, y: 136, s: 7 }, { x: 196, y: 162, s: 8 },
];

export function PromoScene({ className, title }: { className?: string; title?: string }): JSX.Element {
    const label: SVGProps<SVGSVGElement> = title ? { role: "img", "aria-label": title } : { "aria-hidden": true, focusable: "false" };
    const u = (name: string) => `url(#kn-promo-${name})`;
    return (
        <svg className={className} viewBox="0 0 480 269" preserveAspectRatio="xMidYMid slice" {...label}>
            {title && <title>{title}</title>}
            <defs>
                <linearGradient id="kn-promo-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#1f3866" />
                    <stop offset=".24" stopColor="#3c619a" />
                    <stop offset=".42" stopColor="#8ea8c8" />
                    <stop offset=".53" stopColor="#e8c58c" />
                    <stop offset=".62" stopColor="#f6d99c" />
                </linearGradient>
                <radialGradient id="kn-promo-sun" cx="128" cy="122" r="170" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#fff7dc" stopOpacity=".95" />
                    <stop offset=".12" stopColor="#ffe9b2" stopOpacity=".75" />
                    <stop offset=".4" stopColor="#f7c983" stopOpacity=".28" />
                    <stop offset="1" stopColor="#f7c983" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="kn-promo-far" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#8794bb" />
                    <stop offset="1" stopColor="#c9c3c9" />
                </linearGradient>
                <linearGradient id="kn-promo-near" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#61739b" />
                    <stop offset="1" stopColor="#a7a9b6" />
                </linearGradient>
                <linearGradient id="kn-promo-haze" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f6dfb0" stopOpacity="0" />
                    <stop offset=".6" stopColor="#f6dfb0" stopOpacity=".55" />
                    <stop offset="1" stopColor="#f6dfb0" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="kn-promo-dist" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#8fb085" />
                    <stop offset="1" stopColor="#6c9465" />
                </linearGradient>
                <linearGradient id="kn-promo-left" x1="0" y1="0" x2=".4" y2="1">
                    <stop offset="0" stopColor="#86b04e" />
                    <stop offset=".6" stopColor="#5e8c38" />
                    <stop offset="1" stopColor="#45722c" />
                </linearGradient>
                <linearGradient id="kn-promo-right" x1="0" y1="0" x2=".6" y2="1">
                    <stop offset="0" stopColor="#7aa545" />
                    <stop offset=".5" stopColor="#4f8030" />
                    <stop offset="1" stopColor="#355f24" />
                </linearGradient>
                <linearGradient id="kn-promo-ground" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#4c7a2f" />
                    <stop offset=".5" stopColor="#365d23" />
                    <stop offset="1" stopColor="#223d17" />
                </linearGradient>
                <linearGradient id="kn-promo-water" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f2deae" />
                    <stop offset=".25" stopColor="#bcd3d3" />
                    <stop offset=".6" stopColor="#77a7c2" />
                    <stop offset="1" stopColor="#3f7799" />
                </linearGradient>
                <linearGradient id="kn-promo-wall" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#efe2c2" />
                    <stop offset=".55" stopColor="#d2c3a1" />
                    <stop offset="1" stopColor="#9f9178" />
                </linearGradient>
                <linearGradient id="kn-promo-tower" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#f3e7c9" />
                    <stop offset=".45" stopColor="#d6c7a5" />
                    <stop offset="1" stopColor="#8e816a" />
                </linearGradient>
                <linearGradient id="kn-promo-shade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset=".55" stopColor="#000" stopOpacity="0" />
                    <stop offset="1" stopColor="#000" stopOpacity=".38" />
                </linearGradient>
                <linearGradient id="kn-promo-foot" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#000" stopOpacity="0" />
                    <stop offset="1" stopColor="#000" stopOpacity=".3" />
                </linearGradient>
            </defs>

            {/* sky, sun and clouds */}
            <rect width="480" height="269" fill={u("sky")} />
            <rect width="480" height="269" fill={u("sun")} />
            <circle cx="128" cy="122" r="13" fill="#fff8e2" />
            <g opacity=".9">
                <path d="M30 60c0-7 9-10 16-7 3-9 17-12 25-5 6-10 24-9 28 2 9-4 21 1 20 10 7 0 10 4 8 6H31c-1-2-1-4-1-6z" fill="#d9b59c" />
                <path d="M33 58c0-6 8-9 14-6 3-8 16-11 23-4 6-9 22-8 26 2 8-3 19 1 18 8-9 1-27 2-40 1-13 1-30 1-41-1z" fill="#f9e5c2" />
                <path d="M268 40c1-6 9-8 14-5 4-8 18-9 23-1 8-5 21-2 22 7 6-1 11 3 9 6h-67c-2-2-2-5-1-7z" fill="#d6b5a3" />
                <path d="M271 39c1-5 8-7 12-4 4-7 16-8 21-1 7-4 19-1 20 6-12 1-36 1-53-1z" fill="#f6e2c4" />
                <path d="M388 82c1-4 7-6 11-3 4-6 14-6 17 0 6-2 13 1 13 5 4 0 6 2 5 4h-45c-1-2-1-4-1-6z" fill="#e2bf9e" opacity=".85" />
                <path d="M182 94c1-3 6-4 9-2 3-4 10-4 13 0 5-1 9 1 9 4h-31z" fill="#f3d8b0" opacity=".7" />
            </g>
            <path d="M226 62l3 2.4 3-2.4M238 56l2.6 2 2.6-2M246 66l2.2 1.7 2.2-1.7" fill="none" stroke="#2e3450" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />

            {/* far mountains with snow, then a nearer, darker range, then haze */}
            <path d="M0 150V112l22-8 18-8 18 8 20-16 18 10 16-6 18 12 20-8 22-16 18-10 16 12 16-6 18 12 22-16 20-12 18 14 18-6 18 14 20-6 22 16 22-8 20 12 24-8 18 10 18-4v56z" fill={u("far")} />
            <path d="M282 60l-20 12 8 2 6-5 4 6 6-8 6 5 8-4zM190 70l-18 10 7 1 5-4 5 5 5-6 6 4zM262 72l-10 6 5 1 4-3 3 3z" fill="#eef1f7" />
            <path d="M282 60l18 14-8 4-4-6-6 8zM190 70l16 12-6 2-4-5-5 6z" fill="#c3cbe0" />
            <path d="M0 150v-26l30-8 24 6 26-14 24 10 24-6 22 10 26-16 20 8 28-10 26 12 26-8 24 10 30-8 26 10 34-8 30 8 30-6 30 6v26z" fill={u("near")} />
            <rect y="96" width="480" height="70" fill={u("haze")} />
            <path d="M0 160c40-18 80-12 120-14s70 4 100 0 70-6 110-6 80-8 150-2v84H0z" fill={u("dist")} />

            {/* left hill with a windmill and oaks */}
            <path d="M0 214V150c30-18 70-32 104-32 36 0 64 20 92 38 14 9 24 20 28 32 1 4 1 8 0 12v14z" fill={u("left")} />
            <g>
                <path d="M90.5 119l3-24h5.5l3 24z" fill="#e9dcbf" />
                <path d="M96 95h3l3 24h-4.5z" fill="#b9a786" />
                <path d="M92 96.5l4.4-8 4.6 8z" fill="#6a4632" />
                <path d="M95 112.5h2.6v6.5H95z" fill="#4a3424" />
                <g transform="rotate(18 96.4 93.6)" stroke="#5c4530" strokeWidth=".6">
                    <path d="M95.6 93.6V73.4h1.6v20.2zM96.4 94.4h20.2v-1.6H96.4zM95.6 93.6v20.2h1.6V93.6zM96.4 92.8H76.2v1.6h20.2z" fill="#6b5440" />
                    <path d="M97.2 76h4v15h-4zM99 94.4h15v4H99zM95.6 96.6v15h-4v-15zM79 92.8H94v-4H79z" fill="#f2e8d2" />
                </g>
                <circle cx="96.4" cy="93.6" r="1.3" fill="#3b2a1a" />
            </g>
            {PROMO_OAKS.slice(0, 4).map((o) => <Oak key={`${o.x},${o.y}`} {...o} dark="#3f6b27" lit="#6f9d3a" />)}

            {/* the castle hill */}
            <path d="M240 214c8-20 24-42 44-58 14-12 26-22 40-28 36-12 98-12 132-2 10 3 18 6 24 9v79z" fill={u("right")} />
            <path d="M262 193c8-6 18-12 30-19 16-9 30-17 40-26 8-7 14-14 18-21" fill="none" stroke="#d8c38f" strokeWidth="2.4" strokeLinecap="round" opacity=".9" />

            {/* castle: towers, keep, wall and gate, lit from the left */}
            <g>
                <rect x="440" y="90" width="12" height="36" fill={u("tower")} />
                <path d="M437 92l9-20 9 20z" fill="#4d3526" />
                <rect x="334" y="99" width="114" height="28" fill={u("wall")} />
                <path d="M334 99v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h4v-5h5v5h3z" fill="#d8caa9" />
                <rect x="366" y="62" width="38" height="65" fill={u("tower")} />
                <path d="M364 62v-6h5v6h4.5v-6h5v6h4.5v-6h5v6h4.5v-6h5v6h4.5v-6h5v6z" fill="#e3d6b7" />
                <rect x="320" y="80" width="20" height="47" fill={u("tower")} />
                <path d="M316 82l14-28 14 28z" fill="#4d3526" />
                <path d="M316 82l14-28v28z" fill="#6c4b35" />
                <rect x="416" y="76" width="20" height="51" fill={u("tower")} />
                <path d="M412 78l14-28 14 28z" fill="#4d3526" />
                <path d="M412 78l14-28v28z" fill="#6c4b35" />
                {/* windows and the gate */}
                <path d="M376 76a2.5 2.5 0 015 0v6h-5zM389 76a2.5 2.5 0 015 0v6h-5zM382.5 94a2.5 2.5 0 015 0v7h-5zM328 92a2 2 0 014 0v5h-4zM424 88a2 2 0 014 0v5h-4zM328 106a2 2 0 014 0v5h-4zM424 104a2 2 0 014 0v5h-4z" fill="#3a3027" />
                <path d="M345 127v-12a7 7 0 0114 0v12z" fill="#2b231c" />
                <path d="M347 116h10M347 120h10M347 124h10M349 111v16M352 109v18M355 111v16" stroke="#6b5a45" strokeWidth=".7" />
                <rect x="320" y="80" width="134" height="47" fill={u("shade")} />
            </g>
            {/* banners: gold and dark, flying in the wind */}
            <g strokeLinejoin="round">
                <path d="M330 54V40M385 56V30M426 50V38" stroke="#3a2a14" strokeWidth="1.2" />
                <path d="M330.5 40.5c5-1.5 9 1.5 15 0l-3.5 3.6 3.5 3.4c-6 1.5-10-1.5-15 0z" fill="#e6be5a" />
                <path d="M330.5 44.4c5-1.4 9.5 1.4 13.6.2" fill="none" stroke="#2b241b" strokeWidth="1.4" />
                <path d="M385.5 30.5c7-2 13 2 21 0l-5 5.2 5 5c-8 2-14-2-21 0z" fill="#2b241b" />
                <path d="M385.5 31.6c7-2 13 2 19.4.2l-4.4 4.6 4.4 4.4c-7 1.8-13-1.8-19.4-.1z" fill="none" stroke="#e6be5a" strokeWidth="1" />
                <path d="M391 33.4h1.6v5.4H391zM392.6 36l2.6-2.6h1.9l-2.7 2.6 2.9 2.8h-1.9z" fill="#e6be5a" />
                <path d="M426.5 38.5c4.5-1.3 8 1.3 13 0l-3 3 3 3c-5 1.3-8.5-1.3-13 0z" fill="#e6be5a" />
                <circle cx="330" cy="39.2" r="1.3" fill="#e6be5a" />
                <circle cx="385" cy="29.2" r="1.5" fill="#e6be5a" />
                <circle cx="426" cy="37.2" r="1.3" fill="#e6be5a" />
            </g>
            {PROMO_PINES.map((p) => <Pine key={`${p.x},${p.y}`} {...p} dark="#24482a" lit="#3f6e36" />)}
            {PROMO_OAKS.slice(4).map((o) => <Oak key={`${o.x},${o.y}`} {...o} dark="#3a6626" lit="#6a9a38" />)}

            {/* the meadow in front, the river and its bridge */}
            <path d="M0 269V212c50-10 110-10 170-4 30 3 60 8 90 6 60-4 140-14 220-10v65z" fill={u("ground")} />
            <path d="M224 192c-2 6-8 12-18 20-14 12-40 34-74 57h200c-26-20-50-38-62-52-8-9-14-17-16-25z" fill={u("water")} />
            <path d="M226 208h14M214 220h22M196 234h30M170 252h40M246 244h34M262 260h40" stroke="#fff8e0" strokeWidth="1.2" strokeLinecap="round" opacity=".5" />
            {/* a stone bridge of three arches, its shadow on the water */}
            <g>
                <path d="M212 203h50l-3 5h-44z" fill="#22323a" opacity=".4" />
                <path d="M204 192q33-10 66 0v12h-66z" fill="#b9a98a" />
                <path d="M204 192q33-10 66 0v3q-33-10-66 0z" fill="#e6d9b9" />
                <path d="M207 204v-3a5 5 0 0110 0v3zM227 204v-6a10 10 0 0120 0v6zM257 204v-3a5 5 0 0110 0v3z" fill="#26323a" />
                <path d="M204 204h66" stroke="#7f7158" strokeWidth="1" />
                <path d="M222 191v12M252 191v12" stroke="#9a8b6e" strokeWidth=".6" />
            </g>
            <Pine x={14} y={238} h={84} dark="#1c3a20" lit="#2e5a2c" />
            <Pine x={36} y={248} h={62} dark="#1c3a20" lit="#2e5a2c" />
            <Pine x={466} y={236} h={80} dark="#1c3a20" lit="#2e5a2c" />
            <Pine x={446} y={250} h={56} dark="#1c3a20" lit="#2e5a2c" />
            {/* calmer and a little darker at the bottom, where a caption goes */}
            <rect y="189" width="480" height="80" fill={u("foot")} />
        </svg>
    );
}

// ------------------------------------------------------------------------------------------------
// Card pictures (viewBox 0 0 175 130): ink and wash, to sit on the parchment.

export type CardArt = "worlds" | "experience" | "browser" | "bots" | "hiscores";

const INK = "#3b2a14";
const ink = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { stroke: INK, strokeWidth: 1, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A four-point sparkle centred on (x, y). */
function sparkle(x: number, y: number, r: number): string {
    const k = r * 0.28;
    return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
}

function Ground({ x, w }: { x: number; w: number }): JSX.Element {
    return <ellipse cx={x} cy="118" rx={w} ry="6.5" fill="#5a4425" opacity=".22" />;
}

function WorldsPicture(): JSX.Element {
    const tower = (x: number, y: number) => (
        <g>
            <path d={`M${x - 4} ${y}v-9h1.6v1.8h1.6v-1.8h1.6v1.8h1.6v-1.8h1.6v9z`} fill="#efe3c3" {...thin} />
            <path d={`M${x} ${y - 9}v-6l5 1.6-5 1.6`} fill="#c0392b" {...thin} />
            <path d={`M${x - 1.2} ${y}v-3a1.2 1.2 0 012.4 0v3z`} fill={INK} />
        </g>
    );
    return (
        <>
            <defs>
                <radialGradient id="kn-card-worlds-sea" cx=".38" cy=".32" r=".75">
                    <stop offset="0" stopColor="#bfdcea" />
                    <stop offset=".55" stopColor="#7eabc6" />
                    <stop offset="1" stopColor="#4d7d9c" />
                </radialGradient>
            </defs>
            <Ground x={87} w={44} />
            {/* stand */}
            <path d="M62 116c0-6 11-9 25-9s25 3 25 9z" fill="#8a5a2a" {...ink} />
            <path d="M83 107v-9h8v9z" fill="#a8742f" {...ink} />
            <path d="M87 106A47 47 0 0 1 87 12" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M87 106A47 47 0 0 1 87 12" fill="none" stroke="#c99a3c" strokeWidth="3.4" strokeLinecap="round" />
            {/* the globe */}
            <circle cx="87" cy="59" r="41" fill="url(#kn-card-worlds-sea)" {...ink} />
            <path d="M62 34c6-4 14-5 18-1 3 3-2 7 2 10 4 2 9-1 11 3 2 5-4 8-8 9-5 1-6 6-11 6-5-1-6-6-10-8-4-2-8-3-8-8 0-5 2-8 6-11z" fill="#8fae5a" {...thin} />
            <path d="M98 30c6-1 13 2 17 7 3 4 1 9-3 10-3 1-5-2-8 0-3 2 0 6-3 8-4 2-8-2-8-7 0-4 4-5 3-9 0-4-2-8 2-9z" fill="#8fae5a" {...thin} />
            <path d="M94 74c5-3 12-3 16 1 4 4 2 10-3 13-5 3-11 3-14-1-3-4-3-10 1-13z" fill="#8fae5a" {...thin} />
            <path d="M58 82c3-2 7-1 8 2s-2 5-5 5-5-4-3-7z" fill="#8fae5a" {...thin} />
            <g fill="none" stroke={INK} strokeWidth=".8" opacity=".45">
                <ellipse cx="87" cy="59" rx="18" ry="41" />
                <ellipse cx="87" cy="59" rx="33" ry="41" />
                <path d="M46 59h82M50 40h74M50 78h74" />
            </g>
            {/* two towers and the road between them */}
            <path d="M70 46C82 34 100 42 104 66" fill="none" stroke="#a8321c" strokeWidth="2" strokeDasharray="3.2 2.6" strokeLinecap="round" />
            {tower(68, 50)}
            {tower(106, 74)}
            <path d="M56 28a37 37 0 0 1 20-11" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".5" />
        </>
    );
}

function ExperiencePicture(): JSX.Element {
    return (
        <>
            <defs>
                <radialGradient id="kn-card-experience-glow" cx=".5" cy=".5" r=".5">
                    <stop offset="0" stopColor="#fff6c4" stopOpacity=".95" />
                    <stop offset=".45" stopColor="#ffd86a" stopOpacity=".45" />
                    <stop offset="1" stopColor="#ffd86a" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="kn-card-experience-gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffe9a0" />
                    <stop offset=".45" stopColor="#e3b23e" />
                    <stop offset="1" stopColor="#9b6a12" />
                </linearGradient>
            </defs>
            <circle cx="96" cy="58" r="56" fill="url(#kn-card-experience-glow)" />
            <Ground x={86} w={40} />
            {/* rising light */}
            <path d="M96 52V16M88 24l8-9 8 9" fill="none" stroke="#5b8f2a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".75" />
            {/* the lamp */}
            <path d="M58 86c-9 0-14-6-12-12 2-5 8-6 12-3" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <path d="M58 86c-9 0-14-6-12-12 2-5 8-6 12-3" fill="none" stroke="#e3b23e" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M74 104h28l-4-8H78z" fill="url(#kn-card-experience-gold)" {...ink} />
            <path d="M56 80c0-10 14-15 32-15s30 4 38-2c5-4 9-10 17-13 4-1 6 1 4 3-6 4-9 12-14 19-6 9-18 14-35 14-24 0-42-1-42-6z" fill="url(#kn-card-experience-gold)" {...ink} />
            <path d="M72 66c2-6 8-9 16-9s14 3 16 9c-9 2-23 2-32 0z" fill="url(#kn-card-experience-gold)" {...ink} />
            <circle cx="88" cy="54.5" r="3.4" fill="#ffe9a0" {...ink} />
            <path d="M64 76c8 2 30 3 44-1" fill="none" stroke="#fff4c8" strokeWidth="2" strokeLinecap="round" opacity=".8" />
            {/* the flame at the spout */}
            <path d="M147 49c-5-3-6-9-1-15 1 4 4 5 5 9 1 3-1 5-4 6z" fill="#f5a623" {...thin} />
            <path d="M147.5 46c-2-1.5-2.4-4-.6-6.5.8 1.8 2 2.6 2.2 4.2.1 1.2-.5 2-1.6 2.3z" fill="#fff2a8" />
            {/* sparkles */}
            <g fill="#f6c933" {...thin}>
                <path d={sparkle(60, 40, 7)} />
                <path d={sparkle(124, 30, 6)} />
                <path d={sparkle(136, 76, 4.5)} />
                <path d={sparkle(44, 62, 4)} />
                <path d={sparkle(112, 14, 3.5)} />
            </g>
        </>
    );
}

function BrowserPicture(): JSX.Element {
    return (
        <>
            <defs>
                <linearGradient id="kn-card-browser-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#9cc2dc" />
                    <stop offset="1" stopColor="#f0ddb0" />
                </linearGradient>
            </defs>
            <Ground x={88} w={58} />
            <rect x="24" y="16" width="128" height="94" rx="6" fill="#4a3826" {...ink} />
            <rect x="30" y="36" width="116" height="68" fill="url(#kn-card-browser-sky)" />
            {/* the picture inside: hills and a little castle */}
            <path d="M30 86c20-10 40-12 58-6s34 0 58-8v32H30z" fill="#7fa356" />
            <path d="M30 96c26-8 56-6 80 0 14 3 26 0 36-2v10H30z" fill="#5d8a3d" />
            <g {...thin}>
                <path d="M74 80V64h4v3h3v-3h4v3h3v-3h4v16z" fill="#e6d8b6" />
                <path d="M66 80V58h-2l5-8 5 8h-2v22zM96 80V60h-2l5-8 5 8h-2v20z" fill="#e6d8b6" />
                <path d="M82 80v-6a2.5 2.5 0 015 0v6z" fill={INK} />
                <path d="M99 52v-8l7 2.4-7 2.4" fill="#e6be5a" />
            </g>
            <path d="M118 46c2-3 7-3 9 0 3-1 6 1 6 3h-17c0-1 1-3 2-3z" fill="#fff8e8" opacity=".9" />
            <rect x="30" y="36" width="116" height="68" fill="none" {...ink} />
            {/* the window's bar: three lights and the address */}
            <circle cx="36" cy="26" r="2.6" fill="#c0503a" {...thin} />
            <circle cx="44" cy="26" r="2.6" fill="#d9a43a" {...thin} />
            <circle cx="52" cy="26" r="2.6" fill="#7fa356" {...thin} />
            <rect x="60" y="21.5" width="84" height="9" rx="4.5" fill="#efe3c4" {...thin} />
            <path d="M66 26h30" stroke="#8a6a3a" strokeWidth="1.4" strokeLinecap="round" />
            {/* a pointer on the castle */}
            <path d="M112 84l0 19 4.6-4.4 3.4 7.4 3.2-1.5-3.4-7.2 6.4-.4z" fill="#fff" {...thin} />
        </>
    );
}

function BotsPicture(): JSX.Element {
    return (
        <>
            <defs>
                <linearGradient id="kn-card-bots-stone" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#b7bdc2" />
                    <stop offset=".6" stopColor="#8c949b" />
                    <stop offset="1" stopColor="#636c74" />
                </linearGradient>
                <radialGradient id="kn-card-bots-eye" cx=".5" cy=".5" r=".5">
                    <stop offset="0" stopColor="#e8fdff" />
                    <stop offset=".5" stopColor="#5fe0f0" />
                    <stop offset="1" stopColor="#5fe0f0" stopOpacity="0" />
                </radialGradient>
            </defs>
            <Ground x={92} w={52} />
            {/* a rock with ore in it */}
            <path d="M112 116c-4-10 0-24 10-28 8-3 14 2 20 0 8-2 14 8 12 18-1 5-2 8-4 10z" fill="#8b7d6b" {...ink} />
            <path d="M124 98l4-2 2 4-4 2zM138 104l4-1 1 4-4 1zM130 110l3-1 1 3-3 1z" fill="#d9822b" {...thin} />
            <path d="M118 96c3-3 7-4 10-3" fill="none" stroke="#c9bba6" strokeWidth="1.6" strokeLinecap="round" />
            {/* legs and body */}
            <path d="M62 116v-16h13v16zM82 116v-16h13v16z" fill="url(#kn-card-bots-stone)" {...ink} />
            <path d="M54 62c0-8 6-12 14-12h22c8 0 13 4 13 12v30c0 7-5 10-12 10H66c-8 0-12-3-12-10z" fill="url(#kn-card-bots-stone)" {...ink} />
            <path d="M64 72l6 4 2 7M88 66l-4 6 3 6" fill="none" {...thin} />
            <path d="M60 60c4-4 14-5 22-4" fill="none" stroke="#e4e8eb" strokeWidth="2" strokeLinecap="round" opacity=".8" />
            {/* head */}
            <path d="M62 38c0-9 6-13 16-13s16 4 16 13v9c0 4-3 6-7 6H69c-4 0-7-2-7-6z" fill="url(#kn-card-bots-stone)" {...ink} />
            <path d="M66 26c3-5 9-6 12-3 2-3 7-3 9 0" fill="none" stroke="#6f9a38" strokeWidth="3" strokeLinecap="round" />
            <circle cx="71" cy="39" r="5.5" fill="url(#kn-card-bots-eye)" />
            <circle cx="85" cy="39" r="5.5" fill="url(#kn-card-bots-eye)" />
            <circle cx="71" cy="39" r="2.1" fill="#e8fdff" {...thin} />
            <circle cx="85" cy="39" r="2.1" fill="#e8fdff" {...thin} />
            <path d="M72 47h12" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
            {/* arms: one down, one with the pickaxe over its shoulder */}
            <path d="M54 64c-6 2-9 8-9 16l1 10c0 3 6 3 7 0l1-10" fill="url(#kn-card-bots-stone)" {...ink} />
            <path d="M120 22L96 70" stroke={INK} strokeWidth="5.6" strokeLinecap="round" />
            <path d="M120 22L96 70" stroke="#a8742f" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M104 12c10 0 22 6 28 16-8-4-16-6-24-6-6 0-10-2-10-5 0-3 3-5 6-5z" fill="#9aa4ad" {...ink} />
            <path d="M103 58c4-1 7 2 7 6s-3 7-7 7-6-3-6-6 2-6 6-7z" fill="url(#kn-card-bots-stone)" {...ink} />
            <path d="M102 62c4 0 6 2 6 4" fill="none" {...thin} />
        </>
    );
}

function HiscoresPicture(): JSX.Element {
    return (
        <>
            <defs>
                <radialGradient id="kn-card-hiscores-glow" cx=".5" cy=".5" r=".5">
                    <stop offset="0" stopColor="#fff3bf" stopOpacity=".9" />
                    <stop offset="1" stopColor="#fff3bf" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="kn-card-hiscores-gold" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#b8861e" />
                    <stop offset=".3" stopColor="#ffe9a0" />
                    <stop offset=".55" stopColor="#e9b93e" />
                    <stop offset="1" stopColor="#9b6a12" />
                </linearGradient>
                <linearGradient id="kn-card-hiscores-stone" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#bfb39b" />
                    <stop offset="1" stopColor="#8c806a" />
                </linearGradient>
            </defs>
            <circle cx="87" cy="48" r="50" fill="url(#kn-card-hiscores-glow)" />
            <Ground x={87} w={46} />
            {/* plinth */}
            <path d="M56 117V96h62v21z" fill="url(#kn-card-hiscores-stone)" {...ink} />
            <path d="M50 97v-7h74v7z" fill="#d6cbb3" {...ink} />
            <path d="M74 112v-11h26v11z" fill="#e3c06a" {...thin} />
            <path d="M85 104.5l3.4-2.2h1.4v8.4" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* cup */}
            <path d="M70 90l4-8h26l4 8z" fill="url(#kn-card-hiscores-gold)" {...ink} />
            <path d="M82 82c0-6 2-10 5-12 3 2 5 6 5 12z" fill="url(#kn-card-hiscores-gold)" {...ink} />
            <path d="M64 32c-12 0-16 8-14 14 2 7 10 10 17 10" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M64 32c-12 0-16 8-14 14 2 7 10 10 17 10" fill="none" stroke="#e9b93e" strokeWidth="3" strokeLinecap="round" />
            <path d="M110 32c12 0 16 8 14 14-2 7-10 10-17 10" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M110 32c12 0 16 8 14 14-2 7-10 10-17 10" fill="none" stroke="#e9b93e" strokeWidth="3" strokeLinecap="round" />
            <path d="M62 24h50c0 26-10 42-25 44-15-2-25-18-25-44z" fill="url(#kn-card-hiscores-gold)" {...ink} />
            <path d="M60 24h54v-5H60z" fill="#ffe9a0" {...ink} />
            <path d="M70 30c0 12 3 22 9 29" fill="none" stroke="#fffbe8" strokeWidth="2.4" strokeLinecap="round" opacity=".75" />
            <path d="M87 34l3 6 6.5 1-4.7 4.6 1.1 6.4-5.9-3.1-5.9 3.1 1.1-6.4-4.7-4.6 6.5-1z" fill="#fff1b0" {...thin} />
            <g fill="#f6c933" {...thin}>
                <path d={sparkle(40, 26, 5.5)} />
                <path d={sparkle(136, 20, 6.5)} />
                <path d={sparkle(140, 66, 4)} />
            </g>
        </>
    );
}

const CARD_PICTURES: Readonly<Record<CardArt, () => JSX.Element>> = {
    worlds: WorldsPicture,
    experience: ExperiencePicture,
    browser: BrowserPicture,
    bots: BotsPicture,
    hiscores: HiscoresPicture,
};

export function CardPicture({ name, className }: { name: CardArt; className?: string }): JSX.Element {
    const Picture = CARD_PICTURES[name];
    return (
        <svg className={className} viewBox="0 0 175 130" aria-hidden="true" focusable="false">
            <Picture />
        </svg>
    );
}
