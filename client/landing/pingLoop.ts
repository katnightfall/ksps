/**
 * Ours. When the landing page times its worlds, without React or the browser: LandingPage.tsx
 * hands in the worlds, how to time one (worldSelect.ts measurePing), the clock, the timers and
 * whether the page is in view, so tests can run it on a clock of their own.
 * - A round times every world it can, at most `atOnce` at a time. A world it cannot time (no
 *   address to ask) is told as no answer (null) at once.
 * - The next round starts `every` ms after the last one started, while the page is in view.
 * - Out of view, nothing is timed. Back in view, a round starts at once when `every` ms have
 *   passed since the last one started, else as soon as they have. So a world is never timed more
 *   often than every `every` ms, however often the page goes out of view and back.
 * - A round is never started while one is still going.
 * - stop() ends it all: the requests under way are aborted, and nothing is asked, told or timed
 *   after it.
 */

/** How often the worlds are timed again while the page is in view (and never more often). */
export const PING_EVERY_MS = 30_000;
/** Worlds timed at the same time. */
export const PINGS_AT_ONCE = 4;

/** A world to time: its id, and the address to ask (worldSelect.ts pingUrl), or null when there is none. */
export interface PingTarget {
    id: string;
    url: string | null;
}

export interface PingLoopOptions {
    /** The worlds to time, asked at the start of each round (the list may have changed). */
    targets: () => PingTarget[];
    /** Times one world: its ping in ms, or null when it did not answer. Must not throw; `signal` aborts on stop(). */
    measure: (url: string, signal: AbortSignal | undefined) => Promise<number | null>;
    /** A world's new ping (null: no answer). */
    onPing: (id: string, ms: number | null) => void;
    /** The time in ms (Date.now). */
    now: () => number;
    setTimer: (run: () => void, ms: number) => unknown;
    clearTimer: (timer: unknown) => void;
    /** Whether the page is in view (document.visibilityState === "visible"). */
    isVisible: () => boolean;
    every?: number;
    atOnce?: number;
}

export interface PingLoop {
    /** Call when the page goes out of view or comes back. */
    visibilityChanged: () => void;
    /** Ends the loop for good. */
    stop: () => void;
}

/** Starts timing the worlds: the first round as soon as the page is in view. */
export function createPingLoop(options: PingLoopOptions): PingLoop {
    const every = typeof options.every === "number" && options.every > 0 ? options.every : PING_EVERY_MS;
    const atOnce = typeof options.atOnce === "number" && options.atOnce >= 1 ? Math.floor(options.atOnce) : PINGS_AT_ONCE;
    const abort = typeof AbortController === "function" ? new AbortController() : undefined;
    let stopped = false;
    let running = false;
    let lastStart = Number.NEGATIVE_INFINITY;
    let timer: { handle: unknown } | null = null;

    const clear = () => {
        if (timer) options.clearTimer(timer.handle);
        timer = null;
    };

    // The next round: now, or once `every` ms have passed since the last one started.
    const schedule = () => {
        clear();
        if (stopped || running || !options.isVisible()) return;
        const wait = Math.max(0, lastStart + every - options.now());
        const own: { handle: unknown } = { handle: undefined };
        own.handle = options.setTimer(() => {
            if (timer !== own) return;
            timer = null;
            if (!stopped && !running && options.isVisible()) void round();
        }, wait);
        timer = own;
    };

    const round = async () => {
        running = true;
        lastStart = options.now();
        try {
            const queue: { id: string; url: string }[] = [];
            for (const { id, url } of options.targets()) {
                if (url) queue.push({ id, url });
                else options.onPing(id, null);
            }
            const worker = async () => {
                for (let job = queue.shift(); job && !stopped; job = queue.shift()) {
                    const ms = await options.measure(job.url, abort?.signal);
                    if (stopped) return;
                    options.onPing(job.id, ms);
                }
            };
            await Promise.all(Array.from({ length: Math.min(atOnce, queue.length) }, worker));
        } catch {
            // A round that failed is a round without answers; the next one comes as usual.
        } finally {
            running = false;
        }
        schedule();
    };

    schedule();
    return {
        visibilityChanged: schedule,
        stop: () => {
            stopped = true;
            clear();
            abort?.abort();
        },
    };
}
