# Corginite Crisis 3D

A 2.5D remake of [Corginite Crisis](https://github.com/SimpleCleanSpleen/CorginiteCrisis), built with Three.js. It keeps the same rules, controls, levels, tutorials and Firebase login as the 2D game, but everything is drawn in 3D.

**Play it:** https://simplecleanspleen.github.io/CorginiteCrisis3D/

## What's in it
- **3D cast with animations, all built in code:** Super Corg (walk, stand, jump, dive and dash, with a flowing cape), 5 drone variants plus the mail-bag drone and the drone carrying a carrier, 5 walking mail carriers (including the new bearded walker), 5 moped carriers (based on the new bike art), mail and bones.
- **Level 2 is a night-time lizard attack.** Every carrier is a reptilian (5 skin variants for each enemy type), and the street lamps and windows light up.
- **Endless city:** your hand-drawn buildings (Logurt's Gym, Cap Uthoff's, Koppies + the truck + Ozzy's Loft/Huny B Diner, Church of Jiminism, and Meg's Green Parking with Mocha Matt's) shuffle randomly on the front row. Three rows of generic 3D buildings behind them give real parallax.
- **The level 1 → 2 cutscene is staged in 3D:** the carriers rip off their disguises, Super Corg fights back, and Barklee's tennis-ball mortar team wipes out the reptilians.
- **Attract mode:** an autopilot corgi plays level 1 behind the main menu.
- **Same Firebase project** (`corginitecrisis`): Google login, an anonymous fallback, and level progress shared with the 2D game.

## Run locally
No build step. Serve the folder with any static server:
```
python3 -m http.server 8000
```
Then open http://localhost:8000.

## Project layout
| File | What it does |
|---|---|
| `js/game.js` | Game rules, states, input, HUD, level flow (ported from the 2D `game.js`) |
| `js/models.js` | Procedural 3D models + their animations |
| `js/world.js` | Street, props, building rows, day/night themes |
| `js/cutscene.js` | 3D "static" action cutscene |
| `js/toon.js` | Toon materials, primitives, outline shader |
| `js/textures.js` | Canvas-drawn textures (logos, decals, facades) |
| `js/firebase.js` | Auth + progress (same Firestore path as the 2D game) |
| `assets/buildings/` | Building tiles cut out from the background art |

## Dev / testing URL flags
`?dev=1` shows the DEV MODE button. `?viewer=1` opens the model viewer (add `&solo=corgi|drones|walkers|bikers|lizards|lizardbikers|pickups`). `?play=2` jumps straight to level 2. `?cut=2` plays the 3D action cutscene. `?debug=1` adds a status readout.

## Firebase note
Google sign-in only works on domains that are authorized in Firebase. Add `simplecleanspleen.github.io` under **Firebase console → Authentication → Settings → Authorized domains**.
