import assert from "node:assert/strict";
import { alreadyLoggedInLines } from "../game/login/LoginNetworkState";

// A refusal with code 5 (ALREADY_LOGGED_IN) shows the server's own reason. Every one used to read
// "Your account is already logged in.": a world that could not reach its master (MasterSync's
// UNREACHABLE) looked like an account stuck online, and nobody could tell why logins failed.

// The server's standard text, or none: the game's own two lines, as before.
assert.deepEqual(alreadyLoggedInLines("Your account is already logged in."), ["Your account is already logged in.", "Please try again in 60 seconds."]);
assert.deepEqual(alreadyLoggedInLines(undefined), ["Your account is already logged in.", "Please try again in 60 seconds."]);
assert.deepEqual(alreadyLoggedInLines("  "), ["Your account is already logged in.", "Please try again in 60 seconds."]);

// MasterSync's reasons, word for word (server/plugins/world/MasterSync.plugin.js), a sentence a line.
assert.deepEqual(
    alreadyLoggedInLines("The account server can't be reached. Please try again in a moment."),
    ["The account server can't be reached.", "Please try again in a moment."],
);
assert.deepEqual(alreadyLoggedInLines("Your account is logged in on 302."), ["Your account is logged in on 302.", ""]);

// Text without a full stop is shown whole.
assert.deepEqual(alreadyLoggedInLines("Logins are paused"), ["Logins are paused", ""]);

console.log("login-refusal-reason: ok");
