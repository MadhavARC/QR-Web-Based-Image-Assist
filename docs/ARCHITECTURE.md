# Architecture

## System context

```mermaid
flowchart LR
  Operator[Desktop operator] -->|GitHub login| GitHub[GitHub OAuth]
  Operator -->|Create/read session| Web[React application]
  Phone[Mobile browser] -->|QR token, upload, complete| Web
  Web --> API[Express API on Vercel Function]
  API --> Redis[(Redis: auth + capture TTL state)]
  API --> Blob[(Private Vercel Blob)]
  Web -->|short polling| API
```

## Module boundaries

| Layer | Responsibility | May depend on |
| --- | --- | --- |
| React features | Device workflows and presentation | Shared components, `src/lib` adapters |
| Browser adapters | HTTP transport, polling, image preparation | Browser APIs and off-the-shelf libraries |
| Express application | Authentication, validation, authorization, API contract | Repository/storage interfaces |
| Domain repository | Capture lifecycle, token roles, limits, atomic mutations | Redis adapter or memory |
| Infrastructure | Redis, private Blob/local disk, rate limiting | Vendor SDKs |
| Composition root | Chooses adapters from validated configuration | All server modules |

Feature components do not know whether storage is local or Vercel-hosted. This keeps the frontend handoff stable and makes infrastructure replacement explicit.

## Capture lifecycle

```mermaid
stateDiagram-v2
  [*] --> Waiting: desktop creates session
  Waiting --> Connected: phone opens QR
  Connected --> Connected: upload or remove images
  Connected --> Completed: phone selects Done
  Waiting --> Expired: TTL reached
  Connected --> Expired: TTL reached
  Completed --> [*]
  Expired --> [*]
```

Only the mobile token can enter `Connected`, add/remove images, or complete. The desktop token reads snapshots. Redis records expire automatically, and Redis mutation locks serialize competing writes.

## Scaling and consistency

Vercel may execute consecutive requests on different Function instances. For that reason, production state is externalized to Redis and Blob; no correctness depends on a process-local map, filesystem, timer, or WebSocket connection. HTTP polling is deliberately stateless and can cross instances safely.

The local adapters are for development only. `STORAGE_DRIVER=vercel` is selected automatically when `VERCEL` is present, and startup fails fast if shared storage credentials are absent.

## Known trade-offs

- Polling adds a maximum visible-update delay of roughly 1.5 seconds and more read requests than push delivery. It is predictable, portable, and sufficient for the session size.
- Multipart uploads are sent one file per request and limited to 4 MB, with browser compression for large JPEG/PNG/WebP files, to remain within Vercel Function request limits. If lossless large originals become a requirement, replace this path with Vercel Blob client uploads and a server-authorized upload token.
- Per-image capabilities are valid until capture expiry. A production download policy can shorten this further with one-time or separately signed delivery URLs.
