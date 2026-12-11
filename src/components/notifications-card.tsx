"use client";

import { T } from "@/components/i18n/lang-provider";
import { useEffect, useState, useTransition } from "react";
import { registerServiceWorker } from "@/components/app-runtime";
import { Icon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { removeDevice, saveDevice, sendTest } from "@/modules/notifications/actions";

type State = "checking" | "unsupported" | "blocked" | "off" | "on";

function keyBytes(base64url: string) {
  const s = atob(base64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (base64url.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function registration() {
  if (process.env.NODE_ENV !== "production") await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  else await registerServiceWorker();
  return navigator.serviceWorker.ready;
}

/** Switch phone notifications on or off for this device. */
export function NotificationsCard({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("checking");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported" as const;
      if (Notification.permission === "denied") return "blocked" as const;
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      return sub ? ("on" as const) : ("off" as const);
    })()
      .then((s) => live && setState(s))
      .catch(() => live && setState("off"));
    return () => {
      live = false;
    };
  }, []);

  const switchOn = () =>
    start(async () => {
      setNote(null);
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "blocked" : "off");
          return;
        }
        const reg = await registration();
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
        const res = await saveDevice(sub.toJSON());
        if (!res.ok) {
          setNote(res.message);
          return;
        }
        setState("on");
      } catch {
        setNote("This browser couldn't switch notifications on.");
      }
    });

  const switchOff = () =>
    start(async () => {
      setNote(null);
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removeDevice(sub.endpoint);
        await sub.unsubscribe().catch(() => {});
      }
      setState("off");
    });

  const test = () =>
    start(async () => {
      const res = await sendTest();
      setNote(res.ok ? "Sent. It should arrive in a few seconds." : res.message);
    });

  return (
    <div className="space-y-3">
      {state === "unsupported" ? (
        <p className="text-sm text-ink-soft">
          <T>This browser can&apos;t show notifications. On iPhone, first add Meridian to your home screen (Share, then &ldquo;Add to Home Screen&rdquo;) and open it from there.</T>
        </p>
      ) : state === "blocked" ? (
        <p className="text-sm text-ink-soft">
          <T>Notifications are blocked for Meridian in this browser. Allow them in the site settings (the icon left of the web address), then come back.</T>
        </p>
      ) : state === "on" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700">
            <Icon name="check" className="h-4 w-4" /> <T>On for this device</T>
          </span>
          <span className="ml-auto flex gap-2">
            <button type="button" disabled={pending} onClick={test} className={buttonClasses("secondary", "sm")}>
              <T>Send a test</T>
            </button>
            <button type="button" disabled={pending} onClick={switchOff} className={buttonClasses("ghost", "sm")}>
              <T>Switch off</T>
            </button>
          </span>
        </div>
      ) : (
        <button type="button" disabled={pending || state === "checking"} onClick={switchOn} className={buttonClasses("primary")}>
          <Icon name="bell" className="h-4 w-4" />
          {pending ? "Switching on…" : "Switch on for this device"}
        </button>
      )}
      {note ? <p role="status" className="text-sm text-ink-soft">{note}</p> : null}
    </div>
  );
}
