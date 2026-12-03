# ThaiLotto Insight mobile

Expo and React Native client for the existing ThaiLotto Insight Web API. Android is the current release target. The iOS bundle identifier is reserved for a future native build. iPhone Home Screen uses the website URL.

Set `EXPO_PUBLIC_API_ORIGIN` to the HTTPS origin of the verified Cloudflare Worker. Keep the origin free of secrets. From this directory run `npm ci`, `npm run typecheck`, and `npm start`.

The Android preview workflow builds a self-contained debug APK. For production use an owner-controlled upload key with Play App Signing and build a signed Android App Bundle. APK previews are for device testing.

## Saved-ticket reliability and notifications

Saved tickets are stored in the app's private documents directory. Export a JSON backup from the Tickets tab and keep it outside the app before reinstalling or clearing app data. Restore by pasting the exported JSON into the backup restore field. If the saved-ticket file is malformed, the app preserves a timestamped recovery copy instead of silently treating the ticket list as empty.

Ticket checks are split into batches of at most 50. If one batch fails, successful batches are retained and the failed batch can be retried. Winner alerts are shown while the app is active and marked as notified only after the alert is issued. Native Android push uses the device FCM token with explicit opt-in. Notification taps open Home or My Tickets inside the app, and the 2-Digit analysis on the project website. Update the Firebase service account in Cloudflare and use the matching Android Firebase project for an installation test.

## Android ads

Android preview builds set `ANDROID_AD_PREVIEW=true` and use Google's official test IDs for the banner, interstitial and rewarded checks. Production builds omit that flag. Set `ADMOB_ANDROID_APP_ID` at build time for an approved production banner and configure the matching ID and banner unit in Admin. The Worker requires commercial data approval and the app requires SDK consent before loading a live banner.
