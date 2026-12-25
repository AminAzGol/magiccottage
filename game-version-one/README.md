# Game version one

Full-screen mobile third-person scene. Move with the right stick, hold the left button to cast, and read the speech bubble above your character.

Lantern Watch opens in Mira Vale's storeroom, then walks the mini levels in story order:

1. **Mira Vale's storeroom.** Lumos lights the dead lamps. Wingardium Leviosa lifts the trunk. Alohomora opens the lock Mira sealed. Walk through the open door to the orchard.
2. **Nessa Quill's orchard.** Lumos lights the pear tree. Accio calls the tower key down if you face the key. A pear, a glove, or a tile can also be summoned. Carry the key to Nessa and she opens the gate.
3. **Bram Hollow's briar gate.** Lumos finds the latch. Diffindo cuts each briar knot. Diffindo on the gate does nothing useful. Bram opens the gate.
4. **Ellis Ward's practice yard.** Stupefy sits the dummy down. Expelliarmus takes Ellis's wand from the knot-imp. Return the wand and Ellis opens the way to the annex.
5. **Ivo Marsh's charm annex.** Lumos lights the room. Finite Incantatem ends the stuck charm. Ivo opens the inner door.

A matched spell that does not belong in the current room is a wrong-spell penalty: the puzzle stays as it is and you are stunned for a few seconds. An unmatched phrase does nothing.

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
3. Face the thing you mean to change. Walk to a dropped key or wand to pick it up, then walk to the speaker to hand it over.
4. When a room is solved, walk through the open door or gate to the next mini level.

Open 3D models and licenses are listed in `public/models/ASSETS.md`.

The ten spells are the same set used by voice training. Recognition uses the shared matching library and `data/trained-variants.json`.
