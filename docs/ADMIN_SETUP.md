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
