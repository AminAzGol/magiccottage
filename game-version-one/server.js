"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { WebSocketServer, WebSocket } = require("ws");
const { SPELLS, matchSpell } = require("../spell-matching/spells");

loadEnvFile(path.join(__dirname, ".env"));
loadEnvFile(path.join(__dirname, "..", ".env"));

const PORT = Number(process.env.PORT) || 8788;
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");
const SPELLS_JS = path.join(__dirname, "..", "spell-matching", "spells.js");
const PUZZLE_JS = path.join(__dirname, "puzzle.js");
const { LEVEL_SPELLS, ROOM_SPELLS } = require("./puzzle");
const MISSING_KEY_MESSAGE =
  "Live recognition needs the Deepgram API key. Set DEEPGRAM_API_KEY on the server, then restart. Typed spells still work.";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".obj": "text/plain; charset=utf-8",
  ".mtl": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".webmanifest": "application/manifest+json",
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const name = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[name] === undefined) process.env[name] = value;
  }
}

function deepgramKey() {
  const key = String(process.env.DEEPGRAM_API_KEY || "").trim();
  return key || null;
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

function safePublicPath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const relative = decoded === "/" ? "/index.html" : decoded;
  const resolved = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!resolved.startsWith(PUBLIC_DIR)) return null;
  return resolved;
}

function serveStatic(req, res) {
  const urlPath = (req.url || "/").split("?")[0];
  if (path.basename(urlPath) === ".env" || urlPath.includes(".env")) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const filePath =
    urlPath === "/spells.js"
      ? SPELLS_JS
      : urlPath === "/puzzle.js"
        ? PUZZLE_JS
        : safePublicPath(req.url || "/");
  if (!filePath) {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(err.code === "ENOENT" ? 404 : 500);
      res.end(err.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  });
}

function deepgramListenUrl(sampleRate) {
  const params = new URLSearchParams();
  params.set("model", "nova-3");
  params.set("language", "en");
  params.set("encoding", "linear16");
  params.set("sample_rate", String(sampleRate));
  params.set("channels", "1");
  params.set("interim_results", "true");
  params.set("punctuate", "true");
  params.set("smart_format", "true");
  params.set("endpointing", "300");
  for (const spell of SPELLS) {
    params.append("keyterm", spell);
  }
  return `wss://api.deepgram.com/v1/listen?${params.toString()}`;
}

function parseSampleRate(value) {
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate < 8000 || rate > 48000) return 16000;
  return Math.round(rate);
}

function attachCastSocket(client) {
  const key = deepgramKey();
  let upstream = null;
  let closed = false;
  let finals = [];
  let latest = "";
  let started = false;

  function send(payload) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(payload));
    }
  }

  function finishAndClose(reason) {
    if (closed) return;
    closed = true;
    const transcript = (finals.join(" ") || latest).trim();
    const matched = matchSpell(transcript);
    send({
      type: "result",
      transcript,
      spell: matched.spell,
      matched: Boolean(matched.spell),
      mode: "cast",
      reason: reason || null,
    });
    try {
      client.close();
    } catch {
      /* already closing */
    }
  }

  if (!key) {
    send({ type: "missing_key", message: MISSING_KEY_MESSAGE });
    finishAndClose("missing_key");
    return;
  }

  client.on("message", (data, isBinary) => {
    if (closed) return;

    if (!isBinary) {
      let msg;
      try {
        msg = JSON.parse(String(data));
      } catch {
        send({ type: "error", message: "Could not read a control message." });
        return;
      }

      if (msg.type === "start" && !started) {
        started = true;
        const sampleRate = parseSampleRate(msg.sampleRate);
        upstream = new WebSocket(deepgramListenUrl(sampleRate), {
          headers: { Authorization: `Token ${key}` },
        });

        upstream.on("open", () => {
          send({ type: "ready" });
        });

        upstream.on("message", (raw) => {
          let event;
          try {
            event = JSON.parse(String(raw));
          } catch {
            return;
          }
          if (event.type === "Results") {
            const text =
              event.channel &&
              event.channel.alternatives &&
              event.channel.alternatives[0] &&
              event.channel.alternatives[0].transcript
                ? event.channel.alternatives[0].transcript
                : "";
            if (event.is_final) {
              if (text) finals.push(text);
              latest = finals.join(" ");
            } else if (text) {
              latest = [...finals, text].join(" ");
            }
            const preview = matchSpell(latest);
            send({
              type: "transcript",
              transcript: latest,
              isFinal: Boolean(event.is_final),
              spell: preview.spell,
            });
          } else if (event.type === "Metadata") {
            finishAndClose("stream_closed");
          }
        });

        upstream.on("error", () => {
          send({
            type: "error",
            message: "Deepgram connection failed. Typed spells still work.",
          });
          finishAndClose("upstream_error");
        });

        upstream.on("close", () => {
          finishAndClose("upstream_closed");
        });
        return;
      }

      if (msg.type === "stop") {
        if (upstream && upstream.readyState === WebSocket.OPEN) {
          upstream.send(JSON.stringify({ type: "CloseStream" }));
        } else {
          finishAndClose("stopped");
        }
      }
      return;
    }

    if (upstream && upstream.readyState === WebSocket.OPEN) {
      upstream.send(data, { binary: true });
    }
  });

  client.on("close", () => {
    closed = true;
    if (upstream && upstream.readyState === WebSocket.OPEN) {
      try {
        upstream.send(JSON.stringify({ type: "CloseStream" }));
      } catch {
        /* ignore */
      }
      upstream.close();
    }
  });
}

const server = http.createServer((req, res) => {
  const url = req.url || "/";
  if (req.method === "GET" && url.startsWith("/api/status")) {
    const hasKey = Boolean(deepgramKey());
    sendJson(res, 200, {
      app: "game-version-one",
      liveRecognition: hasKey,
      message: hasKey ? "Live recognition is ready." : MISSING_KEY_MESSAGE,
      spells: SPELLS,
      levelSpells: LEVEL_SPELLS,
      roomSpells: ROOM_SPELLS,
      unlockSpell: "Alohomora",
    });
    return;
  }
  if (req.method === "GET" && url.startsWith("/api/match")) {
    const query = new URL(url, "http://localhost").searchParams.get("q") || "";
    const matched = matchSpell(query);
    sendJson(res, 200, {
      transcript: query,
      spell: matched.spell,
      matched: Boolean(matched.spell),
    });
    return;
  }
  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }
  res.writeHead(405);
  res.end("Method not allowed");
});

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const pathname = (req.url || "").split("?")[0];
  if (pathname !== "/ws/cast") {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (client) => {
    attachCastSocket(client);
  });
});

server.listen(PORT, HOST, () => {
  const keyState = deepgramKey()
    ? "Deepgram key loaded from the environment."
    : "No DEEPGRAM_API_KEY set. The page will run; live recognition needs the key.";
  console.log(`Game version one: http://${HOST}:${PORT}`);
  console.log(keyState);
  console.log("Microphone capture needs localhost or HTTPS.");
});
