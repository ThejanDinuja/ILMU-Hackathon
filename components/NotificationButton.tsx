"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { api } from "@/lib/api";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export function NotificationButton() {
  const [status, setStatus] = useState<
    "idle" | "enabled" | "denied" | "unsupported"
  >("idle");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("Notification" in window)
    ) {
      setStatus("unsupported");
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {});

    if (Notification.permission === "granted") setStatus("enabled");
    else if (Notification.permission === "denied") setStatus("denied");
  }, []);

  async function handleEnable() {
    if (status === "unsupported" || busy) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (vapidKey && "pushManager" in reg) {
        const existing = await reg.pushManager.getSubscription();
        const sub =
          existing ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidKey),
          }));
        await api.subscribeNotifications(sub.toJSON());
      } else {
        await api.subscribeNotifications({ endpoint: "mock://local-device" });
        await reg.showNotification("FreshKeep alerts enabled", {
          body: "We'll remind you before your groceries expire.",
          icon: "/icon.svg",
          data: { url: "/expiring" },
        });
      }

      setStatus("enabled");
    } catch {
      setStatus("idle");
    } finally {
      setBusy(false);
    }
  }

  if (status === "unsupported") return null;

  return (
    <button
      type="button"
      onClick={handleEnable}
      disabled={busy || status === "denied"}
      aria-label="Enable expiry notifications"
      title={
        status === "enabled"
          ? "Notifications enabled"
          : status === "denied"
            ? "Notifications blocked in browser"
            : "Enable expiry alerts"
      }
      className={`rounded-lg border p-2 transition-colors ${
        status === "enabled"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
      } disabled:opacity-50`}
    >
      {status === "enabled" ? (
        <BellRing className="h-4 w-4" />
      ) : status === "denied" ? (
        <BellOff className="h-4 w-4" />
      ) : (
        <Bell className="h-4 w-4" />
      )}
    </button>
  );
}