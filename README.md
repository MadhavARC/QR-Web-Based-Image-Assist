# QR Web-Based Image Assist

A standalone, model-independent React demo for transferring phone camera images into a live desktop session. The desktop creates a private QR code, the phone opens a purpose-built capture screen, and every upload appears on the desktop over Socket.IO. Selecting **Done** closes the upload session on both devices.

This demo does not call or depend on any OCR, AI, or model API. It is intentionally isolated so it can be handed to a frontend team or integrated into another product shell.

## Technology choices

- React and React Router for the two device-specific routes
- `qrcode.react` for standards-based QR generation
- Native mobile file capture (`capture="environment"`) for the most reliable iOS/Android viewfinder handoff
- Socket.IO for live desktop updates and reconnect handling
- Express, Multer, Helmet, and Compression as a small reference backend for local/ngrok testing
- `file-type` content-signature checks and rate limiting at the API boundary
- Lucide React for the complete icon set; there are no emoji or hand-drawn SVG icons
- React Icons for the official GitHub login mark
- Passport and `passport-github2` for server-side GitHub OAuth login

## Run locally

Requirements: Node.js 20 or newer.

```powershell
cd "C:\Users\System User\Codes\P1-Model2\qr-image-capture"
npm install
npm run dev
```

Open `http://localhost:5180` for PC-only development. The QR uses the address currently open in the PC browser, so phone testing must use the ngrok URL on the PC.

The development command runs the API, Socket.IO, Vite, and hot reload through one port. This is important because the QR code and development WebSocket must point the phone back to the same ngrok origin. It refreshes Vite's optimized dependency cache on startup.

## Test with ngrok

Start the app, then open a second terminal:

```powershell
ngrok http 5180
```

Open the HTTPS forwarding URL printed by ngrok on the PC. The QR automatically uses that same ngrok origin, making the mobile link reachable from the phone. A PC page opened through localhost produces a localhost QR, which cannot work from a separate phone.

Test flow:

1. Open the ngrok HTTPS URL on the PC.
2. Scan the QR code with the phone camera.
3. Select **Take photo** to open the rear camera, or **Choose images** to use the gallery.
4. Capture or select one or more images. They appear on the PC immediately.
5. Select **Done** on the phone. The phone shows a closed-session confirmation and the PC shows the completed state.

Both devices need internet access when using ngrok. Camera capture is supported because ngrok serves the page over HTTPS.

## Configure GitHub login

Desktop access requires a GitHub OAuth App. Mobile users opening a QR capture link do not sign in.

1. Start ngrok once to obtain the HTTPS address: `ngrok http 5180`.
2. In GitHub, open **Settings > Developer settings > OAuth Apps > New OAuth App**.
3. Set **Homepage URL** to the ngrok HTTPS origin, for example `https://your-address.ngrok-free.dev`.
4. Set **Authorization callback URL** to the same origin plus `/api/auth/github/callback`.
5. Copy `.env.example` to `.env` and provide the resulting client ID, client secret, and exact callback URL.
6. Generate a strong session secret in PowerShell:

```powershell
[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

7. Put that generated value in `SESSION_SECRET`, then start or restart the app with `npm run dev`.
8. Open the ngrok URL on the PC before selecting **Continue with GitHub**. Starting login from localhost while the callback uses ngrok will not preserve the same login cookie.

Example `.env` keys:

```dotenv
GITHUB_CLIENT_ID=your_client_id
GITHUB_CLIENT_SECRET=your_client_secret
GITHUB_CALLBACK_URL=https://your-address.ngrok-free.dev/api/auth/github/callback
SESSION_SECRET=your_random_session_secret
GITHUB_ALLOWED_USERS=optional_username_one,optional_username_two
```

The application requests only GitHub's public identity and does not request repository or email scopes. GitHub access tokens are discarded after the profile is read and are never written to the application session.

## Production preview

```powershell
npm run build
npm start
```

Then point ngrok at port `5180` as above.

## Project structure

```text
src/
  app/                    Route composition
  components/             Shared UI primitives
  features/auth/          GitHub login gate
  features/desktop/       QR session and live desktop gallery
  features/mobile/        Camera/gallery upload and completion flow
  lib/                    API, Socket.IO, and formatting adapters
server/
  index.js                HTTP and real-time transport
  session-store.js        In-memory reference session repository
  upload.js               Multer image validation and persistence
```

## Frontend integration contract

The frontend calls only the adapter in `src/lib/api.js` and subscribes through `src/lib/session-socket.js`. A production backend can replace the reference server without changing the feature components if it preserves this contract:

| Action | Endpoint |
| --- | --- |
| Create session | `POST /api/sessions` |
| Read session | `GET /api/sessions/:sessionId` |
| Connect phone | `POST /api/sessions/:sessionId/connect` |
| Upload images | `POST /api/sessions/:sessionId/images` with multipart field `images` |
| Remove image | `DELETE /api/sessions/:sessionId/images/:imageId` |
| Complete session | `POST /api/sessions/:sessionId/complete` |
| Live update | Socket.IO event `session:updated` |

All session requests use `x-session-token`. The desktop and phone receive different random tokens. The upload token is contained in the QR URL; the desktop token is never placed in that URL.

Creating a desktop capture session additionally requires an authenticated GitHub server session. The resulting capture session records its GitHub owner internally. Mobile upload routes remain authorized by the separate QR upload token.

Uploaded files are checked against their binary signatures, mutation endpoints accept only the mobile token, and raw upload directories are not publicly served. Each rendered image receives its own random, session-limited access capability. Helmet supplies restrictive browser headers, including a no-referrer policy, and API/session creation is rate-limited.

## Reference-server limits

Defaults can be changed in `.env` using `.env.example` as a guide:

- 30-minute session validity
- 20 images per session
- 15 MB per image
- JPEG, PNG, WebP, HEIC, and HEIF accepted

The reference server stores session state in memory and image files under `uploads/`. Restarting the server clears active sessions and their ephemeral uploads; expired sessions are also removed automatically. For production, replace `SessionStore` with Redis or a database and upload directly to object storage using signed URLs.

See [SECURITY.md](./SECURITY.md) for the implemented controls and the production hardening boundary.
