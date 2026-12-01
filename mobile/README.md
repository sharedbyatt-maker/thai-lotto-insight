# ThaiLotto Insight mobile

Expo and React Native client for the existing ThaiLotto Insight Web API. Android is the current release target. The iOS bundle identifier is reserved for a future native build. iPhone Home Screen uses the website URL.

Set `EXPO_PUBLIC_API_ORIGIN` to the HTTPS origin of the verified Cloudflare Worker. Keep the origin free of secrets. From this directory run `npm ci`, `npm run typecheck`, and `npm start`.

The Android preview workflow builds a self-contained debug APK. For production use an owner-controlled upload key with Play App Signing and build a signed Android App Bundle. APK previews are for device testing.

## Saved-ticket reliability and notifications

Saved tickets are stored in the app's private documents directory. Export a JSON backup from the Tickets tab and keep it outside the app before reinstalling or clearing app data. Restore by pasting the exported JSON into the backup restore field. If the saved-ticket file is malformed, the app preserves a timestamped recovery copy instead of silently treating the ticket list as empty.

Ticket checks are split into batches of at most 50. If one batch fails, successful batches are retained and the failed batch can be retried. Winner alerts are shown while the app is active and marked as notified only after the alert is issued. The current native app does not yet provide server-driven push delivery while the app is closed; that requires a registered push token and a secured notification delivery service.

## Server-driven notifications and Android ads

The Worker backend now exposes:
- `POST /api/push/register` to register an FCM token as `{token, platform:"android", deviceId}`.
- `GET /api/mobile/config` to read the Admin-managed AdMob App ID, six ad-unit IDs, and test/live switch.

The current Expo app has not yet integrated the native notification or Google Mobile Ads SDK. Before Android push can work while the app is backgrounded/closed, add an Expo-compatible native notifications module, request notification permission, obtain the Android FCM device token, register it with the endpoint above, and re-register whenever the token rotates. Handle notification taps by navigating to the `link` data field.

Before Android ads can render, add the Google Mobile Ads SDK and App ID to the native Android build, fetch `/api/mobile/config`, and map the configured unit IDs to the matching Banner, Native, Interstitial, Rewarded, Rewarded Interstitial and App Open formats. Keep test mode enabled during development. The backend configuration by itself does not display ads in an APK.
