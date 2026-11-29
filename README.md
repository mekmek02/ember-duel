# Ember Duel — a two-player fighting game

KORA (crimson ember brawler) vs VEXA (teal storm striker) on the Lantern Bridge.
Best of 3 rounds, 60 seconds a round. First to 2 round wins takes the match.

## Controls

| | Move | Jump | Block | Jab | Heavy | Special bolt |
|---|---|---|---|---|---|---|
| **KORA (P1)** | A / D | W | S | F | G | H |
| **VEXA (P2)** | ← / → | ↑ | ↓ | , | . | / |

P pause, M mute, Space start / rematch, click also starts.

## Rules

- Jab is quick and short; heavy is slow, long and hard; the bolt crosses the whole
  stage but costs half a meter bar.
- Blocking stops all but 1 chip damage. Landing hits builds meter.
- A round ends by KO or when the clock hits zero (higher health wins the round).

## Play

Serve it locally with `node serve.ts`, then open http://localhost:8080.
No build step, no network: every file the game loads sits under `game/`, and all
sound is synthesized with WebAudio.

## Screenshots

Staged by `game/src/shots.js` and captured in a desktop browser:

1. `1-title.jpg` — the title screen (`?shot=title`)
2. `2-clash.jpg` — a mid-fight exchange with a heavy kick landing (`?shot=clash`)
3. `3-bolt.jpg` — KORA's ember bolt in flight (`?shot=bolt`)
4. `4-ko.jpg` — the round-ending KO (`?shot=ko`)

## Hand in

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
