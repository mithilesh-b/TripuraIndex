# Google authentication

The active configuration is **`GOOGLE_AUTH_MODE=direct`**, using the owner's downloaded Google web OAuth client for the Tripura Index project. The exact Client ID and secret were imported into the ignored `backend/.env`, rather than transcribed from an image. No credential values are stored in frontend code or this document. Neon PostgreSQL remains the application database.

## Active Google client and callback

The downloaded client JSON registers `http://localhost:3000/api/auth/callback/google`. `GOOGLE_CALLBACK_URL` is set to that exact value. The Next.js route forwards only `code`, `state` and `error` to the backend `/api/auth/google/callback`, using a browser redirect so the backend receives its HttpOnly state cookie. This is an application route; installing NextAuth is not required.

1. **Continue with Google** starts `/api/auth/google/login`. The backend records a ten-minute, database-backed attempt in `google_auth_attempts`, with a separate browser cookie, hashed state/nonce, PKCE verifier and the exact callback URL.
2. Google returns an authorization code to the registered frontend callback, which redirects to the backend callback.
3. The backend atomically consumes the browser-bound attempt once, exchanges the code with the backend-only client secret and PKCE verifier, and verifies Google's RS256 ID token against its published signing keys. Issuer, audience, authorized party when present, expiry, verified email, subject and nonce are checked.
4. A linked identity resolves to the same application user. Tripura Index is OAuth-only (Google and Facebook), so an existing account matched by a verified provider email is adopted and any legacy password hash is cleared. Signing in with the other provider links it to the same account.
5. The backend issues its existing HttpOnly application session. `/auth/complete` exchanges that cookie for the application's frontend token, replacing stale browser tokens before continuing. Google access/refresh tokens are not persisted, and only `openid email profile` is requested.

New Google users have the `user` role. Existing users retain their user ID, bookmarks and application role. `external_identities` uniquely binds provider/issuer/subject. Facebook Login uses the same identity resolution (Graph API `id,name,email`, scopes `email,public_profile`). Legacy direct Google/Facebook users are adopted only by their already stored subject; email matching requires a verified provider email.

The Google Console screenshot shows the app in **Testing** mode. A real sign-in must use an account listed as a test user until the owner changes the project's audience settings. Automated verification reaches Google's sign-in screen without entering account credentials or granting consent.

## Optional Neon-hosted mode

`NEON_AUTH_BASE_URL` remains configured for compatibility. It is used only when `GOOGLE_AUTH_MODE=neon`, or when mode is `auto` and the Neon URL is present. The active `direct` setting explicitly takes precedence. Existing Neon identities remain stored, and their previous flow is available at `/api/auth/neon/login`; after signing in, they can link the current direct Google identity from Account.

The optional Neon-hosted flow works as follows:

1. **Continue with Google** opens the backend `/api/auth/google/login` route.
2. The backend creates a ten-minute, database-backed attempt, with separate random URL state and an HttpOnly browser cookie. It requests the Google flow from Neon's `/sign-in/social` API and redirects only to the configured Neon origin or Google.
3. Neon handles the Google OAuth handshake, then returns to `/auth/neon/callback` on the frontend with its short-lived `neon_auth_session_verifier`.
4. The callback removes verifier parameters from browser history and posts them with the application state to `/api/auth/neon/exchange`. The state must match the initiating browser's cookie and can be consumed only once.
5. The backend redeems the verifier with Neon's `/get-session`, then verifies the returned JWT's EdDSA signature using the configured service's JWKS. Issuer, audience, expiry, subject, verified email and banned status are checked. Provider role claims are never used as application roles.
6. The application finds the linked identity or creates a regular `user` account, and issues the existing Tripura Index session/cookie. Account features continue to use the application's own users, bookmarks and role checks.

This uses the hosted REST flow with PyJWT validation. The latest Neon Next.js server SDK declares Next.js 16 as its peer requirement, so it is not installed into this Next.js 14 application. No peer-dependency checks are disabled, and no framework upgrade or second frontend router is introduced.

## Existing accounts and permissions

Email/password authentication has been removed. A verified Google or Facebook email adopts an existing account and preserves the user ID, bookmarks, preferences and application role, while clearing any legacy password hash. Linking the second provider requires no password and is done from **Account → Sign-in methods**. A matching verified provider email marks the account email as verified.

New Google users receive the `user` role. Roles in Neon JWTs do not grant application admin access. External identities are namespaced by the configured Neon service and subject, with database uniqueness constraints. Application account deletion removes its linked-identity and pending link-attempt records; Neon remains the external authentication provider.

## Local setup

The backend is configured from the exact downloaded Google client JSON. Restart with:

```powershell
& './backend/start.ps1'
```

Use `http://localhost:3000/login` and choose **Continue with Google** or **Continue with Facebook**. Keep `FRONTEND_URL=http://localhost:3000` and allow that origin in backend CORS. Provider buttons are enabled from `/api/auth/providers`; `/auth/diagnostics` reports Google and Facebook configuration without showing secret values. Email/password and Apple sign-in are no longer available.

OAuth uses additive application tables: `google_auth_attempts` for the direct Google flow, `facebook_auth_attempts` for Facebook, `auth_attempts` for the optional Neon flow, and `external_identities` for account links. Startup creates them in the application schema. The managed `neon_auth` schema is not modified by the application.

## Current direct-mode verification

- The downloaded client JSON was matched to the Tripura Index project and its exact Client ID. The screenshot transcription of the secret was rejected by Google; the exact downloaded secret fixed client authentication.
- The registered callback reaches Google's normal `/v3/signin/identifier` page without `invalid_client` or `redirect_uri_mismatch`.
- All 89 backend tests, 26 frontend tests and the production frontend build passed. Tests cover browser binding, replay, PKCE, issuer/audience/authorized-party validation, nonce, expiry, verified email, role isolation, explicit linking, existing accounts, callback forwarding, and session-cookie completion.
- Live checks confirmed the running backend selects `direct`, uses the downloaded Client ID and exact registered callback, sets the browser-binding cookie, and reaches Google without a redirect mismatch. The actual frontend callback forwarded correctly; cancellation and forged callbacks were rejected, unauthenticated session exchange returned 401, Google's public signing keys loaded, and existing user counts were preserved.
- The supplied client secret was absent from publishable source files and the built browser JavaScript bundles. It remains in the ignored backend environment only.
- No real Google account credentials were entered and no user consent was submitted by the automated checks. Complete that step with a listed test user to verify the account-specific Google consent flow.

## Earlier Neon-mode verification

Verified locally on 20 December 2026:

- All 65 backend tests, 21 frontend tests and the frontend production build passed.
- A final set of 17 focused tests passed, covering Google authentication, case-insensitive existing-account protection and migration from older database snapshots.
- A browser opened the site's login page, clicked **Continue with Google** and reached `accounts.google.com` through Neon. The live API rejected a forged callback and preserved existing accounts.

No Google account credentials or consent were submitted during the automated browser check. A completed sign-in and production OAuth provider configuration remain launch checks below.

## Production setup

For the active direct flow, register the deployed frontend's `/api/auth/callback/google` URL in the same Google client, update `GOOGLE_CALLBACK_URL`, and set the real frontend/backend URLs and CORS. Use HTTPS and secure cookies, keep frontend/API on the same site or use a proxy, and complete a real sign-in with the intended Google audience. The downloaded client currently registers localhost only; no production callback has been invented.

The following provider setup applies if choosing Neon-hosted mode:

Neon enables Google with shared credentials for development by default. Before offering sign-in to public users, configure your own Google OAuth client in the Neon Console, as required by [Neon's OAuth setup guide](https://neon.com/docs/auth/guides/setup-oauth).

- Add the production frontend origin to Neon's trusted domains.
- Register the Google redirect URI displayed by Neon: `{NEON_AUTH_BASE_URL}/callback/google`.
- Store the Google Client ID and secret in the Neon provider configuration. They are not frontend variables and are not required in the application for this hosted flow.
- Set `FRONTEND_URL`, CORS and the frontend API URL to the deployed addresses. Use HTTPS and secure cookies. Frontend/backend should share a site (for example `www.tripuraindex.in` and `api.tripuraindex.in`) or use an application proxy, so SameSite=Lax cookies can accompany the exchange.
- Keep callback/session-verifier query parameters out of infrastructure access logs. The callback uses a no-referrer policy and removes those parameters immediately in the browser. Application responses never cache login results.
- Complete a real Google sign-in/consent in a browser and verify account linking before launch. Automated tests do not replace that user-controlled consent step.

References: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [Google OAuth reference](https://developers.google.com/identity/openid-connect/reference), [Neon Google OAuth](https://neon.com/docs/auth/guides/setup-oauth), [Neon JWT verification](https://neon.com/docs/auth/guides/plugins/jwt).
