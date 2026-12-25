# Spell voice v1

Minimal hold-to-cast spell recognition page. Plain HTML and JavaScript, with a small Node server. The Deepgram API key stays on the server. This folder is separate from the Magic Cottage shop and admin.

## Run

Needs Node 22.

```bash
cd spell-voice-v1
npm install
npm start
```

Open [http://localhost:8787](http://localhost:8787).

The microphone works on `localhost` or HTTPS. A phone cannot use the microphone on a plain `http://192.168…` address. For a phone on the same network, put this server behind HTTPS (a reverse proxy or a tunnel that terminates TLS) and open that HTTPS URL.

Optional: set `PORT` to change the listen port. The server binds to `127.0.0.1` by default. Set `HOST=0.0.0.0` only when you intend to accept connections from other devices.

## Deepgram key

The Node server reads the Deepgram key only from the environment variable **`DEEPGRAM_API_KEY`**. Do not hardcode a key. Do not put a key in HTML, JavaScript, or any committed file.

### Where to set it

Use either place. If both are set, the process environment wins over the `.env` file.

**1. Gitignored `.env` file in this folder**

```bash
cd spell-voice-v1
cp .env.example .env
```

Edit `spell-voice-v1/.env` and set:

```bash
DEEPGRAM_API_KEY=your_key_here
```

`spell-voice-v1/.env` is gitignored by this folder’s `.gitignore` and by the repository `.gitignore`. Do not commit `.env`.

**2. Server environment**

```bash
cd spell-voice-v1
export DEEPGRAM_API_KEY=your_key_here
npm start
```

Replace `your_key_here` with the real key only on the machine that runs the server. Do not paste the key into chat, the page, or a commit.

### How to restart

The server reads `DEEPGRAM_API_KEY` only at startup. After you add or change the key, stop the running process and start it again:

1. In the terminal that is running the server, press `Ctrl+C`.
2. Start it again:

```bash
cd spell-voice-v1
npm start
```

On startup the server prints either `Deepgram key loaded from the environment.` or `No DEEPGRAM_API_KEY set.` It never prints the key value.

If no key is set, the page and server still run. The page says that live recognition needs the key. Typed matching still works.

### The page never receives the key

The browser never talks to Deepgram and never receives `DEEPGRAM_API_KEY`. While the cast button is held, the page streams microphone audio to this Node server. The server proxies that audio to Deepgram Nova-3 with the ten spell names as keyterms, then returns the transcript.

`GET /api/status` tells the page only whether live recognition is available. It does not return the key. There is no token or config endpoint that sends the key to the browser.

## Cast

1. Hold **Hold to cast**.
2. Say one spell name.
3. Release.

The page shows the raw transcript and the matched spell, or a clear no-match. If the microphone is denied, type the spell in the fallback field.

## Tests

```bash
npm test
```
