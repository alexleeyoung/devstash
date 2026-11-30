# **Single Active Session (One Device at a Time)**

**Single Active Session (One Device at a Time)**

A user can only be logged in on one device at a time. If they log in on a second device while another session is active, they are asked whether to continue here. If they confirm, the old device's session is revoked and that device is told "Your account was opened on another device", then logged out.

## Status

Not Started

## Goals

### 1. Database (Neon Postgres + Drizzle)
- [ ] **Do NOT create or modify the `users` table.** It already exists. Only add the new table below and reference it.
- [ ] Add a `user_sessions` table in `src/db/schema.ts`:
  - `id` (uuid, primary key)
  - `userId` (fk → users.id, on delete cascade)
  - `deviceId` (text, random UUID stored in an httpOnly cookie)
  - `deviceName` (text, e.g. "Chrome on Windows", parsed from the user agent)
  - `ipAddress` (text, nullable)
  - `createdAt`, `lastSeenAt` (timestamp)
  - `revokedAt` (timestamp, nullable)
  - `revokedReason` (enum: `replaced` | `logout` | `expired`, nullable)
- [ ] Add an index on `(userId, revokedAt)`
- [ ] Generate and run the migration with drizzle-kit

### 2. Device identification
- [ ] `src/lib/session/device.ts`:
  - `getOrCreateDeviceId()` reads the `device_id` cookie or creates one (httpOnly, secure, sameSite=lax, 1 year)
  - `getDeviceName()` parses the user agent with `ua-parser-js`

### 3. Session service (pure server logic, no UI)
- [ ] `src/lib/session/session-service.ts` with:
  - `getActiveSession(userId)`: the session that is not revoked and has `lastSeenAt` within the active window (e.g. 2 minutes)
  - `createSession(userId, deviceId, deviceName)`
  - `revokeOtherSessions(userId, keepSessionId, reason)`
  - `validateSession(sessionId)`: returns `{ valid: true }` or `{ valid: false, reason }`
  - `touchSession(sessionId)`: updates `lastSeenAt`
- [ ] Run "revoke old + create new" inside **one transaction** so two logins at the same moment can't both win

### 4. Login flow (server actions)
- [ ] `src/actions/auth.ts`:
  - `loginAction(input)`: validate input with Zod, check credentials, then:
    - no active session, or the active session is on the **same** deviceId → create the session and log in
    - active session on a **different** device → do NOT log in; return `{ status: "SESSION_EXISTS", deviceName, lastSeenAt }`
  - `confirmTakeoverAction(input)`: re-checks credentials, revokes other sessions with reason `replaced`, creates the new session and logs in
- [ ] Store the session id in the auth session/JWT so every request can be checked

### 5. Login UI (new device)
- [ ] In `login-form.tsx`, when the result is `SESSION_EXISTS`, show a shadcn **AlertDialog** (or a Sonner toast with an action button):
  - Title: "Account already in use"
  - Text: "Your account is open on {deviceName}. Do you want to use it on this device instead? The other device will be logged out."
  - Buttons: "Cancel" / "Yes, continue here"
- [ ] "Yes" calls `confirmTakeoverAction` and redirects to the dashboard

### 6. Detecting the takeover (old device)
- [ ] `src/app/api/session/status/route.ts` (GET): validates the current session, updates `lastSeenAt`, returns `{ valid, reason }`
- [ ] `src/components/session/session-watcher.tsx` (client component, mounted in the protected layout):
  - polls `/api/session/status` every 15 seconds, and also on window focus and when the tab becomes visible
  - if `reason === "replaced"`: show a Sonner toast "Your account was opened on another device", sign out, redirect to `/login?reason=replaced`
- [ ] The login page reads `?reason=replaced` and shows the same message

### 7. Server-side protection
- [ ] In `middleware.ts` and/or the protected layout, reject revoked sessions so the old device can't keep using the app even if polling is blocked
- [ ] Every server action that needs auth checks `validateSession` first

### 8. Logout
- [ ] Normal logout sets `revokedAt` with reason `logout`

### 9. Tests (Vitest, server actions and utilities only)
- [ ] `session-service.test.ts`: active-window logic, revoke, validate
- [ ] `auth.test.ts`: `loginAction` returns `SESSION_EXISTS` for a different device; same device logs in directly; `confirmTakeoverAction` revokes the old session
- [ ] Mock the database layer; no UI tests

## Notes

- **Libraries:** `drizzle-orm`, `drizzle-kit`, `@neondatabase/serverless`, `zod`, `ua-parser-js`, shadcn `sonner` and `alert-dialog`. Use the project's existing auth library; if there is none, use Auth.js (`next-auth`).
- shadcn's old `toast` component is deprecated. Use **Sonner** (`npx shadcn@latest add sonner`).
- Neon is serverless, so there is no built-in way to push events to the browser. **Polling** is simple and reliable enough here. Pusher or Ably can be added later for instant logout.
- A session counts as "active" only if `lastSeenAt` is recent. Then a user who closed the browser without logging out isn't asked about a "ghost" device forever.
- Never trust the client: the takeover decision and credential checks happen only on the server.
- Same browser on the same device (same `deviceId`) must never trigger the dialog.
- Do not store passwords in client state longer than needed for the confirm step.

## History

- 2026-11-30: Feature planned and goals written. Status: Not Started.
