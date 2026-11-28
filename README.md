# melody-in-frame-01-night-hall
[![make.fun · u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![rank](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/sandytaztaz-hue/melody-in-frame-01-night-hall/rank.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![reward](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/sandytaztaz-hue/melody-in-frame-01-night-hall/reward.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

A night in the concert hall: Melody No. 512 played live under one spotlight — eight glowing notes rise from the piano while the room holds its breath.

Instead of another flat concert-program card, this entry is a scene: a dark hall at night, seen from the back of the room, at the exact second the melody is played. A giant glowing gold 512 hangs above the stage like a marquee, two spotlights angle down from the ceiling, and a grand piano in silhouette plays the melody out as a ribbon of golden light — five straight glowing staff lines carrying eight golden orbs. The third note (E5, the only quarter note) burns larger with a glowing ring around it; the first note (A5) sits on its own short ledger dash above the staff and the last (D4) just below it. Every note is labelled directly beneath it with its name and its beat, and below the stage a hushed audience watches — one leaning forward, hands raised, one phone screen glowing. The footer reads SYMPHONY PRELUDE · BNB CHAIN.

The image is drawn entirely in code: `main.ts` (Node 22, standard library only) implements its own PNG encoder and its own letterforms, with no external packages, no network, no font files and no image libraries. The output is deterministic — run it twice and the two PNGs are byte-identical.

## Run it

Requires Node 22.

```sh
node main.ts
```

This writes `entry.png` (1024×1024, PNG) to the directory in `MAKEFUN_OUTPUT_DIR` when that variable is set, otherwise to `/output`.
