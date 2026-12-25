# Voice training

Standalone app for building and maintaining the spell variant index. This is not a game, and it is not a later release of the game.

Use it to select a spell, capture a batch of spoken variants, review and remove batch items, then Save to the shared trained index.

## Run

Needs Node 22.

```bash
cd voice-training
npm install
npm start
```

Open [http://localhost:8787](http://localhost:8787).

The microphone works on `localhost` or HTTPS.

Optional: set `PORT` to change the listen port. Default is `8787`. The server binds to `127.0.0.1` by default.

## Deepgram key

The Node server reads `DEEPGRAM_API_KEY` from the environment or from a gitignored `.env` in this folder. The browser never receives the key.

If `voice-training/.env` is missing, the server also checks the project-root `.env`.

On startup the server prints either `Deepgram key loaded from the environment.` or `No DEEPGRAM_API_KEY set.` It never prints the key value.

## Train

1. Select the target spell from the list.
2. Hold the button and say a variant. The Deepgram transcript is added to the on-screen batch. It is not stored yet.
3. Repeat hold-to-speak for as many variants as you want. The chosen spell stays selected.
4. Review the batch and remove any bad entry.
5. Click **Save** to write the remaining batched variants for that spell.
6. Review **Stored variants**. Use **Remove** on a trained mapping if it is wrong. Built-in seeds stay.

Trained mappings are saved in gitignored `data/trained-variants.json` at the project root. Game version one reads the same file.

## Tests

```bash
npm test
```
