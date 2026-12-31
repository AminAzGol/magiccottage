# Game version one

Playable one-room scene. Hold to cast a spell. The locked door opens for **Alohomora**. Any other matched spell is a wrong-spell penalty: the door stays shut and you are stunned for a few seconds.

This app reads the trained variant index. It has no training UI and no training save flow. Voice training is a separate app.

## Run

Needs Node 22.

```bash
cd game-version-one
npm install
npm start
```

Open [http://localhost:8788](http://localhost:8788).

The microphone works on `localhost` or HTTPS.

Optional: set `PORT` to change the listen port. Default is `8788`. The server binds to `127.0.0.1` by default.

## Deepgram key

The Node server reads `DEEPGRAM_API_KEY` from the environment or from a gitignored `.env` in this folder. The browser never receives the key.

If `game-version-one/.env` is missing, the server also checks the project-root `.env`.

On startup the server prints either `Deepgram key loaded from the environment.` or `No DEEPGRAM_API_KEY set.` It never prints the key value.

Typed spells still work if the microphone is denied.

## Play

1. Face the locked door.
2. Hold **Hold to cast**, say one of the ten spell names, then release.
3. Alohomora opens the lock. A different matched spell stuns you. An unmatched phrase does nothing to the lock.

The ten spells are the same set used by voice training. Recognition uses the shared matching library and `data/trained-variants.json`.
