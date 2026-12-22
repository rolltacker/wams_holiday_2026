# WAMS Holiday Game Show

Self-contained holiday staff multiplayer game using Node.js, a shared server session and lightweight polling. No third-party packages, accounts, or AI services required.

## Render

Create a Node Web Service linked to this repo's main branch. Root directory blank. Build: npm install. Start: npm start. Set environment variable HOST_PASSWORD to a long, unique secret. Optional health check: /health. Open the resulting Render URL. The host signs in and creates a lobby; players join using their names and a six-digit code.

Run locally: HOST_PASSWORD='your-private-password' npm start; open http://localhost:3000.

The first game question locks the lobby. Scores and gifts are server-owned. The host can reveal or let a timer close a question, and can assign a gift selection to any eligible player or the next highest scorer. Each participant can claim exactly one gift. Copy results before ending the session. No actual gift-card purchase or redemption is performed.

The app has no persistent database. A process restart (including a free Render instance spin-down or redeploy) clears the room; avoid redeploying during play. The gift counts and dollar amounts are examples; adjust to actual attendance and permitted expenses. Fictional prices and survey-style points, traditional melodies. Do not use private staff information in co-worker clues without consent.

