/**
 * Ours. ::setrank <player> <rank>: gives a player a staff rank, online or offline (the owner's
 * wish: "promote someone to player moderator, not jmod"). Until now a rank could only be changed
 * on the world's config page (Players), which a panel world only serves inside its container.
 *
 *   player  no rank                       (also: none, normal)
 *   mod     Player Moderator, silver crown (also: moderator, pmod)
 *   admin   Administrator, gold crown      (also: administrator, jmod)
 *   owner   Owner, gold crown
 *
 * Developer is never given here: it comes from DEV_USERNAME, which also puts it back at every
 * login, so those accounts can't be changed here either. Whoever runs it gives only ranks below
 * their own and changes only players below their own rank (an owner makes mods and admins, a
 * developer owners too), whatever rank a world's "commands:permissions" lets run the command.
 *
 * Online, the rank and the crown in chat change at once (StaffCrowns' "account:refresh-chat-icons")
 * and the save is written. Offline, the save is changed as the config page changes it; on a world
 * of a master, MasterSync hands that save in, so it is the rank on every world.
 */
const { PlayerRights } = require("../../src/main/typescript/elvarg/game/model/rights/PlayerRights");

const RANKS = [
  { id: 0, words: ["player", "none", "normal"], title: "a player", label: "player" },
  { id: 1, words: ["mod", "moderator", "pmod"], title: "a Player Moderator", label: "Player Moderator" },
  { id: 2, words: ["admin", "administrator", "jmod"], title: "an Administrator", label: "Administrator" },
  { id: 3, words: ["owner"], title: "an Owner", label: "Owner" },
];
const USAGE = "Usage: ::setrank player name mod (ranks: player, mod, admin, owner)";

let api;

function rankNamed(word) {
  const typed = String(word ?? "").toLowerCase();
  return RANKS.find((rank) => rank.words.includes(typed)) ?? null;
}

function rankOf(id) {
  return RANKS.find((rank) => rank.id === id) ?? { id, title: id === 4 ? "a Developer" : `rank ${id}`, label: id === 4 ? "Developer" : `rank ${id}` };
}

function rightsId(rights) {
  const id = rights?.getId?.();
  return Number.isInteger(id) ? id : 0;
}

function isDeveloperAccount(name) {
  // Lazily, as Login.Characters does: NetworkBuilder is loaded by the time anyone types a command.
  const { isConfiguredDeveloperUsername } = require("../../src/main/typescript/elvarg/net/NetworkBuilder");
  return isConfiguredDeveloperUsername(name);
}

/** "::setrank mod kat admin" -> the name ("mod kat") and the rank (the last word). */
function parse(raw, parts) {
  const words = raw.substring(parts[0].length).trim().replace(/^\[+|\]+$/g, "").split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  const rank = rankNamed(words.at(-1));
  return rank ? { typed: words.slice(0, -1).join(" "), rank } : null;
}

/** Why `staff` may not give `rank` to someone who has `current`, or null. */
function refusal(staff, rank, current) {
  const own = rightsId(staff.getRights());
  if (rank.id >= own) return "You can only give ranks below your own.";
  if (current >= own) return "You can't change the rank of someone at or above your own rank.";
  return null;
}

function setRank({ player, raw, parts }) {
  const say = (text) => {
    player.sendMessage(text);
    return true;
  };
  const asked = parse(raw, parts);
  if (!asked) return say(USAGE);
  const { DisplayNames, World, GameConstants } = api.core;
  // A changed display name means its account, as ::kick and ::ban take it.
  const account = DisplayNames.ownerOf(asked.typed) ?? DisplayNames.key(asked.typed);
  const { rank } = asked;
  if (DisplayNames.key(player.getUsername()) === account) return say("You can't change your own rank.");
  if (isDeveloperAccount(account)) {
    return say(`${asked.typed} is a Developer through DEV_USERNAME, given back at every login: change that list instead.`);
  }
  const online = World.getPlayerByName(account);
  if (online?.isPlayerBot?.()) return say(`${online.getUsername()} is a bot.`);
  const persistence = GameConstants.PLAYER_PERSISTENCE;
  const profile = GameConstants.WORLD_PROFILE;

  if (online) {
    const name = online.getUsername();
    const current = rightsId(online.getRights());
    const why = refusal(player, rank, current);
    if (why) return say(why);
    if (current === rank.id) return say(`${name} is already ${rank.title}.`);
    online.setRights(PlayerRights.fromId(rank.id));
    api.emitCustomEvent("account:refresh-chat-icons", { player: online });
    persistence?.requestSave?.(online, "setrank");
    api.log("rank", { by: player.getUsername(), player: name, from: rankOf(current).label, to: rank.label });
    online.sendMessage(rank.id === 0 ? "You no longer have a staff rank." : `You are now ${rank.title}.`);
    return say(`${name} is now ${rank.title}.`);
  }

  let save = null;
  try {
    save = persistence?.exists?.(account, profile) ? persistence.load(account, profile) : null;
  } catch (error) {
    api.log("rank_failed", { player: account, error: String(error?.message ?? error) });
  }
  if (!save) return say(`There is no player called ${asked.typed}.`);
  const name = save.getDisplayName?.() || asked.typed;
  const current = rightsId(save.getRights?.());
  const why = refusal(player, rank, current);
  if (why) return say(why);
  if (current === rank.id) return say(`${name} is already ${rank.title}.`);
  const staff = player.getUsername();
  persistence.updateOffline(account, (stored) => stored.setRights(PlayerRights.fromId(rank.id)), "setrank", profile).then(
    (done) => {
      if (!done) return player.sendMessage(`There is no player called ${asked.typed}.`);
      api.log("rank", { by: staff, player: name, from: rankOf(current).label, to: rank.label, offline: true });
      player.sendMessage(`${name} is now ${rank.title}. They're offline: it shows when they next log in.`);
    },
    (error) => {
      // They logged in while it was being saved (updateOffline refuses an online account): typed again, the online way does it.
      api.log("rank_failed", { player: name, error: String(error?.message ?? error) });
      player.sendMessage(`The rank was not saved (${name} may have just logged in): try again.`);
    },
  );
  return true;
}

module.exports = {
  name: "SetRank",
  description: "::setrank gives a player a staff rank (player, mod, admin or owner), online or offline; only ranks below your own.",
  register(pluginApi) {
    api = pluginApi;
    api.registerCommand("setrank", setRank, PlayerRights.OWNER, "Give a player a rank: ::setrank name player|mod|admin|owner");
  },
  _test: { parse, rankNamed },
};
