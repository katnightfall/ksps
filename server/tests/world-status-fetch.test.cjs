// Ours. node --test tests/world-status-fetch.test.cjs (no build needed)
// How the master asks its worlds how they are (deploy/worlds.mjs fetchJson), for the landing page,
// the game's world lists and the admin page. It was Node's fetch, which refuses the Fetch
// standard's "bad ports" before it connects, so world 5 (UK, at :6000) always showed as offline
// although it was up. It is node:http and node:https now, held to the same contract: the parsed
// JSON, or an error (not 2xx, a redirect, too big, not JSON, too slow), nothing left open either
// way, and an https certificate checked.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const tls = require("node:tls");
const { test } = require("node:test");
const { pathToFileURL } = require("node:url");

const project = path.join(__dirname, "../..");
const WORLDS = pathToFileURL(path.join(project, "deploy", "worlds.mjs")).href;
const load = () => import(WORLDS);
/** What world 5 answers at /api/world-status. */
const STATUS = { name: "5", description: "United Kingdom", experienceRate: 10, players: 0, bots: 125 };
/** Other ports Node's fetch refuses, for a machine where 6000 is taken (an X server listens there). */
const OTHER_BAD_PORTS = [6666, 6667, 6668, 10080, 6566, 4190, 5061];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.on("error", reject);
  probe.listen(0, "127.0.0.1", () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
});

/** `server` listening on this machine at `port` (any free one by default), closed with every connection to it when the test ends. */
async function serve(t, server, port = 0) {
  const sockets = new Set();
  server.on("connection", (socket) => { sockets.add(socket); socket.on("close", () => sockets.delete(socket)); });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => { server.off("error", reject); resolve(); });
  });
  t.after(() => new Promise((resolve) => { for (const socket of sockets) socket.destroy(); server.close(() => resolve()); }));
  const at = server.address().port;
  return { port: at, url: `http://127.0.0.1:${at}` };
}

/** Whether something on this machine already answers at that port: then it is not ours to borrow. */
const answersAlready = (port) => new Promise((resolve) => {
  const socket = net.connect(port, "127.0.0.1");
  const done = (yes) => { socket.destroy(); resolve(yes); };
  socket.once("connect", () => done(true));
  socket.once("error", () => done(false));
  socket.setTimeout(300, () => done(false));
});

/** World 5's stand-in, answering its status at `port`: { port, heard }, or { taken } when the port is not free. */
async function worldAt(t, port) {
  if (await answersAlready(port)) return { taken: "something on this machine answers there already" };
  const heard = [];
  const server = http.createServer((request, response) => {
    heard.push({ url: request.url, headers: request.headers });
    const body = JSON.stringify(STATUS);
    response.writeHead(200, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) });
    response.end(body);
  });
  try {
    return { ...(await serve(t, server, port)), heard };
  } catch (error) {
    return { taken: error.code ?? error.message };
  }
}

/**
 * A self-signed certificate for localhost and 127.0.0.1, made here (no key is kept in the
 * project): an https server that nobody trusts unless told to.
 */
function selfSigned() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const der = (tag, ...parts) => {
    const body = Buffer.concat(parts);
    const size = body.length < 128 ? [body.length] : body.length < 256 ? [0x81, body.length] : [0x82, body.length >> 8, body.length & 255];
    return Buffer.concat([Buffer.from([tag, ...size]), body]);
  };
  const oid = (hex) => der(0x06, Buffer.from(hex, "hex"));
  const ecdsaWithSha256 = der(0x30, oid("2a8648ce3d040302"));
  const name = der(0x30, der(0x31, der(0x30, oid("550403"), der(0x0c, Buffer.from("localhost")))));
  const altNames = der(0xa3, der(0x30, der(0x30, oid("551d11"), der(0x04, der(0x30, der(0x82, Buffer.from("localhost")), der(0x87, Buffer.from([127, 0, 0, 1])))))));
  const tbs = der(0x30, der(0xa0, der(0x02, Buffer.from([2]))), der(0x02, Buffer.from([1])), ecdsaWithSha256, name,
    der(0x30, der(0x17, Buffer.from("250101000000Z")), der(0x17, Buffer.from("491231235959Z"))), name, publicKey.export({ type: "spki", format: "der" }), altNames);
  const certificate = der(0x30, tbs, ecdsaWithSha256, der(0x03, Buffer.from([0]), crypto.sign("sha256", tbs, privateKey)));
  return { cert: `-----BEGIN CERTIFICATE-----\n${certificate.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END CERTIFICATE-----\n`,
    key: privateKey.export({ type: "pkcs8", format: "pem" }) };
}

/** What Node's own fetch makes of an address, for the log: "bad port" is the case this file is about. */
const nodeFetch = (url) => fetch(url, { signal: AbortSignal.timeout(3_000) }).then((answer) => { answer.body?.cancel(); return `answered ${answer.status}`; },
  (error) => String(error.cause?.message ?? error.message));

test("world 5's port: a world at :6000, which Node's fetch refuses as a bad port, is asked and answers", async (t) => {
  const { fetchJson } = await load();
  const world = await worldAt(t, 6000);
  if (world.taken) {
    t.skip(`port 6000 is not free on this machine (${world.taken}; it is X11's port), so it is left alone. The next test asks other bad ports.`);
    return;
  }
  const url = "http://127.0.0.1:6000/api/world-status";
  t.diagnostic(`Node's own fetch at ${url}: ${await nodeFetch(url)}`);
  assert.deepEqual(await fetchJson(url), STATUS);
});

test("the other ports Node's fetch refuses are asked too", async (t) => {
  const { fetchJson } = await load();
  for (const port of OTHER_BAD_PORTS) {
    const world = await worldAt(t, port);
    if (world.taken) continue;
    const url = `http://127.0.0.1:${port}/api/world-status`;
    t.diagnostic(`Node's own fetch at ${url}: ${await nodeFetch(url)}`);
    assert.deepEqual(await fetchJson(url), STATUS, `port ${port}`);
    return;
  }
  t.skip(`none of ports ${OTHER_BAD_PORTS.join(", ")} is free on this machine`);
});

test("the ports browsers refuse are known, so such a world stays played through the master", async () => {
  const { browserRefuses } = await load();
  for (const address of ["game-uk.kat-core.com:6000", "203.0.113.10:10080", "play.example.com:5060", "play.example.com:6666"]) assert.equal(browserRefuses(address), true, address);
  for (const address of ["intel-game-dallas.kat-core.com:5000", "homeserver:5002", "rs.kat-net.us", "rs.kat-net.us:443", "play.example.com:6001", "", undefined]) {
    assert.equal(browserRefuses(address), false, String(address));
  }
});

test("a world is asked with a plain GET for JSON, and the answer resolves to what it says", async (t) => {
  const { fetchJson } = await load();
  const heard = [];
  const { url } = await serve(t, http.createServer((request, response) => {
    heard.push({ method: request.method, url: request.url, headers: request.headers });
    // In two parts, with no length given: read to its end.
    response.writeHead(200, { "Content-Type": "application/json" });
    response.write('{"players":3,');
    setTimeout(() => response.end('"bots":1925}'), 20);
  }));
  assert.deepEqual(await fetchJson(`${url}/api/world-status?t=1`), { players: 3, bots: 1925 });
  assert.equal(heard.length, 1);
  const [{ method, url: asked, headers }] = heard;
  // The User-Agent Node's fetch sent (Cloudflare, in front of the master, may turn away a request
  // without one); no compression; a connection of its own, closed after the answer.
  assert.deepEqual([method, asked, headers.accept, headers["user-agent"], headers["accept-encoding"], headers.connection],
    ["GET", "/api/world-status?t=1", "application/json", "node", "identity", "close"]);
});

test("an answer that is not 2xx is an error, a JSON one too", async (t) => {
  const { fetchJson } = await load();
  const { url } = await serve(t, http.createServer((request, response) => {
    response.writeHead(Number(request.url.slice(1)), { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "unknown resource" }));
  }));
  for (const status of [404, 500, 502, 503]) await assert.rejects(fetchJson(`${url}/${status}`), new RegExp(`HTTP ${status}`), String(status));
});

test("a redirect is an error, and where it points is never asked", async (t) => {
  const { fetchJson } = await load();
  const heard = [];
  const { url } = await serve(t, http.createServer((request, response) => {
    heard.push(request.url);
    if (request.url === "/elsewhere") {
      response.writeHead(200, { "Content-Type": "application/json" });
      return response.end("{}");
    }
    response.writeHead(Number(request.url.slice(1)), { Location: "/elsewhere" });
    response.end();
  }));
  for (const status of [301, 302, 303, 307, 308]) await assert.rejects(fetchJson(`${url}/${status}`), new RegExp(`HTTP ${status}`), String(status));
  assert.deepEqual(heard, ["/301", "/302", "/303", "/307", "/308"]);
});

test("a slow answer is given up at the time limit, and its connection is closed", async (t) => {
  const { fetchJson } = await load();
  const closed = [];
  const { url } = await serve(t, http.createServer((request, response) => {
    request.socket.on("close", () => closed.push(request.url));
    // "/silent": no answer at all. "/stalled": the start of one, then nothing.
    if (request.url === "/stalled") {
      response.writeHead(200, { "Content-Type": "application/json", "Content-Length": 100 });
      response.write('{"players":');
    }
  }));
  for (const route of ["/silent", "/stalled"]) {
    const started = Date.now();
    await assert.rejects(fetchJson(`${url}${route}`, 300), /No answer within 300 ms/, route);
    const took = Date.now() - started;
    assert.ok(took >= 290 && took < 2_000, `${route}: given up after ${took} ms`);
    for (let i = 0; i < 40 && !closed.includes(route); i++) await wait(25);
    assert.ok(closed.includes(route), `${route}: its connection is still open`);
  }
});

test("an answer over the size limit is an error, whether it says its size or not; one at the limit is not", async (t) => {
  const { fetchJson, FETCH_MAX_BYTES } = await load();
  assert.equal(FETCH_MAX_BYTES, 1_048_576);
  const closed = [];
  const { url } = await serve(t, http.createServer((request, response) => {
    request.socket.on("close", () => closed.push(request.url));
    response.on("error", () => {});
    if (request.url === "/said") {
      // Says it is too big and sends a little: refused at once, not at the time limit.
      response.writeHead(200, { "Content-Type": "application/json", "Content-Length": FETCH_MAX_BYTES + 1 });
      return response.write("[");
    }
    if (request.url === "/at-the-limit") {
      const body = JSON.stringify("a".repeat(FETCH_MAX_BYTES - 2));
      response.writeHead(200, { "Content-Type": "application/json", "Content-Length": body.length });
      return response.end(body);
    }
    // "/unsaid": no size given, and more than the limit sent, for as long as it is read.
    response.writeHead(200, { "Content-Type": "application/json" });
    const chunk = Buffer.alloc(64 * 1024, "1");
    let sent = 0;
    const pump = () => {
      while (!response.destroyed && sent < 4 * FETCH_MAX_BYTES) {
        sent += chunk.length;
        if (!response.write(chunk)) return response.once("drain", pump);
      }
      if (!response.destroyed) response.end();
    };
    pump();
  }));
  for (const route of ["/said", "/unsaid"]) {
    const started = Date.now();
    await assert.rejects(fetchJson(`${url}${route}`, 10_000), /over 1048576 bytes/, route);
    assert.ok(Date.now() - started < 5_000, `${route}: refused at once`);
    for (let i = 0; i < 40 && !closed.includes(route); i++) await wait(25);
    assert.ok(closed.includes(route), `${route}: its connection is still open`);
  }
  assert.equal((await fetchJson(`${url}/at-the-limit`)).length, FETCH_MAX_BYTES - 2);
});

test("an answer that is not JSON is an error", async (t) => {
  const { fetchJson } = await load();
  const bodies = { "/words": "not json", "/empty": "", "/cut": '{"players":', "/page": "<!doctype html><title>Starting</title>" };
  const { url } = await serve(t, http.createServer((request, response) => {
    if (request.url === "/no-content") {
      response.writeHead(204);
      return response.end();
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(bodies[request.url]);
  }));
  for (const route of [...Object.keys(bodies), "/no-content"]) await assert.rejects(fetchJson(`${url}${route}`), /not JSON/, route);
});

test("an https address is asked over TLS and an http one in the clear; anything else is not asked", async (t) => {
  const { fetchJson } = await load();
  const first = [];
  const { port } = await serve(t, net.createServer((socket) => {
    socket.on("error", () => {});
    socket.once("data", (chunk) => { first.push(chunk[0]); socket.destroy(); });
  }));
  await assert.rejects(fetchJson(`http://127.0.0.1:${port}/api/world-status`, 3_000));
  await assert.rejects(fetchJson(`https://127.0.0.1:${port}/api/world-status`, 3_000));
  assert.deepEqual(first, [0x47, 0x16], "the first byte each sent: the G of GET, then the start of a TLS handshake");
  for (const address of [`ftp://127.0.0.1:${port}/`, `ws://127.0.0.1:${port}/`, "not an address"]) await assert.rejects(fetchJson(address, 3_000), address);
  await wait(100);
  assert.equal(first.length, 2, "nothing else reached it");
});

test("https: a certificate nobody trusts is refused before anything is asked; a trusted one is asked", async (t) => {
  const { fetchJson } = await load();
  const certificate = selfSigned();
  const asked = [];
  const { port } = await serve(t, https.createServer(certificate, (request, response) => {
    asked.push(request.url);
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(STATUS));
  }));
  const url = `https://127.0.0.1:${port}/api/world-status`;
  await assert.rejects(fetchJson(url, 3_000), { code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
  assert.deepEqual(asked, [], "the certificate is checked first");
  // Trusted, as a world's real certificate is: asked over https and answered. Only a Node that can
  // be told to trust one (22.19, 24.5 and later) tries this half.
  if (typeof tls.setDefaultCACertificates !== "function") {
    t.diagnostic("this Node cannot be told to trust a certificate, so the trusted half is not tried");
    return;
  }
  const before = tls.getCACertificates("default");
  tls.setDefaultCACertificates([...before, certificate.cert]);
  try {
    assert.deepEqual(await fetchJson(url, 3_000), STATUS);
  } finally {
    tls.setDefaultCACertificates(before);
  }
  assert.deepEqual(asked, ["/api/world-status"]);
});

test("nothing of a question is left open: a process that asks, and is answered, refused or kept waiting, ends by itself", async (t) => {
  const { url } = await serve(t, http.createServer((request, response) => {
    if (request.url === "/silent") return; // never answers
    if (request.url === "/fine") {
      response.writeHead(200, { "Content-Type": "application/json" });
      return response.end('{"players":1}');
    }
    if (request.url === "/moved") {
      response.writeHead(302, { Location: "/fine" });
      return response.end();
    }
    response.writeHead(500);
    response.end();
  }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "world-status-fetch-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const script = path.join(dir, "ask.mjs");
  fs.writeFileSync(script, `const { fetchJson } = await import(process.argv[2]);
for (const [address, limit] of process.argv.slice(3).map((ask) => ask.split(" "))) {
  console.log(await fetchJson(address, Number(limit)).then((answer) => "answered " + JSON.stringify(answer), (error) => "refused: " + error.message));
}
`);
  // Twenty seconds to answer, but for the one that never does: a time limit left running would
  // keep the process twenty seconds, and a connection left open would keep it for good.
  const started = Date.now();
  const child = spawn(process.execPath, [script, WORLDS, `${url}/fine 20000`, `${url}/broken 20000`, `${url}/moved 20000`, `${url}/silent 300`, `${url}/fine 20000`],
    { stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  const code = await new Promise((resolve) => {
    const give = setTimeout(() => { child.kill(); resolve("still running after 15 s"); }, 15_000);
    child.on("exit", (exit) => { clearTimeout(give); resolve(exit); });
  });
  const took = Date.now() - started;
  assert.equal(code, 0, output);
  assert.deepEqual(output.trim().split(/\r?\n/), ['answered {"players":1}', "refused: HTTP 500", "refused: HTTP 302", "refused: No answer within 300 ms.", 'answered {"players":1}']);
  assert.ok(took < 10_000, `the process took ${took} ms to end: something of a question kept it open`);
});

/** The real front door of `tree`, started as a process; resolves to its address once it listens. */
async function startFront(t, tree, env) {
  const port = await freePort();
  const front = spawn(process.execPath, [path.join(tree, "deploy", "front.mjs")], {
    env: { ...process.env, MASTER_ADMIN: "", MASTER_ONLY: "", WORLDS_MASTER_URL: "", MASTER_PROXY_KEY: "", FRONT_STATIC_PORT: "", FRONT_HEADLESS: "",
      PORT: String(port), HOST: "127.0.0.1", GAME_PORT: String(await freePort()), ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  front.stderr.on("data", (chunk) => { output += chunk; });
  t.after(() => new Promise((resolve) => {
    if (front.exitCode !== null || front.signalCode !== null) return resolve();
    front.once("exit", () => resolve());
    front.kill();
  }));
  await new Promise((resolve, reject) => {
    const give = setTimeout(() => reject(new Error(`the front door did not start: ${output}`)), 20_000);
    front.stdout.on("data", (chunk) => { output += chunk; if (String(chunk).includes("[front] http")) { clearTimeout(give); resolve(); } });
    front.on("exit", (code) => { clearTimeout(give); reject(new Error(`the front door stopped (exit ${code}): ${output}`)); });
  });
  return `http://127.0.0.1:${port}`;
}

test("the master's landing list shows a world at such a port as online, with its location (world 5's case)", async (t) => {
  let world = { taken: "not tried" };
  for (const port of [6000, ...OTHER_BAD_PORTS]) if (!(world = await worldAt(t, port)).taken) break;
  if (world.taken) {
    t.skip("no port that Node's fetch refuses is free on this machine");
    return;
  }
  t.diagnostic(`world 5's stand-in is at port ${world.port}`);
  const tree = fs.mkdtempSync(path.join(os.tmpdir(), "world-status-front-"));
  t.after(() => fs.rmSync(tree, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));
  fs.cpSync(path.join(project, "deploy"), path.join(tree, "deploy"), { recursive: true });
  fs.mkdirSync(path.join(tree, "server", "data", "saves", "master"), { recursive: true });
  // As the admin page keeps world 5: made on the panel, played through the master, its location corrected.
  fs.writeFileSync(path.join(tree, "server", "data", "saves", "master", "master-worlds.json"), JSON.stringify({ default: "", accountsReset: "", worlds: [
    { id: "5", name: "5 - Kat-Net - UK", world: "5", address: `127.0.0.1:${world.port}`, secure: false, description: "United Kingdom", listed: true, headless: true, location: "United Kingdom" },
  ] }));
  const front = await startFront(t, tree, { MASTER_ADMIN: "1", MASTER_ONLY: "1", FRONT_STATIC_PORT: String(await freePort()), FRONT_MASTER_PORT: String(await freePort()) });
  const answer = await fetch(`${front}/worlds.json`, { signal: AbortSignal.timeout(10_000) });
  assert.equal(answer.status, 200);
  assert.deepEqual((await answer.json()).worlds, [{ id: "5", name: "5 - Kat-Net - UK", description: "United Kingdom", here: false, location: "United Kingdom",
    home: "/play", play: "/play", hiscores: "/hiscores", online: true, players: 0, bots: 125, experienceRate: 10, default: true }]);
  assert.equal(world.heard.at(-1).url, "/api/world-status", "the front door asked the world itself");
});

// fetchJson refused world 5's port, so the admin page never found it answering https there. Now
// that it can, a world at such a port must still not be moved to its own address: listed there,
// every browser would refuse to connect to it.
test("a world made on the panel is moved to its own https address when it answers there, but never at a port browsers refuse", async (t) => {
  const certificate = selfSigned();
  const answer = (request, response) => {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(STATUS));
  };
  let refused = null;
  for (const port of [6000, ...OTHER_BAD_PORTS]) {
    if (await answersAlready(port)) continue;
    try {
      refused = await serve(t, https.createServer(certificate, answer), port);
      break;
    } catch {}
  }
  if (!refused) {
    t.skip("no port that browsers refuse is free on this machine");
    return;
  }
  const ordinary = await serve(t, https.createServer(certificate, answer));
  // The parked game port of a master with no world of its own (deploy/master/parked.mjs).
  const parked = await serve(t, http.createServer((request, response) => { response.writeHead(503); response.end(); }));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "world-status-https-"));
  let admin = null;
  // The process first: it holds its files open (on Windows they cannot be removed until it is gone).
  t.after(async () => {
    if (admin && admin.exitCode === null && admin.signalCode === null) {
      const gone = new Promise((resolve) => admin.once("exit", resolve));
      admin.kill();
      await gone;
    }
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  });
  // The admin process trusts the worlds' certificate, as it does a node's real one.
  fs.writeFileSync(path.join(dir, "trusted.pem"), certificate.cert);
  fs.cpSync(path.join(project, "deploy"), path.join(dir, "deploy"), { recursive: true });
  const saves = path.join(dir, "server", "data", "saves", "master");
  fs.mkdirSync(saves, { recursive: true });
  const made = (id, port) => ({ id, name: `World ${id}`, world: id, address: `127.0.0.1:${port}`, secure: false, description: "", listed: true, headless: true, location: "",
    panel: { serverId: Number(id), identifier: `w${id}`, nodeId: 1, allocationId: Number(id) } });
  fs.writeFileSync(path.join(saves, "master-worlds.json"), JSON.stringify({ default: "", accountsReset: "", worlds: [made("5", refused.port), made("4", ordinary.port)] }));

  const port = await freePort();
  const password = "a-long-admin-password";
  admin = spawn(process.execPath, [path.join(dir, "deploy", "master", "server.mjs")], {
    env: { ...process.env, MASTER_PORT: String(port), GAME_PORT: String(parked.port), MASTER_ADMIN_PASSWORD: password, MASTER_PUBLIC_URL: "", MASTER_ONLY: "1", WORLDS_FILE: "",
      PTERO_URL: "", PTERO_APP_KEY: "", PTERO_CLIENT_KEY: "", NODE_EXTRA_CA_CERTS: path.join(dir, "trusted.pem") },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  admin.stderr.on("data", (chunk) => { output += chunk; });
  await new Promise((resolve, reject) => {
    const give = setTimeout(() => reject(new Error(`the admin page did not start: ${output}`)), 20_000);
    admin.stdout.on("data", (chunk) => { output += chunk; if (output.includes("[master] the admin page is on")) { clearTimeout(give); resolve(); } });
    admin.on("exit", (code) => { clearTimeout(give); reject(new Error(`the admin page stopped (exit ${code}): ${output}`)); });
  });

  const base = `http://127.0.0.1:${port}/admin/api`;
  const login = await fetch(`${base}/login`, { method: "POST", headers: { "x-tsps-admin": "1", "content-type": "application/json" }, body: JSON.stringify({ password }) });
  assert.equal(login.status, 200, output);
  const state = await (await fetch(`${base}/state`, { headers: { cookie: login.headers.get("set-cookie").split(";")[0] } })).json();
  assert.deepEqual(state.worlds.map((world) => [world.id, world.secure]), [["5", false], ["4", true]], "only the world at an ordinary port is moved");
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(saves, "master-worlds.json"), "utf8")).worlds.map((world) => [world.id, world.secure]), [["5", false], ["4", true]]);
});
