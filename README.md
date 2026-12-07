![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/levialavender/best-soccer-game/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/levialavender/best-soccer-game/reward.svg)

[Make the best soccer game on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Floodlight Five

**Floodlight Five** is an original 5v5 arcade night-stadium soccer game built in pure ES modules and HTML5 2D Canvas with procedural Web Audio sound and zero network dependencies.

## Features
- **Night Stadium Atmosphere**: 4 corner floodlight towers with light beams, LED perimeter boards, mowed striped turf with regulation markings, corner flags, and a reactive ~420-spectator crowd that stands and cheers when goals are scored.
- **5v5 Tactical Arcade Gameplay**: **SOLARIS FC** (crimson & gold) vs **NEBULA UTD** (cobalt & cyan) with role-aware AI teammates, pressing defenders, and diving goalkeepers.
- **3D Ball Physics**: Lofted shots, Magnus curve, turf bounces, post & crossbar rebounds, and spring-rippling goal nets.
- **2-Minute Match Flow**: Always-visible broadcast scoreboard and countdown clock, kickoff resets after goals, set-piece restarts, and a Full-Time summary screen with match statistics and a **Play Again** button.

## Controls
- **Move**: `WASD` or `Arrow Keys`
- **Sprint**: Hold `Shift` (uses stamina, recovers while jogging/idle)
- **Pass / Switch Defender**: `X`, `S` (tap or with Arrow keys), `Right-Click`, or quick `Left-Click`
- **Lofted Through-Pass**: `E` or `Q`
- **Shoot / Tackle**: Hold and release `Space` or `Left-Click` (aimed with mouse cursor or facing direction)
- **Pause / Mute**: `P` or `Escape` to pause, `M` to mute sound

## Running Locally
```bash
node serve.ts
```
Then open `http://localhost:8080` in desktop Chrome.

## Building Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
