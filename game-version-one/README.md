# Game version one

Full-screen mobile third-person scene. Move with the right stick, hold the left button to cast, and read the speech bubble above your character. Level one is one puzzle in Mira Vale's storeroom:

1. Mira's wall lamps have died. **Lumos** lights the room.
2. Mira dragged her traveling trunk against the door when the lamps went out. **Wingardium Leviosa** lifts it aside.
3. Mira locked the storeroom from inside. **Alohomora** opens that lock so she can leave.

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

1. On a phone, open the page full screen. Move with the right stick. Hold **Hold to cast** on the left to start listening, then release to stop. Stick left and right turn the character the same way.
2. After a cast, a bubble above your character shows the raw heard text beside the matched spell. If nothing matches, the bubble still shows what was heard and says that no spell matched.
3. Cast Lumos, then Wingardium Leviosa, then Alohomora. A later matched spell such as Stupefy stuns you. An unmatched phrase does nothing to the lock.

Open 3D models and licenses are listed in `public/models/ASSETS.md`.

The ten spells are the same set used by voice training. Recognition uses the shared matching library and `data/trained-variants.json`.
