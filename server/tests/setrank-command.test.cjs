// Ours. Run after `yarn build`: node --test tests/setrank-command.test.cjs
// ::setrank gives a player a rank, online or offline (plugins/commands/SetRank.plugin.js), typed the
// way the chatbox sends it: only ranks below the staff member's own, never a DEV_USERNAME account,
// and an online player's chat crown changes at once (StaffCrowns).
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before, beforeEach } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();

const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { PlayerSave } = require("../dist/game/entity/impl/player/persistence/PlayerSave");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");
const SetRank = require("../plugins/commands/SetRank.plugin");
const StaffCrowns = require("../plugins/interface/StaffCrowns.plugin");

const NO_PERMISSION = "You do not have permission to use this command.";
const SILVER = 0, GOLD = 1;
let core, Rights;
let online = [];
/** The saves of players who are offline, by name key; `saved` lists every save asked for. */
let offline = new Map();
let saved = [];

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  Rights = core.PlayerRights;
  process.env.DEV_USERNAME = "kat,mod kat";
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  core.GameConstants.PLAYER_PERSISTENCE = {
    exists: (name) => offline.has(core.DisplayNames.key(name)),
    load: (name) => offline.get(core.DisplayNames.key(name)) ?? null,
    requestSave: (player, reason) => saved.push([player.getUsername(), reason]),
    async updateOffline(name, update, reason) {
      const save = offline.get(core.DisplayNames.key(name));
      if (!save) return false;
      update(save);
      saved.push([name, reason]);
      return true;
    },
  };
  SetRank.register(PluginManager.createApi("SetRank"));
  StaffCrowns.register(PluginManager.createApi("StaffCrowns"));
});

beforeEach(() => {
  online = [];
  offline = new Map();
  saved = [];
});

/** An online player of this rank, with their messages; `bot` makes them a bot. */
function login(username, rights = Rights.NONE, { bot = false } = {}) {
  const player = new Player(null);
  player.setUsername(username);
  player.setRights(rights);
  const messages = [];
  const sender = new Proxy({}, { get: () => () => sender });
  player.getPacketSender = () => sender;
  player.sendMessage = (text) => messages.push(text);
  if (bot) player.isPlayerBot = () => true;
  online.push(player);
  return Object.assign(player, { messages });
}

/** A saved player who is offline. */
function offlineSave(name, rights = Rights.NONE) {
  const save = new PlayerSave();
  save.setRights(rights);
  save.displayName = name;
  offline.set(core.DisplayNames.key(name), save);
  return save;
}

const type = (player, text) => CommandPacketListener.execute(player, text);
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("an owner makes an online player a Player Moderator: the silver crown at once, and saved", () => {
  const owner = login("Owner", Rights.OWNER);
  const bob = login("Bob");
  type(owner, "setrank bob mod");
  assert.equal(bob.getRights(), Rights.MODERATOR);
  assert.deepEqual(bob.getChatIcons(), [SILVER], "the player moderator's crown, not the Jagex one");
  assert.equal(owner.messages.at(-1), "Bob is now a Player Moderator.");
  assert.equal(bob.messages.at(-1), "You are now a Player Moderator.");
  assert.deepEqual(saved, [["Bob", "setrank"]]);

  // Admin is the gold crown; "player" takes the rank away again.
  type(owner, "setrank bob admin");
  assert.equal(bob.getRights(), Rights.ADMINISTRATOR);
  assert.deepEqual(bob.getChatIcons(), [GOLD]);
  type(owner, "setrank bob player");
  assert.equal(bob.getRights(), Rights.NONE);
  assert.deepEqual(bob.getChatIcons(), []);
  assert.equal(bob.messages.at(-1), "You no longer have a staff rank.");
});

test("names with spaces, the rank's other words, and a rank already held", () => {
  const owner = login("Owner", Rights.OWNER);
  const sam = login("Big Sam");
  type(owner, "setrank big sam pmod");
  assert.equal(sam.getRights(), Rights.MODERATOR);
  type(owner, "setrank Big_Sam moderator");
  assert.equal(owner.messages.at(-1), "Big Sam is already a Player Moderator.");
});

test("only ranks below your own, only to players below your own", () => {
  const owner = login("Owner", Rights.OWNER);
  const other = login("Other Owner", Rights.OWNER);
  const bob = login("Bob");
  type(owner, "setrank bob owner");
  assert.equal(bob.getRights(), Rights.NONE);
  assert.equal(owner.messages.at(-1), "You can only give ranks below your own.");
  type(owner, "setrank other owner mod");
  assert.equal(other.getRights(), Rights.OWNER);
  assert.equal(owner.messages.at(-1), "You can't change the rank of someone at or above your own rank.");
  type(owner, "setrank owner player");
  assert.equal(owner.getRights(), Rights.OWNER);
  assert.equal(owner.messages.at(-1), "You can't change your own rank.");

  // A developer gives owner too.
  const dev = login("Dev Person", Rights.DEVELOPER);
  type(dev, "setrank bob owner");
  assert.equal(bob.getRights(), Rights.OWNER);
});

test("administrators, moderators and players can't run it", () => {
  const bob = login("Bob");
  for (const rights of [Rights.ADMINISTRATOR, Rights.MODERATOR, Rights.NONE]) {
    const staff = login(`Staff ${rights.getId()}`, rights);
    type(staff, "setrank bob mod");
    assert.equal(staff.messages.at(-1), NO_PERMISSION);
  }
  assert.equal(bob.getRights(), Rights.NONE);
});

test("a world that lets everyone run it still gives nobody a rank above their own", () => {
  const api = PluginManager.createApi("SetRankTest");
  api.setCommandRights("setrank", Rights.NONE);
  try {
    const player = login("Sneaky");
    const bob = login("Bob");
    type(player, "setrank bob mod");
    assert.equal(player.messages.at(-1), "You can only give ranks below your own.", "the command ran, and refused");
    type(player, "setrank sneaky admin");
    assert.equal(player.messages.at(-1), "You can't change your own rank.");
    assert.equal(bob.getRights(), Rights.NONE);
    assert.equal(player.getRights(), Rights.NONE);
  } finally {
    api.setCommandRights("setrank", Rights.OWNER);
  }
});

test("DEV_USERNAME accounts and bots are left alone", () => {
  const owner = login("Owner", Rights.OWNER);
  const kat = login("mod kat", Rights.DEVELOPER);
  type(owner, "setrank mod kat player");
  assert.equal(kat.getRights(), Rights.DEVELOPER);
  assert.match(owner.messages.at(-1), /Developer through DEV_USERNAME/);
  const bot = login("Botty", Rights.NONE, { bot: true });
  type(owner, "setrank botty mod");
  assert.equal(bot.getRights(), Rights.NONE);
  assert.equal(owner.messages.at(-1), "Botty is a bot.");
});

test("an offline player's save gets the rank", async () => {
  const owner = login("Owner", Rights.OWNER);
  const save = offlineSave("Away Guy");
  type(owner, "setrank away guy mod");
  await settle();
  assert.equal(save.getRights(), Rights.MODERATOR);
  assert.deepEqual(saved, [["away guy", "setrank"]]);
  assert.equal(owner.messages.at(-1), "Away Guy is now a Player Moderator. They're offline: it shows when they next log in.");

  // The same rules offline: an offline owner can't be changed by an owner.
  const boss = offlineSave("Boss", Rights.OWNER);
  type(owner, "setrank boss player");
  await settle();
  assert.equal(boss.getRights(), Rights.OWNER);
  assert.equal(owner.messages.at(-1), "You can't change the rank of someone at or above your own rank.");
});

test("unknown players and wrong input say how to use it", () => {
  const owner = login("Owner", Rights.OWNER);
  type(owner, "setrank nobody here mod");
  assert.equal(owner.messages.at(-1), "There is no player called nobody here.");
  for (const typed of ["setrank", "setrank bob", "setrank bob king"]) {
    type(owner, typed);
    assert.match(owner.messages.at(-1), /^Usage: ::setrank/, typed);
  }
});
