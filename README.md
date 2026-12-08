# Night Striker

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/jack777-max/night-striker-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/jack777-max/night-striker-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5v5 soccer game under the floodlights, built for the
[make.fun bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
"Make the best soccer game". Ember FC (red) takes on Azure FC (blue) in a
two-minute match that plays as a full 90 minutes on the clock.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network
requests, no files outside `game/`.

| Key | Action |
| --- | --- |
| WASD / arrows | Move (auto-switches to the Ember player nearest the ball) |
| X | Pass to the teammate best aligned with your run |
| Space (hold, release) | Shoot, with a power meter; aim the far or near post with up/down |
| Click | Shoot toward the cursor |
| Shift | Sprint (drains stamina, shown under your player) |
| P | Pause |
| Enter | Kick off / play again |

## What is in the game

- A night stadium: floodlight glow, striped pitch, full markings (penalty boxes,
  arcs, centre circle, corner arcs), two goals with nets, and a 520-strong crowd
  that sways and leaps to its feet when a goal goes in.
- Real match flow: kick-off, goals with a GOAL! banner, confetti and a crowd
  roar, kick-off to the conceding side, and a full-time whistle with the final
  score and every goalscorer listed.
- Depth: passing with a lead, charged shots that lift and dip (watch the ball's
  shadow), sprint stamina, shoulder-to-shoulder tackling that pops the ball
  loose, and an AI that presses, holds its shape, makes forward runs, and has
  its goalkeeper dive across the line at hard shots.
- Sound, all synthesised with WebAudio: whistle, boot thump, pass tick, crowd
  murmur that rises with the excitement, and a full cheer on a goal.

## Source layout

One job per file, named for what it does:

- `game/src/main.js` — boot, the fixed-step loop, screens, shot charging
- `game/src/config.js` — every tuning number, colour and team fact
- `game/src/world.js` — rules and state: ball physics, goals, kick-offs, stamina, tackling
- `game/src/ai.js` — team AI and the diving goalkeeper
- `game/src/render.js` — the stadium, crowd, players, ball, scoreboard and overlays
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — the deterministic `?shot=start|play|goal|end` screenshot scenes
- `game/src/random.js` — the seeded random generator

Screenshots live in `screenshots/` (cover first): title, mid-match at 63:00 with
Ember 1-0 up, the GOAL! moment at 2-0, and full time at 2-1.

## License

MIT. See [LICENSE](LICENSE).
