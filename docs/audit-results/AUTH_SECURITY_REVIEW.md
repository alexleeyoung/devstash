# Authentication Security Audit

**Last Audit Date**: 2026-11-30
**Auditor**: Auth Security Agent

## Executive Summary

The custom auth code is solid: tokens are generated and stored correctly, reset and verification links are single use, and the reset and resend endpoints give neutral responses. The most serious gap is that the dashboard and sidebar data is not scoped to the signed-in user. Every authenticated user currently sees the demo user's data. The other issues are medium or low: unthrottled login and registration, email enumeration on registration, and weak re-authentication around account deletion.

## Findings

### Critical Issues

None.

### High Severity

#### Dashboard and sidebar data is not scoped to the session user

**Severity**: High (Medium while the app only holds demo data)
**File**: `src/lib/db/demo-user.ts`, `src/lib/db/items.ts`, `src/lib/db/collections.ts`
**Line(s)**: all queries filtering by `DEMO_USER_EMAIL`

**Problem**: Any signed-in account, for example a freshly registered one, reads the demo user's items and collections. Once real data exists, this is a cross-user data exposure. `getUserProfile` and `src/actions/profile.ts` already use the session id correctly. The project history lists this as "for a later phase", but it must land before any real user data is stored.

**Attack Scenario**: Any user who registers sees, and in future features could act on, another user's items and collections.

**Fix**: Read `const session = await auth()` in each data helper, or take a `userId` parameter, and query with `where: { userId: session.user.id }`. Never take the user id from input.

### Medium Severity

#### Registration reveals which emails exist

**Severity**: Medium
**File**: `src/app/api/auth/register/route.ts`
**Line(s)**: 37-43, 54-56

**Problem**: The route returns 409 "An account with this email already exists". Forgot-password and resend are neutral, but this endpoint undoes that.

**Attack Scenario**: An attacker posts candidate emails to `/api/auth/register` and reads 409 vs 201 to build a list of registered users. Each 201 also creates a junk account and sends a mail.

**Fix**: Return the same 201-style response either way. For an existing email, send the address owner a "someone tried to register" mail or a reset link, keeping the response and timing identical. If you keep the 409 for UX, add the rate limiting below.

#### No throttling on login, registration or the reset and resend actions

**Severity**: Medium
**File**: `src/auth.ts` (25-49), `src/app/api/auth/register/route.ts`, `src/actions/auth.ts` (60, 104, 134)

**Problem**: Nothing limits repeated password guesses. Registration is unlimited, so it can be used to spam mail and create junk rows. The 60s cooldown is per email address only, not per IP. It is also a non-atomic read-then-write, so concurrent requests can send several mails (`src/lib/email-verification.ts` 19-27, `src/lib/password-reset.ts` 31-39).

**Attack Scenario**: Credential stuffing or password guessing against `authorize`; mass registrations or parallel resend requests used to send many emails.

**Fix**: Add Upstash Ratelimit or a DB counter keyed by IP plus email, for example 5 attempts per 15 minutes on `authorize` and 5 per hour on register. Make the cooldown atomic by creating the token inside a transaction guarded by the unique constraint.

#### Timing difference reveals whether an email is registered

**Severity**: Medium
**File**: `src/auth.ts`
**Line(s)**: 31-42

**Problem**: An unknown email, or one with no password, returns immediately. A known email runs `bcrypt.compare` at 12 rounds (~200 ms). The generic "Invalid email or password." message is undermined by the response time. `requestPasswordReset` and `resendVerificationEmail` follow the same pattern, because an email is only sent for real users.

**Attack Scenario**: An attacker measures sign-in response times to tell registered emails from unregistered ones.

**Fix**:

```typescript
const DUMMY_HASH = "$2b$12$..."; // a precomputed bcrypt hash of a random string
const hash = user?.password ?? DUMMY_HASH;
const valid = await bcrypt.compare(parsed.data.password, hash);
if (!user?.password || !valid) return null;
```

For the reset and resend actions, don't await the email send, or run the work after the response.

### Low Severity

#### Account deletion and password change don't re-authenticate or revoke sessions

**Severity**: Low
**File**: `src/actions/profile.ts`
**Line(s)**: 28-77, 81-110

**Problem**: `deleteAccount` needs only a valid session, with no password re-entry. `changePassword` verifies the current password, but existing JWTs stay valid afterwards (the same class as the accepted reset limitation). A leftover JWT for a deleted user also survives until it expires.

**Attack Scenario**: Someone with a stolen session cookie permanently deletes the account.

**Fix**: Require the current password for users who have one, and a typed confirmation (e.g. "DELETE") for GitHub-only users. For revocation, add a `passwordChangedAt` or `sessionVersion` column, put it in the JWT and compare it in the `jwt` callback.

#### The demo user can delete their own account

**Severity**: Low
**File**: `src/actions/profile.ts`
**Line(s)**: 81-100

**Problem**: A shared, publicly known demo credential can wipe the demo data.

**Attack Scenario**: Anyone signs in as `demo@devstash.io` and deletes the account.

**Fix**: Reject the action when `user.email === DEMO_USER_EMAIL`.

#### No upper length bounds on some inputs

**Severity**: Low
**File**: `src/lib/validations/auth.ts`
**Line(s)**: 3-7, 25-28, 53

**Problem**: `emailSchema`, `signInSchema.password` and `currentPassword` have no `.max()`, and the register route reads an unbounded JSON body. bcrypt only uses the first 72 bytes, so the main cost is memory.

**Attack Scenario**: Very large payloads waste server memory and database work.

**Fix**: Add `.max(254)` to the email and `.max(72)` to the password fields, and reject oversized bodies by `content-length` in the route.

#### Verification link verifies on GET

**Severity**: Low
**File**: `src/app/api/auth/verify-email/route.ts`
**Line(s)**: 6-20

**Problem**: A mail scanner that prefetches the link consumes the token and marks the email verified. Impact is low because the scanner already has access to the mailbox, and the reset flow already avoids this.

**Attack Scenario**: A corporate link scanner verifies the address before the user clicks.

**Fix**: Optional — have the GET show a confirmation page and make the actual verification a POST.

## Passed Checks

- Tokens are 32 bytes from `crypto.randomBytes` (256 bits, base64url).
- Only the SHA-256 hash of each token is stored.
- Reset tokens expire after 1 hour and verification tokens after 24 hours. Expiry is enforced on use.
- The reset token is claimed with `deleteMany` before the password update, so it is single use and safe on a double submit. Verification tokens are deleted on use.
- Reset and verification tokens are separated by the `reset:` prefix, and each flow rejects the other's tokens.
- The reset page only reads the token, so link scanners can't use it up.
- A password change deletes pending reset tokens, and a reset sets a fresh 12-round bcrypt hash.
- Passwords are bcrypt at 12 rounds, with an 8-character minimum and a 72-character maximum on new passwords.
- Password hashes never leave the server (`getUserProfile` returns only `hasPassword`). Nothing logs passwords or links.
- `authorize` throws `EmailNotVerified` only after the password matches, so unverified status doesn't reveal registered emails.
- Forgot-password and resend return neutral messages, and GitHub-only users get no reset mail.
- `changePassword` and `deleteAccount` use `session.user.id` and never read a user id from input. `changePassword` verifies the current password.
- `safeRedirect` blocks open redirects, and there is no `dangerouslySetInnerHTML`.
- Email HTML is escaped, and link URLs are built from `APP_URL`, not the Host header.
- The proxy protects `/dashboard` and `/profile`, and the actions re-check the session themselves.
- Inputs are validated with Zod, there is no raw SQL, and Prisma is used throughout.
- `allowDangerousEmailAccountLinking` is unset, so a pre-registered email can't be hijacked through GitHub.
- `.env*` is gitignored, except `.env.example`.

## Recommendations Summary

1. Scope all data helpers to `session.user.id` before storing real user data.
2. Add rate limiting (IP plus email) to sign-in, register, resend and forgot-password, and make the cooldown atomic.
3. Make registration non-enumerating, and equalise timing in `authorize` and the reset and resend actions.
4. Require re-authentication for account deletion, block deleting the demo user, and add session versioning to revoke JWTs after a password change, reset or delete.
5. Add `.max()` bounds to the email and password schemas and cap the register body size.
