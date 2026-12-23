# Deadzone3D

PC version of Deadzone in 3D, built with Three.js and packaged with Electron. Everything for this project lives in this folder.

## Play (development)

```bash
npm install
npm start
```

## Build the Windows executable

```bash
npm run dist
```

The portable `.exe` is generated in `dist/`.

## Controls

- **Mouse** — click the arena to capture the pointer, then turn the centered crosshair; hold right-click to aim down sights
- **WASD / arrows** — move relative to the camera direction; aim slows movement for steadier shots
- **WASD / arrows in the air** — steer the freefall and parachute; land on or collide with map structures
- **Left click** — fire; hits show a marker and headshots deal bonus damage
- **R** — reload
- **Shift** — sprint
- **Esc** — pause
- **Dead Royal** — see the squad intro, wait for the rear ramp to open, then hold **Space** for 3 seconds to jump; steer in the air and land on map surfaces. The parachute opens at 25 m.

The lobby's bottom-left **INICIAR** button launches the selected mode. **MODO** opens the mode cards and banners.

## Modes

- **Solo** — 6-enemy wave cap
- **Duo** — 8-enemy wave cap
- **Squad** — 12-enemy wave cap
- **Survival** — up to 16 enemies

## Operators

The Vault includes three starting operators (two male and one female), each with a distinct model and one default appearance. Only one operator can be equipped at a time.

## Arenas

Choose between four arena sizes in the lobby: **Pedreira** (small), **Distrito Morto** (medium), **Pátio Redline** (large), and **Ilha Outbreak** (extra large). Map selection changes the arena scale and environment palette.

Theme: DeadTheme by Lume Studio INC.
