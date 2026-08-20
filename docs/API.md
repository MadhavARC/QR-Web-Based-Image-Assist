# API contract

All responses are JSON except successful image delivery and OAuth redirects. Errors use:

```json
{
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "Capture session not found.",
    "requestId": "diagnostic-id"
  }
}
```

| Method | Route | Authorization | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | None | Runtime dependency status |
| GET | `/api/auth/me` | Cookie | Login state and public user |
| GET | `/api/auth/github` | None | Start GitHub OAuth |
| GET | `/api/auth/github/callback` | OAuth state | Complete GitHub OAuth |
| POST | `/api/auth/logout` | Cookie | Destroy login session |
| POST | `/api/sessions` | Authenticated cookie | Create capture session |
| GET | `/api/sessions/:sessionId` | Desktop or mobile token | Poll session snapshot |
| POST | `/api/sessions/:sessionId/connect` | Mobile token | Connect phone |
| POST | `/api/sessions/:sessionId/images` | Mobile token | Multipart field `images` |
| DELETE | `/api/sessions/:sessionId/images/:imageId` | Mobile token | Remove one image |
| POST | `/api/sessions/:sessionId/complete` | Mobile token | Close mutations |
| GET | `/api/files/:sessionId/:imageId?key=...` | Image capability | Stream private image |

Capture tokens are sent as `x-session-token`. The QR route uses `?token=` so a phone camera can open it directly; the browser adapter then sends that value in the header for API requests.
