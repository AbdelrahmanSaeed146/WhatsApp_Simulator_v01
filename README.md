# WhatsApp Simulator

> ⚠️ **This simulator NEVER sends real WhatsApp messages.**
> It is a development and staging tool only. Use it to test backend integrations without touching any real messaging provider.

A lightweight standalone simulator for the [3yadti / Rezrv](https://3yadti.com) platform. The backend calls this service instead of a real WhatsApp provider during development, and the browser UI lets developers inspect messages, copy OTP codes, and change delivery status.

---

## Run locally

```bash
npm install
npm run dev
# → http://localhost:4000
```

The `data/` folder is created automatically on first run.

Copy `.env.example` → `.env` and adjust if needed.

---

## Deploy on Railway

1. Push this repo to GitHub.
2. Create a new Railway project from the repo.
3. Add a **Volume** and mount it at `/data`.
4. Set environment variables:
   - `PORT` — Railway sets this automatically; leave blank.
   - `DATA_DIR=/data` — points storage at the mounted volume.
5. Deploy. Railway runs `npm start`.

---

## API reference

### `GET /health`
```
{"ok": true}
```

### `POST /messages` — called by the 3yadti backend

```bash
curl -X POST http://localhost:4000/messages \
  -H "Content-Type: application/json" \
  -d '{
    "tenantId":        "tenant-uuid",
    "clinicId":        "clinic-uuid",
    "recipientPhone":  "+201012345678",
    "templateKey":     "booking_confirmation",
    "locale":          "ar",
    "payload": {
      "doctorName": "Dr. Salma",
      "time":       "5:30 PM",
      "manageUrl":  "https://3yadti.com/manage/abc"
    },
    "creditCost":      1,
    "idempotencyKey":  "booking-123-confirm"
  }'
```

- Renders Arabic + English bodies from the template.
- Returns `HTTP 200` (same message) if `idempotencyKey` already exists — no duplicate created.
- Returns `HTTP 422` with `{"error":"missing_template_variables","missing":["doctorName"]}` if required variables are absent.
- Default status is `"simulated"`.

### `GET /messages`

Returns all messages, newest first. Optional query filters:
`recipientPhone`, `clinicId`, `tenantId`, `templateKey`, `category`, `status`, `search`

### `GET /messages/:id`

Full message detail.

### `POST /messages/:id/status`

```bash
curl -X POST http://localhost:4000/messages/<id>/status \
  -H "Content-Type: application/json" \
  -d '{"status": "delivered"}'
```

Valid statuses: `simulated` | `sent` | `delivered` | `read` | `failed`

### `GET /otp/latest?recipientPhone=+201012345678`

```json
{"otpCode": "123456", "message": {...}}
```

Useful for automated tests that need the OTP without browser access.

### `DELETE /messages`

Delete messages with optional filters:
- `?recipientPhone=+201012345678`
- `?clinicId=<uuid>`
- `?tenantId=<uuid>`
- (no query param) — deletes all

### `GET /templates`

Returns the full template registry with required variables.

---

## How the 3yadti backend should call this

In your backend `.env`:

```
WHATSAPP_SIMULATOR_URL=http://localhost:4000
```

In your WhatsApp channel adapter:

```ts
await fetch(`${env.WHATSAPP_SIMULATOR_URL}/messages`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tenantId, clinicId, recipientPhone, templateKey,
    locale, payload, creditCost, idempotencyKey
  })
});
```

---

## Available templates

| templateKey | category | OTP? |
|---|---|---|
| `otp_login` | authentication | ✓ |
| `booking_otp` | authentication | ✓ |
| `phone_change_otp` | authentication | ✓ |
| `erasure_otp` | authentication | ✓ |
| `booking_confirmation` | utility | |
| `appointment_cancelled` | utility | |
| `appointment_rescheduled` | utility | |
| `appointment_delayed` | utility | |
| `waitlist_offer` | utility | |
| `team_invite` | utility | |
| `data_export` | utility | |
| `subscription_hot_action` | utility | |
| `platform_alert` | utility | |
| `review_thanks` | marketing | |

---

## ⚠️ Warnings

- **No real WhatsApp messages are ever sent.** This tool only stores and displays simulated messages.
- **For development and staging only.** Do not expose this service publicly in production.
- No authentication — keep it internal / behind a VPN or private network.
