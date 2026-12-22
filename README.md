# WAMS Holiday Game Show

Self-contained holiday staff multiplayer game using Node.js, a shared server session and lightweight polling. No third-party packages, accounts, or AI services required.

## Render

Create a Node Web Service linked to this repo's main branch. Root directory blank. Build: npm install. Start: npm start. Set environment variable HOST_PASSWORD to a long, unique secret. Optional health check: /health. Open the resulting Render URL. The host signs in and creates a lobby; players join using their names, a six-digit code, a required personal email (government and military domains are rejected), and a fun fact used for Guess the Co-worker. Personal emails remain server-side and are available to the authenticated host only via Copy gift card email list; copy before the room expires or the process restarts.

Run locally: HOST_PASSWORD='your-private-password' npm start; open http://localhost:3000.

The host spins the shared random selection wheel; the first spin locks the lobby. Every joined attendee has an equal chance. The selected player chooses one of 24 hidden calendar doors. Opened doors retain their game labels; the round starts after a short reveal. The host can play another question in the same game or return everyone to the shared calendar lobby. All scores are retained. Practice bots choose automatically unless being manually previewed. If the chosen player does not respond, the host can spin again after 25 seconds. Scores are server-owned. The host can reveal or let a timer close a question, then choose Finish show to display the holiday awards and celebrate every attendee receiving the same $15 gift card. Tied winners share an award. The host can copy the attendance and award results for manual distribution. Practice mode uses virtual gifts only. No actual gift-card purchase or redemption is performed.

The app has no persistent database. A process restart (including a free Render instance spin-down or redeploy) clears the room; avoid redeploying during play. The host sees a $15-per-attendee budget based on actual attendance. Fictional prices and survey-style points. Do not use private staff information in co-worker clues without consent.


## Holiday arcade

Present Panic (45s), Cookie Stack (45s), Snow Hockey (45s), and Reindeer Dash (60s) are included in the randomized calendar doors. Desktop keyboard and touch controls are supported. Reindeer Dash shows each player a large solo side-scrolling course with dense obstacles, distance and jump progress, and a live points leaderboard; bumps slow racers without eliminating them. The host sees live point totals. The server replays game controls and awards points. At the bottom of the lobby and results screens, the host can select any available game directly in either live or practice mode, without spinning the wheel. The host’s Return all players to lobby button reloads the host page after the server confirms the shared transition.

Every round has a 10-second countdown. Price is Right defaults to a 15-second answer window and Memory Match defaults to 60 seconds; the host may override quiz timers. Name That Tune has been removed. Present Panic uses a 26.4% coal probability (10% relative increase), and Cookie Stack's moving cookie is 20% faster.
