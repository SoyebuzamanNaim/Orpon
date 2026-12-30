"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "./ui";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function subscribeNetwork(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function PwaControls() {
  const online = useSyncExternalStore(
    subscribeNetwork,
    () => navigator.onLine,
    () => true,
  );
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [update, setUpdate] = useState<ServiceWorker | null>(null);
  const [message, setMessage] = useState("");
  const reloadAfterUpdate = useRef(false);
  useEffect(() => {
    const offerInstall = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallEvent);
    };
    const installed = () => setInstall(null);
    window.addEventListener("beforeinstallprompt", offerInstall);
    window.addEventListener("appinstalled", installed);
    if (!("serviceWorker" in navigator))
      return () => {
        window.removeEventListener("beforeinstallprompt", offerInstall);
        window.removeEventListener("appinstalled", installed);
      };
    let stopped = false;
    const controllerChanged = () => {
      if (reloadAfterUpdate.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      controllerChanged,
    );
    if (process.env.NODE_ENV === "production") {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          if (stopped) return;
          if (registration.waiting) setUpdate(registration.waiting);
          registration.addEventListener("updatefound", () => {
            const worker = registration.installing;
            worker?.addEventListener("statechange", () => {
              if (
                !stopped &&
                worker.state === "installed" &&
                registration.active
              )
                setUpdate(worker);
            });
          });
          void registration.update().catch(() => undefined);
        })
        .catch(() => {
          // Installation is progressive enhancement; ordinary online flows work.
        });
    } else {
      void navigator.serviceWorker
        .getRegistrations()
        .then(async (registrations) => {
          for (const registration of registrations) {
            const worker =
              registration.active ??
              registration.waiting ??
              registration.installing;
            if (worker && new URL(worker.scriptURL).pathname === "/sw.js")
              await registration.unregister();
          }
          for (const key of await caches.keys())
            if (key.startsWith("orpon-public-")) await caches.delete(key);
        })
        .catch(() => undefined);
    }
    return () => {
      stopped = true;
      window.removeEventListener("beforeinstallprompt", offerInstall);
      window.removeEventListener("appinstalled", installed);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        controllerChanged,
      );
    };
  }, []);

  async function installApp() {
    if (!install) return;
    try {
      await install.prompt();
      const choice = await install.userChoice;
      setMessage(
        choice.outcome === "accepted"
          ? "Installation requested. Your browser will confirm when it is ready."
          : "You can keep using Orpon in your browser.",
      );
    } catch {
      setMessage(
        "Use your browser’s Add to Home Screen option when available.",
      );
    } finally {
      setInstall(null);
    }
  }

  return (
    <>
      {!online && (
        <div className="connectivity-banner" role="alert">
          <strong>You are offline.</strong> Changes are paused. Reconnect and
          refresh before requesting, approving or confirming a handover.
        </div>
      )}
      {(install || update || message) && (
        <div className="pwa-controls actions">
          {install && (
            <Button variant="secondary" onClick={() => void installApp()}>
              Install Orpon
            </Button>
          )}
          {update && (
            <>
              <p>
                An update is ready. Finish or copy any unsaved work before
                loading it.
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  reloadAfterUpdate.current = true;
                  update.postMessage({ type: "ACTIVATE_UPDATE" });
                }}
              >
                Load update
              </Button>
            </>
          )}
          {message && <p role="status">{message}</p>}
        </div>
      )}
    </>
  );
}
