# NEON SWARM: OVERDRIVE

2D Top-Down Action Roguelike Survival game built with HTML5 Canvas, CSS3, and modular Vanilla JavaScript (ES6 Modules) — zero external asset dependencies (all graphics, particles, and Web Audio SFX are procedurally generated).

## Features
- **4 Playable Heroes:** Vanguard, Voltweaver, Pyromancer, Cyber-Ninja
- **6 Active Weapons (Lv 1–5) + 6 Passives + 6 Tier-6 Evolutions**
- **6 Enemy Archetypes + Mini-Bosses (02:00–08:00) + Omega Core Overlord (10:00)**
- **3 Stages:** Neon Grid Sector, Reactor Core (hazards), Void Abyss (hardcore)
- **Meta-Progression (`localStorage`):** Permanent Armory Shop, Bestiary, High Scores, and per-weapon damage summary

## Run Locally
```bash
node tools/dev-server.mjs 4173
```
Then open `http://127.0.0.1:4173` in your browser.

## Headless Smoke Test
```bash
node tools/smoke-test.mjs
```
