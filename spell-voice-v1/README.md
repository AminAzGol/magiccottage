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

Live recognition reads `DEEPGRAM_API_KEY` from the environment. Do not put the key in the page, and do not commit it.

```bash
export DEEPGRAM_API_KEY=your_key_here
npm start
```

Or copy `.env.example` to `.env` and set the key there. `.env` is gitignored.

If no key is set, the page and server still run. The page says that live recognition needs the key. Typed matching still works.

The browser never talks to Deepgram. While the cast button is held, the page streams microphone audio to this server. The server proxies that audio to Deepgram Nova-3 with the ten spell names as keyterms, then returns the transcript. The key is not sent to the browser.

## Cast

1. Hold **Hold to cast**.
2. Say one spell name.
3. Release.

The page shows the raw transcript and the matched spell, or a clear no-match. If the microphone is denied, type the spell in the fallback field.

## Tests

```bash
npm test
```
