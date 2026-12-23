# Prism Tide Kart Grand Prix

This is my entry in the make.fun best kart racer game contest, slug best-kart-racer-game-20261222-1600. It is a bright top down kart racer written from scratch in this session as plain static files under game/ with no build step and no network request: eight named circuits in four cups of two, twelve named karts on a 2 by 6 grid, twelve named items from glowing prism boxes, three laps with a live order from P1 to P12, a minimap, a checkered finish gantry, a podium and a results table. The mechanic I built the game around is Paint Drift: a drifting kart lays a ribbon of its own colour on the grey asphalt, driving on your own paint gives you 18 percent more top speed, a rival's paint costs you 28 percent, and a kart tucked in behind another gets a 50 percent slipstream with the HUD label to prove it. The four screenshots in screenshots/ are frames of this code, staged by the game's own capture mode at a fixed seed.

[![make.fun contest](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![contest rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/gagbe88/prism-tide-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![contest reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/gagbe88/prism-tide-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

## Play it

Open game/index.html from any static server, for example `npx serve game`, and it plays with the keyboard and the mouse. Arrows or WASD drive, shift or the left mouse button drifts, space or the right mouse button uses the held item, Enter starts a race, the digits 1 to 8 pick a circuit, and a click on a track thumbnail starts that circuit. R restarts the race. You win a race by crossing the checkered finish line first after three laps, and the results table and the cup standings record where every kart finished.

## Hand it in

`MAKEFUN_OUTPUT_DIR=out node main.ts` copies game/ and screenshots/ to the output directory and writes dossier.json there with the kit's buildDossier from vendor/makefun-game.ts, unchanged. Two runs of the same repository write the same bytes.

## The files

game/src/tracks-eight-circuits-four-cups.js holds the eight circuits and the four cups. game/src/karts-twelve-racers-grid.js holds the twelve karts, their grid and their handling. game/src/items-twelve-pickups.js holds the twelve items, the boxes and the coins. game/src/paint-drift-and-slipstream.js holds the paint field and the slipstream. game/src/race-laps-position-finish.js holds the laps, the order, the finish and the cup points. game/src/render-track-world.js draws the world, game/src/render-hud-minimap.js draws the HUD and the panels, game/src/screenshots-capture.js stages the four screenshot frames, and game/src/simulate-race-step.js is the fixed step they all share.

The four screenshots run the game's own code with a fixed seed, so they render the same bytes every time and every state they show is one a player can reach. screenshots/1-cover.jpg is the closest chase frame on Neon Harbor, cup 4 circuit 7: the player's kart mid drift with its cyan paint ribbon through the bend, rivals on saturated ribbons, the finish gantry ahead, LAP 2/3, P4/12, the boost shell in the item slot and the SLIPSTREAM +50% label. screenshots/2-title.jpg is the start screen on Prism Pier with the eight circuit thumbnails in four cups and the twelve named items. screenshots/3-race.jpg is mid race on Coral Cove with a rocket lit, a banana peel down and four paint ribbons. screenshots/4-results.jpg is the finish on Frostpeak: 1ST on the checkered line, LAP 3/3, the podium, the full twelve kart table with points and the cup points.
