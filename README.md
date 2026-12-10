# Gravity Wrestling Arena (3D WebGL + Multiplayer)

A 3D WebGL pro-wrestling arena game built with **Three.js**, **HTML5 Canvas HUD**, **Web Audio SFX**, and an **authoritative Node.js + WebSocket multiplayer server**.

## Features
- **3 Game Modes**: VS CPU (3 AI tiers), Local 2P (same keyboard), and Online Multiplayer (Quick Match or 4-letter Room Code + invite link).
- **10 Photo-Mapped 3D Superstars**: The Undertaker, Kane, Roman Reigns, Brock Lesnar, Braun Strowman, John Cena, Randy Orton, The Rock, Seth Rollins, and Rey Mysterio.
- **Match Length Options**: Standard, Championship (Long Main Event), and Iron Man (Epic Marathon) with Second Wind comebacks.
- **Full Wrestling Moveset**: 3-hit combos, running clotheslines, rope springboards, timed parry reversals, collar-and-elbow lockups, Irish whips into flexing 3D ropes, multi-phase Signatures & Finishers (Tombstone, F-5, Spear, Chokeslam, German Suplex, RKO), top-rope dives, ground elbow drops, submission holds, and 1-2-3 pinfalls.

## Run Locally
```bash
npm install
npm start
# Open http://localhost:3080
```

## Deploy Live (Full Online Multiplayer)
Because Online Multiplayer uses real-time WebSockets (`server.js`), deploy the Node.js server to any WebSocket-capable host (Render, Railway, Fly.io):
1. Push this repo to GitHub (`main` branch).
2. On **Render**, click **New + -> Blueprint** (or **Web Service**) and select your GitHub repository — `render.yaml` is already configured (`npm install` / `npm start`, health check `/api/health`).
3. Share your live Render `https://...onrender.com` link with friends to play Online Multiplayer!

## GitHub Pages (Static Solo & Local 2P)
Included `.github/workflows/pages.yml` automatically bundles `Three.js` into `public/vendor/three` and deploys Solo & Local 2P to GitHub Pages when pushed to `main` (and lets players optionally connect to a Render WebSocket URL for online play).
