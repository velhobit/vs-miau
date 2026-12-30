# Changelog

## 0.1.3

- **Time-of-day room scenes:** 7 lighting variants synced automatically to local time (`04:40` dawn, `06:00` morning, `11:30` midday, `14:30` afternoon, `17:20` sunset, `18:00` night with light on, `23:00` night with light off).
- **Interactive wall light switch:** pixel-art switch beside the right curtain active at night (`18:00–04:39`), toggling between lights on/off with per-night persistence that automatically resets daily (`18:00` on, `23:00` off).
- **Ambient toning & glowing eyes:** dynamic brightness/tint filtering on both Maiu and the wall clock across lighting periods (darker at night with lights off), plus glowing pale yellow-white cat eyes when idle or walking under the window in the dark.
- **7 new animations & behaviors:** yawning (`bocejando`), stretching (`espreguicando`), window sill lounging during morning/midday/afternoon (`janela`), belly-up sleep flip with longer deep sleep at night or when the mouse is idle (`dormindo-alt`), scratching the right arm of the armchair (`arranhando`), rubbing against a stationary floor-level cursor while walking slowly (`esfregar`), and loaf/kneading on the bed or sofa (`paozinho`).
- **Scale & alignment polish:** head-size calibrated scaling (`caminhando`, `arranhando`, `janela`), preserved facing direction on `bocejando`, and adjusted vertical offset for belly-up sleep on the sofa.
- **Asset organization:** reorganized `assets/` into `icons/`, `props/`, `scenes/`, and `sprites/` with clean, descriptive filenames.

## 0.1.2

- **Drag & drop:** pick up Maiu by dragging with the mouse and place it on the blue armchair or let it fall back to the floor (`segurando.webp` with intro frames 1–6 and looping ping-pong 7–12 until landing).
- **Startle when hit while sleeping:** throwing a ball no longer distracts Maiu while sleeping; hitting it with the ball triggers the startled animation (`susto.webp`) before chasing the ball.
- **Crisper wall clock hands:** anti-aliased vector hour and minute hands, stepping (tick-tock) seconds hand in light blue-grey.
- **Cozy pacing:** longer naps (`20–40s`) and rare spontaneous zoomies across the room.

## 0.1.1

- Added extension icon (`assets/icon.png`), English Marketplace description, `README.md`, live demo links, repository metadata, and MIT license.

## 0.1.0

- Initial release of VS Miau inside the VS Code Explorer sidebar.
