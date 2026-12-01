/* Firebase Cloud Messaging background handler for web push.
 * The public Firebase config is fetched from the Worker; no secrets live here.
 */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

let messagingReady;
async function getMessaging() {
  if (!messagingReady) {
    messagingReady = (async () => {
      const response = await fetch("/api/push/config", { cache: "no-store" });
      if (!response.ok) throw new Error("Push config unavailable");
      const config = await response.json();
      if (!config.enabled || !config.firebase?.projectId) return null;
      firebase.initializeApp(config.firebase);
      return firebase.messaging();
    })();
  }
  return messagingReady;
}

self.addEventListener("push", event => {
  if (!event.data) return;
  let payload;
  try { payload = event.data.json(); } catch { return; }
  const notification = payload.notification || {};
  const data = payload.data || {};
  event.waitUntil(self.registration.showNotification(notification.title || data.title || "ThaiLotto Insight", {
    body: notification.body || data.body || "",
    icon: "/favicon.svg",
    badge: "/favicon.svg",
    image: notification.image || data.image || undefined,
    data: { link: data.link || "/" },
    tag: data.campaignId || "thai-lotto-update",
    renotify: false
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const link = event.notification.data?.link || "/";
  event.waitUntil((async () => {
    const target = new URL(link, self.location.origin);
    if (target.origin !== self.location.origin) return;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
