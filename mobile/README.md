# CommerceOS owner app (mobile)

Expo SDK 58 + Expo Router. The Bento screens from the "CommerceOS Mobile — all screens" design, wired to the
CommerceOS API (ADR-130 – ADR-135). Separate package: nothing here is part of the web app's build, type-check or tests.

## Run

```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://<your-computer's-LAN-IP>:3000 npx expo start
```

Open it in Expo Go (same Wi-Fi) or a development build. `localhost` only works in a simulator on the same machine.
Copy `.env.example` to `.env` to keep the URL.

Checks: `npm run type-check`, `npx expo-doctor`, `npx expo export --platform android` (bundles every screen).

## Screens → API

| Screen (src/app) | Reads / writes |
|---|---|
| `login` | `POST /auth/mobile/login`, `/auth/mobile/mfa/verify`; refresh via `/auth/mobile/refresh` |
| `home` | `GET /mobile/home` (sales + hourly sparkline, Needs you, pending, COD, low stock, chats, unread alerts) |
| `needs-you` | `GET /mobile/needs-you`; approve: `POST /auth/step-up` then `POST /ai/approvals/{id}` with `x-step-up-token`; reject with a reason |
| `orders/index`, `orders/[id]` | `GET /orders/summary`, `GET /orders?fields=summary`, `GET /orders/{id}`, confirm / cancel via `POST /orders/{id}/transition` |
| `inbox/index`, `inbox/[id]` | `GET /social/conversations?view=inbox&queue=…`, messages, `POST …/messages`, `POST …/read`; shows the AI's shadow draft |
| `assistant` | `GET/POST/DELETE /ai/owner-assistant/messages` (read-only answers) |
| `alerts` | `GET /notifications/alerts`, `POST /notifications/alerts/read` |
| `stock` | `GET /mobile/low-stock` |
| `reports/*` | `GET /reports/generated[/id]`, `GET/POST/PATCH /reports/schedules` |
| `more` | `GET /auth/mobile/sessions`, `GET/PATCH /notifications/devices/current`, `POST /auth/mobile/logout` |

## Rules kept from the web app

- Tokens: the access token stays in memory; the refresh token is in the phone's secure store. No cookies.
- The server decides permissions and step-up; the app only shows what each section returns (`available: false`
  sections say why).
- Price edits, refunds, campaigns, courier booking and team changes stay on the web.
- Colours come from `src/theme/tokens.ts`; no raw colours in screens.

## Not done yet

- Push registration (`expo-notifications` + `POST /notifications/devices`): until then "Push alerts" in Account says
  push isn't set up on this phone. Alerts still show in the Alerts screen.
- Handing a chat back to the AI, switching shops without signing in again.
