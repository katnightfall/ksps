/**
 * Ours. The front page of the site, built like the old-school home page: the way in to the game
 * (/play), the World Select (every world we list, who is on it and how quick it is from here), and
 * the hiscores. The game client is not loaded here (index.tsx). LandingParts.tsx and WorldTable.tsx
 * draw it; this file holds what changes:
 * - the list of worlds, /worlds.json, asked for again every 30 s;
 * - each world's ping from this browser (worldSelect.ts measurePing), measured once the list has
 *   come and then every 30 s while the page is in view, at most 4 worlds at a time (pingLoop.ts);
 * - the player's favourite worlds, kept in this browser;
 * - how the list is sorted and filtered.
 * Nothing runs once the page is gone: requests are aborted and timers cleared.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import { BRAND_FULL_NAME } from "../config/brand";
import "./LandingPage.css";
import { fetchWorlds, type LandingWorld } from "./landingApi";
import { LandingView } from "./LandingParts";
import { createPingLoop } from "./pingLoop";
import type { ListState } from "./WorldTable";
import { buildRows, DEFAULT_SORT, loadFavourites, measurePing, nextSort, pingUrl, saveFavourites, type SortKey, type SortState } from "./worldSelect";

/** How often the list of worlds is asked for again while the page is open. */
const REFRESH_MS = 30_000;

/**
 * The page's viewport tag (public/index.html, the game's) with zoom allowed: without
 * "user-scalable=no" and any "maximum-scale" or "minimum-scale", so a phone can pinch-zoom this
 * page's small print. The game keeps its own tag: /play is a page load of its own.
 */
export function zoomableViewport(content: string): string {
    return String(content ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part !== "" && !/^(user-scalable|maximum-scale|minimum-scale)\s*=/i.test(part))
        .join(", ");
}

/** This browser's storage, or null when the browser refuses it (a private window, blocked site data). */
function browserStorage(): Storage | null {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

/** fetch, refused once `stop` aborts; a request already on its way is aborted with it where the browser can join signals. */
function stoppableFetch(stop: AbortSignal): typeof fetch {
    const join = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any;
    return (input, init) => {
        if (stop.aborted) return Promise.reject(new DOMException("The page is gone.", "AbortError"));
        const own = init?.signal ?? undefined;
        const signal = own ? (typeof join === "function" ? join.call(AbortSignal, [own, stop]) : own) : stop;
        return window.fetch(input, { ...init, signal });
    };
}

export default function LandingPage(): JSX.Element {
    const [worlds, setWorlds] = useState<LandingWorld[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [pings, setPings] = useState<ReadonlyMap<string, number | null>>(() => new Map());
    const [favourites, setFavourites] = useState<ReadonlySet<string>>(() => loadFavourites(browserStorage()));
    const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
    const [hideOffline, setHideOffline] = useState(false);
    const [region, setRegion] = useState("all");

    // index.css locks the document for the game canvas, and the game's viewport tag stops
    // pinch-zoom; this page scrolls and zooms like a website.
    useEffect(() => {
        const root = document.documentElement;
        root.classList.add("lp-document");
        const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
        const before = viewport?.getAttribute("content");
        if (viewport && typeof before === "string") viewport.setAttribute("content", zoomableViewport(before));
        return () => {
            root.classList.remove("lp-document");
            if (viewport && typeof before === "string") viewport.setAttribute("content", before);
        };
    }, []);

    // The list of worlds, now and every REFRESH_MS. A failed refresh keeps the list already shown.
    useEffect(() => {
        const abort = new AbortController();
        let timer: number | undefined;
        const load = () => {
            fetchWorlds(abort.signal)
                .then((list) => { if (!abort.signal.aborted) { setWorlds(list); setFailed(false); } })
                .catch(() => { if (!abort.signal.aborted) setFailed(true); })
                .finally(() => { if (!abort.signal.aborted) timer = window.setTimeout(load, REFRESH_MS); });
        };
        load();
        return () => { abort.abort(); window.clearTimeout(timer); };
    }, []);

    // Each world's ping: once the list has come, then every 30 s while the page is in view, never
    // more often (pingLoop.ts). The worlds are read at each round, so a new list is timed too.
    const worldsNow = useRef<LandingWorld[]>([]);
    useEffect(() => { worldsNow.current = worlds ?? []; }, [worlds]);
    const listed = worlds !== null;
    useEffect(() => {
        if (!listed) return undefined;
        const clock = () => performance.now();
        const loop = createPingLoop({
            targets: () => worldsNow.current.map((world) => ({ id: world.id, url: pingUrl(world, window.location) })),
            measure: (url, signal) => measurePing(url, signal ? stoppableFetch(signal) : window.fetch.bind(window), clock),
            onPing: (id, ms) => setPings((old) => new Map(old).set(id, ms)),
            now: () => Date.now(),
            setTimer: (run, ms) => window.setTimeout(run, ms),
            clearTimer: (timer) => window.clearTimeout(timer as number),
            isVisible: () => document.visibilityState === "visible",
        });
        const onVisibility = () => loop.visibilityChanged();
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            loop.stop();
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [listed]);

    const rows = useMemo(() => (worlds ? buildRows(worlds, pings, favourites) : []), [worlds, pings, favourites]);
    const state: ListState = worlds !== null ? "ready" : failed ? "failed" : "loading";

    const here = worlds?.find((world) => world.here);
    const title = here?.name || BRAND_FULL_NAME;
    useEffect(() => { document.title = title; }, [title]);

    // A link to /#world-select: the list was not on the page yet when the browser looked for it.
    const scrolled = useRef(false);
    useEffect(() => {
        if (state === "loading" || scrolled.current) return;
        scrolled.current = true;
        if (window.location.hash === "#world-select") document.getElementById("world-select")?.scrollIntoView();
    }, [state]);

    const onSort = useCallback((key: SortKey) => setSort((current) => nextSort(current, key)), []);
    const onToggleFavourite = useCallback((id: string) => {
        setFavourites((old) => {
            const next = new Set(old);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);
    // Kept in this browser after each change (never on load: what was read stays as it was).
    const changedFavourites = useRef(false);
    useEffect(() => {
        if (!changedFavourites.current) { changedFavourites.current = true; return; }
        saveFavourites(browserStorage(), favourites);
    }, [favourites]);

    return (
        <LandingView
            state={state}
            worlds={worlds ?? []}
            rows={rows}
            sort={sort}
            hideOffline={hideOffline}
            region={region}
            site={window.location.host}
            onSort={onSort}
            onSortChoice={setSort}
            onToggleFavourite={onToggleFavourite}
            onHideOffline={setHideOffline}
            onRegion={setRegion}
        />
    );
}
