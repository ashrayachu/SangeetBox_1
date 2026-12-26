# SangeethBox Mobile (React Native / Expo)

New mobile frontend using the existing backend in `../backend`.

## What it uses (same backend)
- `POST /auth/login` / `POST /auth/register` (return a session `token` for mobile)
- `POST /auth/session` (restores the stored session)
- `GET /auth/me` (`Authorization: Bearer <token>`)
- `GET/PUT/PATCH /api/playback` (keeps the song in sync with the user's web player)
- `GET /api/search?query=...`
- `POST /api/play` with `{ songId, songUrl }`
- `GET /api/playlist?playlistId=...`

## Setup
1. Install deps (already installed if you used the scaffold command):
   ```bash
   npm install
   ```
2. Set backend URL in `src/api/config.js`:
   - Android emulator: `http://10.0.2.2:5000`
   - iOS simulator: `http://localhost:5000`
   - Real device: `http://<YOUR_PC_LAN_IP>:5000` (phone and PC on same network)
3. Start backend (from `../backend`):
   ```bash
   node index.js
   ```
4. Start mobile app:
   ```bash
   npm run start
   ```

## Notes
- Auth uses a server session (stored in Redis); the app keeps its token in secure storage and sends it as a Bearer token. The web uses the same sessions through an httpOnly cookie.
- Audio playback uses `expo-audio` and the `url` returned by `/api/play`.
- If playback fails on a real device, confirm the backend is reachable from the phone and `API_URL` uses your LAN IP (not localhost).

