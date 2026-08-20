# Vercel deployment runbook

## Required services

1. Import the GitHub repository into Vercel.
2. Add a Redis integration from the Vercel Marketplace. Upstash Redis is supported by the included REST adapter.
3. Create a Vercel Blob store with private access and connect it to the project.
4. Add the GitHub OAuth and session variables below for Production and Preview as appropriate.

## Environment variables

```dotenv
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_CALLBACK_URL=https://your-production-domain/api/auth/github/callback
SESSION_SECRET=at-least-32-random-bytes
GITHUB_ALLOWED_USERS=optional_user_one,optional_user_two

UPSTASH_REDIS_REST_URL=provided-by-integration
UPSTASH_REDIS_REST_TOKEN=provided-by-integration
BLOB_READ_WRITE_TOKEN=provided-by-integration

SESSION_TTL_MINUTES=30
MAX_IMAGES_PER_SESSION=20
MAX_IMAGE_SIZE_MB=4
```

Do not commit `.env`. Vercel sets `VERCEL`, which selects the production adapters automatically; `STORAGE_DRIVER=vercel` may be set explicitly if desired.

## OAuth cutover

GitHub OAuth Apps require an exact callback URL. Use a separate OAuth App for production if previews need different callbacks. After the first deployment, update the OAuth homepage and callback to the final HTTPS domain, update `GITHUB_CALLBACK_URL`, and redeploy.

## Verification checklist

- `npm run check` passes locally and in CI.
- `/api/health` reports `state: redis` and `images: private-blob`.
- Desktop GitHub login returns to the production domain.
- A newly generated QR contains the Vercel domain, never localhost.
- A phone can connect, capture, upload, remove, and complete.
- The desktop reflects changes within two seconds.
- The phone cannot mutate after completion.
- An invalid/expired token returns 401/410 and a random image key returns 404.
- A new deployment does not destroy an active capture session.

## Operational notes

Set alerts for Function 5xx rates, Redis failures, Blob failures, and repeated rate limiting. Add a scheduled retention job before production use so expired-session Blob objects are deleted according to the approved data-retention policy.
