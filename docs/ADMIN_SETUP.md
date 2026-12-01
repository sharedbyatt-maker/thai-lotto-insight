# ThaiLotto Insight — Admin initialization

## One-time first-admin setup

The first administrator is created only once. Public registration is not available.

1. Deploy the migration and Worker version that contains the Admin System.
2. In Cloudflare Dashboard, open **Workers & Pages → thai-lotto-insight → Settings → Variables and Secrets**.
3. Add a **Secret** named \`ADMIN_BOOTSTRAP_TOKEN\`. Generate a random value of at least 32 bytes (for example, \`openssl rand -hex 32\`). Do not commit it or paste it into chat.
4. Open \`/admin/setup\` over HTTPS. Enter that one-time token, the administrator email, and a unique password of at least 12 characters.
5. The first account is fixed to the single-admin slot. The setup endpoint refuses all later account-creation attempts.
6. After successful setup, remove \`ADMIN_BOOTSTRAP_TOKEN\` from Worker secrets. The account can change its password from **Admin → Ads Management → Change admin password**.

If the password is lost after the bootstrap secret has been removed, restore access through a controlled Cloudflare D1/Worker maintenance procedure; do not expose a public password-reset endpoint.

## Security model

- Passwords are salted PBKDF2-HMAC-SHA-256 hashes; plaintext passwords are never stored.
- Browser sessions use a random opaque token in a \`__Host-\` Secure, HttpOnly, SameSite=Strict cookie. Only its SHA-256 hash is stored in D1.
- Sessions expire after 12 hours. Password changes revoke all existing sessions.
- Failed login attempts are rate-limited per client IP in D1 (five failures per 15-minute window).
- Admin browser APIs require a same-origin request and a valid session. The scheduled sync token is accepted only by the historical sync and draw-sync endpoints, not by Ads Management.
- No public admin registration or password-reset email service is included; this keeps the initial deployment free-first and avoids storing email-provider credentials.

## Advertising

- Direct banner campaigns support HTTPS image URLs and HTTPS destination URLs, placement, status, device targeting, scheduling, and priority. Banner images are referenced by URL; this release does not provision an R2 upload bucket.
- Google AdSense requires an approved publisher account, a \`ca-pub-...\` publisher ID, and a numeric ad-unit slot ID. Ads are loaded only after the visitor accepts optional advertising cookies.
- For visitors in regions where Google requires a certified Consent Management Platform, configure an approved Google-certified CMP before enabling AdSense. The site's basic cookie preference is not represented as a Google-certified CMP.
- Impression/click events are not written individually to D1, avoiding per-view write amplification and daily quota exhaustion.
- Ads are globally disabled by default. Create campaigns and explicitly enable the provider and master switch after reviewing the live placements.

## Push notifications (Firebase Cloud Messaging)

The push system uses Firebase Cloud Messaging for web and Android tokens. The database stores device tokens and campaign delivery counts. Users must explicitly opt in on the website or install an Android app build that registers its FCM token. A browser being closed is supported by the Firebase service worker; delivery still depends on browser/OS notification permissions and device connectivity.

In **Admin → Push notifications → Firebase connection**, paste the following Firebase web-app configuration values (they are public web-client configuration, not server secrets):
- `FIREBASE_API_KEY`
- `FIREBASE_AUTH_DOMAIN`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_STORAGE_BUCKET` (optional)
- `FIREBASE_MESSAGING_SENDER_ID`
- `FIREBASE_APP_ID`
- `FIREBASE_VAPID_KEY` (Firebase Console → Project settings → Cloud Messaging → Web Push certificates)

Configure `FCM_SERVICE_ACCOUNT_JSON` as a Cloudflare Worker **Secret**, using a service-account JSON with permission to send Firebase Cloud Messaging messages. This is the only Firebase value that must remain server-side. Never put this JSON in GitHub source, a public variable, or the browser. The Worker exchanges it for a short-lived OAuth access token using WebCrypto and sends through the FCM HTTP v1 API.

The website displays an **Enable notifications** opt-in in its footer. Permission is requested only after a visitor clicks. In Firebase Console, add the production website hostname to the relevant Firebase project authorized domains if your project setup requires it.

## Android app integration requirements

This repository contains the website/Worker backend, not the native Android project. The backend endpoints are ready for the native app to integrate:
- `GET /api/mobile/config` returns the current AdMob app/unit IDs and test/live flags.
- `POST /api/push/register` accepts JSON `{token, platform:"android", deviceId}`; call it after obtaining an FCM registration token and again whenever Firebase rotates that token.
- The Android app must handle notification taps and open the supplied `link` (same-site relative path).

The Admin → Android · AdMob page stores App ID plus Banner, Native, Interstitial, Rewarded, Rewarded Interstitial and App Open unit IDs. The App ID must also be added to the Android app's manifest as required by the Google Mobile Ads SDK. The native app must fetch the config endpoint and load the SDK placements; changing the server configuration alone does not install the SDK into an already-published APK.

Keep Test ads mode enabled until the Android SDK integration has been tested with Google's official test ad unit IDs. Only switch to Live after the app release is approved and the AdMob account/ad units are ready. Do not click your own live ads or encourage users to click ads.
