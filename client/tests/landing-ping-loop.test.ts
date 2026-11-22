// Ours. When the landing page times its worlds (landing/pingLoop.ts), on a clock of the test's own:
// at most 4 at a time, every 30 s while the page is in view, nothing while it is out of view, back
// in view at once but never sooner than 30 s after the last round, and nothing after stop().
import assert from "node:assert/strict";
import { test } from "node:test";

import { createPingLoop, PING_EVERY_MS, PINGS_AT_ONCE, type PingTarget } from "../landing/pingLoop";

/** Lets every promise that can settle now do so. */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

/** A clock and timers that only move when the test says so. */
function fakeTime() {
    let time = 1_000_000;
    let next = 1;
    const timers = new Map<number, { at: number; run: () => void }>();
    return {
        now: () => time,
        setTimer: (run: () => void, ms: number) => {
            const id = next++;
            timers.set(id, { at: time + Math.max(0, ms), run });
            return id;
        },
        clearTimer: (id: unknown) => { timers.delete(id as number); },
        pending: () => timers.size,
        /** Moves the clock on by `ms`, running each timer as it falls due. */
        async advance(ms: number) {
            const until = time + ms;
            for (;;) {
                await settle();
                const due = [...timers.entries()].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
                if (!due) break;
                timers.delete(due[0]);
                time = Math.max(time, due[1].at);
                due[1].run();
            }
            time = until;
            await settle();
        },
    };
}

/** Pings that answer only when the test says: each call waits until answered. */
function fakePings() {
    interface Call { url: string; signal: AbortSignal | undefined; done: boolean; answer: (ms: number | null) => void }
    const calls: Call[] = [];
    let open = 0;
    let most = 0;
    return {
        calls,
        /** The most calls that were waiting at the same time. */
        most: () => most,
        measure: (url: string, signal: AbortSignal | undefined) => new Promise<number | null>((resolve) => {
            open++;
            most = Math.max(most, open);
            const call: Call = {
                url, signal, done: false,
                answer: (ms) => {
                    if (call.done) return;
                    call.done = true;
                    open--;
                    resolve(ms);
                },
            };
            calls.push(call);
        }),
        /** Answers every call still waiting with `ms`, and those that start meanwhile, until none waits. */
        async answerAll(ms: number | null = 40) {
            for (;;) {
                const waiting = calls.filter((call) => !call.done);
                if (waiting.length === 0) break;
                for (const call of waiting) call.answer(ms);
                await settle();
            }
        },
    };
}

const worlds = (count: number): PingTarget[] => Array.from({ length: count }, (_, index) => ({ id: String(index + 1), url: `/w/${index + 1}/api/world-info` }));

function start(options: { targets?: PingTarget[]; visible?: boolean } = {}) {
    const time = fakeTime();
    const pings = fakePings();
    const told: [string, number | null][] = [];
    let visible = options.visible ?? true;
    const loop = createPingLoop({
        targets: () => options.targets ?? worlds(5),
        measure: pings.measure,
        onPing: (id, ms) => told.push([id, ms]),
        now: time.now,
        setTimer: time.setTimer,
        clearTimer: time.clearTimer,
        isVisible: () => visible,
    });
    const show = (inView: boolean) => {
        visible = inView;
        loop.visibilityChanged();
    };
    return { time, pings, told, loop, show };
}

test("the defaults: every 30 s, 4 at a time", () => {
    assert.equal(PING_EVERY_MS, 30_000);
    assert.equal(PINGS_AT_ONCE, 4);
});

test("a round times every world, at most 4 at a time, and tells a world it cannot time as no answer at once", async () => {
    const targets = [...worlds(6), { id: "far", url: null }];
    const { time, pings, told } = start({ targets });
    await time.advance(0);
    assert.equal(pings.calls.length, 4, "four at once");
    assert.deepEqual(told, [["far", null]], "no address to ask: no answer, at once");
    // One answers: the next world is timed.
    pings.calls[0].answer(42);
    await time.advance(0);
    assert.equal(pings.calls.length, 5);
    assert.deepEqual(told.at(-1), ["1", 42]);
    await pings.answerAll(60);
    assert.equal(pings.calls.length, 6, "each world once a round");
    assert.equal(pings.most(), 4, "never more than four waiting");
    assert.deepEqual(pings.calls.map((call) => call.url), targets.slice(0, 6).map((target) => target.url));
    assert.deepEqual(new Set(told.map(([id]) => id)), new Set(["far", "1", "2", "3", "4", "5", "6"]));
});

test("the next round starts 30 s after the last one started, while the page is in view", async () => {
    const { time, pings } = start();
    await time.advance(0);
    assert.equal(pings.calls.length, 4);
    await time.advance(2_000);
    await pings.answerAll();
    assert.equal(pings.calls.length, 5, "round 1: five worlds");
    await time.advance(27_999);
    assert.equal(pings.calls.length, 5, "not before 30 s after it started");
    await time.advance(1);
    assert.equal(pings.calls.length, 9, "round 2 at 30 s");
    await pings.answerAll();
    await time.advance(30_000);
    assert.equal(pings.calls.length, 14, "round 3 at 60 s");
    await pings.answerAll();
});

test("out of view, nothing is timed; back in view, a round at once when 30 s have passed", async () => {
    const { time, pings, show } = start();
    await time.advance(0);
    await pings.answerAll();
    assert.equal(pings.calls.length, 5);
    show(false);
    assert.equal(time.pending(), 0, "no timer left while out of view");
    await time.advance(120_000);
    assert.equal(pings.calls.length, 5, "nothing for two minutes out of view");
    show(true);
    await time.advance(0);
    assert.equal(pings.calls.length, 9, "back in view: a round at once");
    await pings.answerAll();
});

test("back in view sooner than 30 s after the last round: the next waits for the 30 s", async () => {
    const { time, pings, show } = start();
    await time.advance(0);
    await pings.answerAll();
    await time.advance(10_000);
    show(false);
    await time.advance(5_000);
    show(true);
    await time.advance(0);
    assert.equal(pings.calls.length, 5, "no early round for flicking out and back");
    await time.advance(14_999);
    assert.equal(pings.calls.length, 5);
    await time.advance(1);
    assert.equal(pings.calls.length, 9, "the next round 30 s after the last one started");
    await pings.answerAll();
    assert.equal(pings.calls.length, 10);
    // Going out of view and back over and over adds nothing either.
    for (let flick = 0; flick < 5; flick++) {
        show(false);
        show(true);
    }
    assert.equal(time.pending(), 1, "one timer, not one per flick");
    await time.advance(29_999);
    assert.equal(pings.calls.length, 10);
    await time.advance(1);
    assert.equal(pings.calls.length, 14);
    await pings.answerAll();
});

test("a round still going is never doubled, and a slow one is followed at once", async () => {
    const { time, pings, show } = start();
    await time.advance(0);
    assert.equal(pings.calls.length, 4);
    // The page goes out of view and back while the round waits on its answers.
    show(false);
    show(true);
    await time.advance(40_000);
    assert.equal(pings.calls.length, 4, "no second round while the first is going");
    assert.equal(pings.most(), 4);
    await pings.answerAll();
    assert.equal(pings.calls.length, 5);
    // It took longer than 30 s: the next round starts as soon as it is over.
    await time.advance(0);
    assert.equal(pings.calls.length, 9);
    await pings.answerAll();
});

test("hidden from the start: nothing until the page comes into view", async () => {
    const { time, pings, show } = start({ visible: false });
    await time.advance(60_000);
    assert.equal(pings.calls.length, 0);
    assert.equal(time.pending(), 0);
    show(true);
    await time.advance(0);
    assert.equal(pings.calls.length, 4);
    await pings.answerAll();
});

test("a round asks for the worlds again, so a new list is timed", async () => {
    let list = worlds(2);
    const time = fakeTime();
    const pings = fakePings();
    createPingLoop({
        targets: () => list, measure: pings.measure, onPing: () => undefined,
        now: time.now, setTimer: time.setTimer, clearTimer: time.clearTimer, isVisible: () => true,
    });
    await time.advance(0);
    await pings.answerAll();
    assert.deepEqual(pings.calls.map((call) => call.url), ["/w/1/api/world-info", "/w/2/api/world-info"]);
    list = [{ id: "7", url: "/w/7/api/world-info" }];
    await time.advance(30_000);
    await pings.answerAll();
    assert.deepEqual(pings.calls.map((call) => call.url).slice(2), ["/w/7/api/world-info"]);
});

test("stop(): the requests under way are aborted, and nothing is asked, told or timed after it", async () => {
    const { time, pings, told, loop, show } = start();
    await time.advance(0);
    assert.equal(pings.calls.length, 4);
    for (const call of pings.calls) assert.equal(call.signal?.aborted, false);
    loop.stop();
    for (const call of pings.calls) assert.equal(call.signal?.aborted, true, "aborted");
    await pings.answerAll(50);
    assert.deepEqual(told, [], "an answer that comes after stop() is not told");
    assert.equal(pings.calls.length, 4, "the fifth world is never asked");
    assert.equal(time.pending(), 0, "no timer left");
    show(false);
    show(true);
    await time.advance(120_000);
    assert.equal(pings.calls.length, 4, "nothing after stop(), in view or not");
    assert.equal(time.pending(), 0);
});

test("a round that fails is a round without answers; the next comes as usual", async () => {
    const time = fakeTime();
    let calls = 0;
    let fail = true;
    const told: string[] = [];
    createPingLoop({
        targets: () => {
            calls++;
            if (fail) throw new Error("no list");
            return worlds(1);
        },
        measure: async () => 30,
        onPing: (id) => told.push(id),
        now: time.now, setTimer: time.setTimer, clearTimer: time.clearTimer, isVisible: () => true,
    });
    await time.advance(0);
    assert.equal(calls, 1);
    fail = false;
    await time.advance(30_000);
    assert.equal(calls, 2);
    assert.deepEqual(told, ["1"]);
});
