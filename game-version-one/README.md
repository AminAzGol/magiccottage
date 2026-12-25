# Game version one

Playable one-room scene. Hold to cast a spell. Level one is one puzzle with three obstacles:

1. The room is dark. **Lumos** lights the wand.
2. A heavy crate blocks the door. **Wingardium Leviosa** lifts it aside.
3. The door is locked. **Alohomora** opens it.

A matched spell from a later level is a wrong-spell penalty: the lock stays shut and you are stunned for a few seconds. An unmatched phrase does nothing to the lock.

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

1. Hold **Hold to cast**, say a spell name, then release. Or type a spell in the fallback field.
2. Cast Lumos, then Wingardium Leviosa, then Alohomora.
3. A later matched spell such as Stupefy stuns you. An unmatched phrase does nothing to the lock.

The ten spells are the same set used by voice training. Recognition uses the shared matching library and `data/trained-variants.json`.
