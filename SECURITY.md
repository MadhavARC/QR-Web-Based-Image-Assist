# Security model

## Implemented controls

- GitHub OAuth authorization-code flow with `state` validation for desktop operators.
- Optional GitHub username allowlist and authenticated session creation.
- HTTP-only, SameSite=Lax, secure-in-HTTPS login cookies backed by Redis in production.
- Separate high-entropy desktop and mobile bearer tokens with constant-time comparison.
- Short-lived capture records with Redis TTL; completion is terminal for mutations.
- Private Vercel Blob objects in production and a non-public upload directory locally.
- Per-image random access capabilities; object-storage URLs and keys are never exposed.
- MIME allowlist plus server-side binary-signature validation.
- Image count and size limits; client compression targets 3.5 MB and the server caps 4 MB.
- Distributed sliding-window rate limits when Redis is configured.
- Helmet headers, no-referrer policy, restricted JSON bodies, and no third-party browser assets.
- Structured server errors contain request identifiers but do not log bearer tokens or image URLs.

## Trust boundaries

The QR URL contains the mobile bearer token. Anyone who obtains it before expiry can act as that phone session. Treat QR screens and links as sensitive, keep TTLs short, and do not send the URL through analytics, chat widgets, or referrer-producing third-party content.

GitHub authentication establishes the desktop operator only. It does not verify the phone user or the content of uploaded images. This code does not use Persona or provide identity verification.

## Production policy still required

- Add organization/tenant authorization if the application becomes multi-tenant.
- Define retention and deletion jobs for Blob objects after session expiry.
- Add malware scanning and safe image re-encoding before downstream processing.
- Send audit events to approved observability infrastructure and alert on abuse.
- Rotate OAuth and session secrets under an organization secret-management policy.
- Complete privacy, data-classification, threat-model, and incident-response reviews for the intended image content.

Do not upload regulated or confidential documents until those product-specific controls are approved.
