# NEON SWARM: OVERDRIVE — Auto-Checkpoint & Arsitektur

## Peta Struktur Folder & File
- `tools/` — Alat bantu hasil ekstraksi `HKUDS/Game-Anything` (`tools/cli/`, `tools/scripts/`, `tools/AGENTS-ga.md`) + `tools/dev-server.mjs` (server lokal ES6).
- `skills/`, `.agent/skills/`, `.opencode/skills/` — 36 skill Game-Anything (`ga-game-design`, `ga-camera-feel`, `ga-input-controls`, `ga-economy-balance`, `ga-audio`, `ga-art-direction`, `ga-qa`, `ga-ux-flow`, dll.).
- `index.html` — Struktur halaman utama, Canvas, HUD, joystick virtual, dan modal menu.
- `style.css` — Tema cyberpunk neon gelap, glassmorphism, animasi kartu, responsif sentuh.
- `src/config.js` — Data 4 Hero, 6 Senjata Aktif (Lv 1–5), 6 Pasif (Lv 1–5), 6 Evolusi Tier-6, 6 Tipe Musuh + Boss, 3 Arena, 8 Upgrade Armory.
- `src/audio.js` — Synthesizer audio prosedural Web Audio API (tanpa aset eksternal).
- `src/state.js` — State game, penyimpanan `localStorage` (`neon_swarm_overdrive_v1`), kalkulasi statistik.
- `src/player.js` — Gerak pemain (WASD/Panah + joystick sentuh), Dash + i-frames, hit-flash, indikator arah serangan.
- `src/enemies.js` — Wave Director 10 menit, 6 AI musuh, Mini-Boss (2/4/6/8m), Omega Core Overlord (10m), Supply Beacon.
- `src/weapons.js` — 6 senjata aktif, proyektil, bilah putar, petir berantai, aura panas, misil pelacak, evolusi Tier-6, tabrakan.
- `src/items.js` — Kristal XP bertingkat, Koin Emas, Nano-Heal, Magnet Vakum, Bom EMP, Peti Evolusi.
- `src/particles.js` — Efek neon glow, hit-stop, screen shake, partikel ledakan, afterimage dash, angka damage melayang.
- `src/ui.js` — Pengendali DOM untuk semua menu, draft 3 kartu + reroll, peti, statistik pause, dan ringkasan ronde.
- `src/main.js` — Game loop `requestAnimationFrame` delta-time, kamera grid tak terbatas, zona bahaya, orkestrasi modul.

## Skema Data Utama
- **Meta Save (`localStorage` key: `neon_swarm_overdrive_v1`)**:
  `{ gold, unlockedHeroes[], unlockedStages[], armory: { [id]: rank }, bestiary: { [enemyId]: kills }, highScores: { [stageId]: { bestTime, wins, bestKills } }, settings: { volume, muted } }`
- **Run State**:
  `{ active, paused, over, victory, heroId, stageId, time, level, xp, xpToNext, goldEarned, kills, rerollsLeft, banishesLeft, banishedIds, weapons[], passives[], stats, chestQueue[] }`

## Daftar Milestone
- [x] **Milestone 0 (Impor Tools & Skills):** Clone `HKUDS/Game-Anything`, ekstrak ke `./tools/`, `./skills/`, `./.agent/skills/`, `./.opencode/skills/`, buat `tools/dev-server.mjs`, hapus `_temp_game_anything`.
- [x] **Milestone 1 (Fondasi & Audio):** Finalisasi `index.html`, `style.css`, `src/config.js` (Vanguard +15% HP & +2 Armor, komentar Bahasa Indonesia), dan `src/audio.js`.
- [x] **Milestone 2 (Core Loop, Player & Verifikasi Visual 1):** Bangun `src/state.js`, `src/player.js`, `src/particles.js`, `src/main.js`; sintaks ES6 terverifikasi (`node --check`) dan server lokal aktif di `http://127.0.0.1:4173`.
- [x] **Milestone 3 (Senjata, Evolusi & Mekanik Pertarungan):** Bangun `src/weapons.js` (6 senjata Lv 1–5, 6 pasif, 6 evolusi Tier-6, collision & perisai depan Shield-Bearer).
- [x] **Milestone 4 (Musuh, Wave Director & Item Drop):** Bangun `src/enemies.js` & `src/items.js` (6 AI musuh, Mini-Boss, Overlord, Supply Beacon, XP/Magnet/EMP/Chest).
- [x] **Milestone 5 (UI Lengkap, Draft, Armory & Verifikasi Visual 2):** Bangun `src/ui.js` (Main Menu, Deploy Hero/Stage, Armory Shop, Bestiary, Level-Up Draft 3 Kartu + Reroll/Banish, Modal Chest, Pause Stats, Ringkasan Ronde).
- [x] **Milestone 6 (Integrasi Akhir, Uji Coba & Polish):** Seluruh modul terhubung di `src/main.js`, sintaks ES6 lulus `node --check`, simulasi headless lulus `tools/smoke-test.mjs`, dan server lokal berjalan di `http://127.0.0.1:4173`.
