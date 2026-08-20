# QR Web-Based Image Assist

A model-independent web application that lets a signed-in desktop user create a short-lived QR capture session. A phone scans the QR, takes or selects images, uploads them, and closes the session. The desktop receives the resulting gallery without requiring a mobile app.

This repository does **not** use Persona, LinkedIn, OCR, or an AI model. GitHub OAuth is used only to authenticate the desktop operator.

## Architecture at a glance

| Concern | Local development | Vercel production |
| --- | --- | --- |
| UI | React 19 + Vite | Static assets served from Vercel CDN |
| API | Express 5 | One Vercel Node Function |
| Capture state | In-memory repository | Redis repository with TTL and mutation locks |
| Login sessions | Express memory store | Redis-backed HTTP-only sessions |
| Images | Private local directory | Vercel Blob with private access |
| Updates | 1.5-second HTTP polling | Same stateless polling contract |
| Rate limits | Process-local limiter | Redis sliding-window limiter |

The implementation follows ports-and-adapters boundaries: React features call one API adapter; API routes depend on capture-session and image-storage interfaces; environment-specific adapters are composed in `server.js`.

## Run locally

Requires Node.js 20 or newer.

```powershell
cd "C:\Users\System User\Codes\P1-Model2\qr-image-capture"
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5180`. GitHub login requires the OAuth values described below.

## Test from a phone with ngrok

```powershell
ngrok http 5180
```

Open the resulting HTTPS ngrok URL on the desktop. The QR is generated from `window.location.origin`, so an ngrok desktop page creates an ngrok QR and a Vercel page creates a Vercel QR. Do not open the desktop page through localhost when scanning from a separate phone.

## GitHub OAuth setup

Create a GitHub OAuth App and set:

- Homepage URL: the ngrok or Vercel origin.
- Callback URL: `<origin>/api/auth/github/callback`.
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL`, and a random `SESSION_SECRET` in `.env` or Vercel Environment Variables.
- Optionally set `GITHUB_ALLOWED_USERS` to a comma-separated operator allowlist.

Generate a session secret in PowerShell:

```powershell
[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

The OAuth access token is discarded after GitHub returns the public profile. It is never written to the session or repository.

## Commands

```powershell
npm run dev       # Express and Vite middleware on port 5180
npm run check     # ESLint plus a production build
npm run build     # Build static output into public/
npm start         # Serve the built app locally
```

## Repository layout

```text
src/
  app/                    Route composition
  components/             Shared presentation primitives
  features/auth/          Desktop authentication boundary
  features/desktop/       QR, status, and desktop gallery
  features/mobile/        Camera/gallery capture workflow
  lib/                    HTTP API and polling adapters
server/
  app.js                  Express middleware and route composition
  auth.js                 GitHub OAuth and authorization middleware
  capture-session-repository.js
                           Memory and Redis capture repositories
  infrastructure/         Redis, Blob/local storage, limits, login store
  upload.js               Multipart and binary-signature validation
server.js                 Runtime composition root and Vercel entrypoint
docs/                     Architecture, API, and deployment handoff
```

## Engineering decisions

- Capture and desktop tokens are different high-entropy bearer capabilities.
- Mobile mutations require the mobile token; desktop access is read-only.
- Capture records and login sessions have server-enforced TTLs in Redis.
- Redis mutation locks prevent two uploads/removals from overwriting each other.
- Raw object-storage URLs are never returned to the browser; private images pass through an expiring, capability-protected API route.
- Browser-side compression and one-file-per-request uploads keep supported photos below Vercel's request-body limit. The server still verifies the actual binary signature.
- Stateless polling was selected over process-bound Socket.IO so updates work across independently scaled Vercel Functions.

See [architecture](./docs/ARCHITECTURE.md), [API contract](./docs/API.md), [deployment runbook](./docs/DEPLOYMENT.md), and [security controls](./SECURITY.md).
