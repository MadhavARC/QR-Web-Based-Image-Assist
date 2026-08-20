# Security notes

This repository is a secure-by-default demonstration of the QR handoff, not an identity or access-management product.

## Controls included in the demo

- Random 256-bit-equivalent desktop and mobile bearer tokens
- GitHub OAuth authorization-code login for desktop access, protected by the OAuth `state` parameter
- HTTP-only, same-site, rolling server session cookies; GitHub access tokens are not persisted
- Optional GitHub username allowlist through `GITHUB_ALLOWED_USERS`
- Separate token roles: desktop is read-only; mobile can upload, remove, and complete
- Session expiry, with expired in-memory state and uploaded files removed automatically
- HTTPS-compatible, same-origin transport for the web app, API, image delivery, and Socket.IO
- Helmet security headers and no-referrer policy
- API and session-creation rate limits
- Image count and per-file size limits
- JPEG, PNG, WebP, HEIC, and HEIF allowlist
- Binary file-signature verification after upload
- Private upload directory; files are returned only through random per-image capability URLs
- Session completion is terminal and prevents further mutation
- No third-party analytics, remote fonts, or external browser assets that could receive the QR token

## Required production additions

- Enforce organization/tenant policy throughout session access, beyond the demo's GitHub-authenticated creation boundary
- Replace the demo's in-memory Express session store with Redis or another shared production session store
- Store sessions in Redis or a database with atomic expiry
- Upload to private object storage with short-lived signed read/write URLs
- Add malware scanning and image re-encoding before downstream use
- Apply distributed rate limits at the gateway or WAF
- Record security audit events without logging bearer tokens or image URLs
- Rotate tokens after use and define a formal data-retention policy
- Add abuse monitoring, observability, and alerting
- Complete a threat model and privacy review for the intended image content and jurisdictions

Never put real confidential or identity documents through the demo server without applying the production controls above.
