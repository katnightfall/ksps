// Ours. From server/: node --test tests/mining-rocks-never-deplete.test.cjs (after yarn build).
// World setting "Mining:rocksNeverDeplete": no rock runs out. Ore rocks, amethyst, a rock on a timer
// (barronite) and a staged rock (Daeyalt) stand through every ore; Motherlode Mine's veins never
// start their timer; the dense runestones never deplete. Off, the rocks deplete as in OSRS.
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();

const { PluginManager } = require("../dist/plugins/PluginManager");
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { MapObjects } = require("../dist/game/entity/impl/object/MapObjects");
const { GameObject } = require("../dist/game/entity/impl/object/GameObject");
const { ItemIds } = require("../dist/util/IdEnums");

const core = PluginManager.getCoreApi();
const MINING_PLUGIN = require.resolve("../plugins/skills/Mining.plugin");
const CALCIFIED_WATER = require.resolve("../plugins/skills/mining/CalcifiedWater.Mining");
const DENSE_RUNESTONE = require.resolve("../plugins/skills/mining/DenseRunestone.Mining");
const VEINS = require.resolve("../plugins/areas/motherlode/Veins.MotherlodeMine");
const SETTING = "Mining:rocksNeverDeplete";
const noop = () => {};

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
});

const loc = (name) => core.CacheDefinitions.getLocId(name);

function createPlayer({ pickaxe = ItemIds.RUNE_PICKAXE, level = 99 } = {}) {
  const attributes = new Map();
  const varbits = new Map();
  const sender = {
    sendSoundEffect: noop, sendSound: noop, sendConfig: noop, sendClientScript: noop, sendTypedMessage: noop,
    getVarbit: (id) => varbits.get(id) ?? 0,
    sendVarbit: (id, value) => varbits.set(id, value),
  };
  const player = {
    added: [], xp: [], messages: [],
    getAttribute: (key) => attributes.get(key),
    setAttribute: (key, value) => attributes.set(key, value),
    getPacketSender: () => sender,
    getDialogueManager: () => ({ startDialogues: noop }),
    getInventory: () => ({
      contains: (id) => id === pickaxe,
      isFull: () => false,
      getFreeSlots: () => 20,
      adds: (id, amount) => player.added.push([id, amount]),
      getAddableAmount: (item) => item.getAmount(),
      add: (item) => player.added.push([item.getId(), item.getAmount()]),
      refreshItems: noop,
      getItems: () => [],
    }),
    getEquipment: () => ({ getItems: () => [] }),
    getSkillManager: () => ({
      getCurrentLevel: () => level,
      getMaxLevel: () => level,
      addExperiences: (skill, amount) => player.xp.push([skill, amount]),
    }),
    getMovementQueue: () => ({ size: () => 0 }),
    getForceMovement: () => null,
    getHitpoints: () => 10,
    isRegistered: () => true,
    getLocation: () => new core.Location(3285, 3367, 0),
    sendMessage: (text) => player.messages.push(text),
    performAnimation: noop,
    performGraphic: noop,
  };
  return player;
}

/** A fresh Mining plugin with the setting `on` or off; `registered` holds every loc it put in a rock's place. */
function harness(on) {
  const interactions = new Map();
  const tasks = [];
  const registered = [];
  const api = new Proxy({
    core,
    getTaskManager: () => ({ submit(task) { task.setRunning(true); tasks.push(task); } }),
    getObjectManager: () => ({ register: (object) => registered.push(object), deregister: noop }),
    onObjectInteraction: (name, actions) => interactions.set(name, actions),
    getPluginConfig: (key, fallback) => (key === SETTING ? on : fallback),
    emitCustomEvent: noop,
    persistAttribute: noop,
  }, { get: (target, key) => target[key] ?? noop });
  for (const file of [MINING_PLUGIN, CALCIFIED_WATER, DENSE_RUNESTONE]) delete require.cache[file];
  const Mining = require(MINING_PLUGIN);
  Mining.register(api);
  return {
    Mining, interactions, registered,
    tick(count = 1) { while (count-- > 0) [...tasks].forEach((task) => task.tick()); },
  };
}

/** Mines `rockId` (a `name` rock) for `ticks` ticks with every roll a hit. */
function mine(h, name, rockId, ticks) {
  const player = createPlayer();
  const rock = new GameObject(rockId, new core.Location(3285, 3368, 0), 10, 0, null);
  const original = MapObjects.get;
  const random = Math.random;
  MapObjects.get = (id) => (id === rock.getId() ? rock : null);
  // 0.01: every ore roll hits at 99 (runite's too), above the 1/256 gem roll, the least amethyst yield.
  Math.random = () => 0.01;
  try {
    h.interactions.get(name).Mine({ player, object: rock, definition: { getName: () => name } });
    h.tick(ticks);
  } finally {
    MapObjects.get = original;
    Math.random = random;
  }
  const ores = player.added.reduce((sum, [, amount]) => sum + amount, 0);
  return { player, ores, mining: h.Mining.isMiningActive(player) };
}

test("off, as OSRS: an iron rock is mined out by its first ore", () => {
  const h = harness(false);
  const { ores, mining } = mine(h, "Iron rocks", loc("ironrock2"), 40);
  assert.equal(ores, 1);
  assert.equal(h.registered[0]?.getId(), loc("rocks2"));
  assert.equal(mining, false);
});

test("on: ore rocks and amethyst stand through every ore, and mining goes on", () => {
  for (const [name, gameval] of [["Iron rocks", "ironrock2"], ["Runite rocks", "runiterock1"], ["Copper rocks", "copperrock1"], ["Amethyst crystals", "amethystrock1"]]) {
    const h = harness(true);
    const { ores, mining } = mine(h, name, loc(gameval), 200);
    assert.ok(ores >= 4, `${name}: several ores from one rock (${ores})`);
    assert.deepEqual(h.registered, [], `${name}: nothing took the rock's place`);
    assert.equal(mining, true, `${name}: still mining`);
  }
});

test("on: barronite's 20-second timer ends without the rock going", () => {
  const { Sounds } = core;
  const original = Sounds.playAreaSound;
  Sounds.playAreaSound = noop;
  try {
    const h = harness(true);
    const { mining } = mine(h, "Barronite rocks", loc("camdozaalrock1"), 100);
    assert.deepEqual(h.registered, [], "it would run out at 33 ticks");
    assert.equal(mining, true);
  } finally {
    Sounds.playAreaSound = original;
  }
});

test("on: a staged rock (Daeyalt) keeps its stage", () => {
  const h = harness(true);
  const { ores, mining } = mine(h, "Daeyalt rocks", loc("area_sanguine_mine_minerocks_01"), 120);
  assert.ok(ores >= 2, `several shards (${ores})`);
  assert.deepEqual(h.registered, [], "no next stage, no mined-out rock");
  assert.equal(mining, true);
});

test("Motherlode Mine: on, a vein's timer never starts; off, its first pay-dirt starts it", () => {
  for (const on of [true, false]) {
    delete require.cache[VEINS];
    const Veins = require(VEINS);
    Veins.init({ getPluginConfig: (key, fallback) => (key === SETTING ? on : fallback), emitCustomEvent: noop });
    const vein = { depletesAt: -1, respawnsAt: -1, upper: false };
    Veins._test.awardPayDirt(createPlayer(), vein, 1000);
    if (on) assert.equal(vein.depletesAt, -1);
    else assert.ok(vein.depletesAt > 1000);
  }
});

test("dense runestones: on, a chip never depletes the pillar and entering the mine leaves both standing", () => {
  delete require.cache[DENSE_RUNESTONE];
  const Dense = require(DENSE_RUNESTONE);
  const api = new Proxy({ core, emitCustomEvent: noop }, { get: (target, key) => target[key] ?? noop });
  Dense.attach(api, { findBestPickaxe: () => null, xpMultiplier: () => 1, rocksNeverDeplete: () => true });
  const player = createPlayer();
  const varbit = (stone) => player.getPacketSender().getVarbit(core.CacheDefinitions.getVarbitId(stone.varbit));
  // 0.99: past the 1/3 chance of both standing, so without the setting one pillar would be out.
  Dense._test.randomiseDepletion(player, () => 0.99);
  for (const stone of Dense._test.STONES) assert.equal(varbit(stone), 0, `${stone.varbit} stands`);
  const [stone] = Dense._test.STONES;
  // 0.999: past the keep chance at 99, so without the setting the pillar would run out.
  const session = { stone, object: null, pickaxe: { animation: core.Animation.DEFAULT_RESET_ANIMATION } };
  for (let i = 0; i < 20; i++) Dense._test.chipBlock(player, session, () => 0.999);
  assert.equal(varbit(stone), 0);
  assert.equal(player.added.length, 20, "a block each chip");
});
