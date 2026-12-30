"use client";

import { useState, useEffect } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Check if it's Safari on iOS (which doesn't support web notifications without PWA)
const isIOSSafari = () => {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const iOS = !!ua.match(/iPad/i) || !!ua.match(/iPhone/i);
  const webkit = !!ua.match(/WebKit/i);
  const iOSSafari = iOS && webkit && !ua.match(/CriOS/i) && !ua.match(/FxiOS/i);
  return iOSSafari;
};

// Check if running as PWA (standalone mode)
const isPWA = () => {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true
  );
};

export function NotificationPrompt() {
  const [show, setShow] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission>("default");

  useEffect(() => {
    // Check for iOS Safari
    if (isIOSSafari() && !isPWA()) {
      // Don't show notification prompt on iOS Safari (not supported)
      return;
    }

    if (!("Notification" in window)) return;

    // Show prompt if permission not yet decided and user hasn't dismissed
    const dismissed = localStorage.getItem("notification-prompt-dismissed");
    if (Notification.permission === "default" && !dismissed) {
      // Delay showing the prompt
      const timer = setTimeout(() => setShow(true), 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleEnable = async () => {
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      setShow(false);

      if (result === "granted") {
        // Show a test notification
        new Notification("Notifications enabled!", {
          body: "You'll now receive updates when someone messages in your groups.",
          icon: "/favicon.svg",
        });
      }
    } catch (e) {
      console.warn("Notification permission error:", e);
      setShow(false);
    }
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem("notification-prompt-dismissed", "true");
  };

  // Don't show on iOS Safari (not supported without PWA)

  if (!show || permission !== "default") return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 lg:bottom-4 sm:left-auto sm:right-4 sm:w-80">
      <div className="neo-surface rounded-2xl p-4">
        <button
          onClick={handleDismiss}
          aria-label="Dismiss notification prompt"
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full neo-gold">
            <Bell className="h-5 w-5 text-honey-ink" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-foreground">
              Enable notifications
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Get updates when your groups reach milestones or receive new
              messages.
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                onClick={handleEnable}
                className="h-8 rounded-full text-xs">
                Enable
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDismiss}
                className="h-8 rounded-full text-xs">
                Not now
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
