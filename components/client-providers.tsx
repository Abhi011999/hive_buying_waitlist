"use client";

import { MotionConfig } from "framer-motion";
import { SmoothScroll } from "@/components/smooth-scroll";
import { NotificationProvider } from "@/hooks/use-notifications";
import { NotificationPrompt } from "@/components/notification-prompt";
import { UnreadMessagesProvider } from "@/hooks/use-unread-messages";

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      <UnreadMessagesProvider>
        <NotificationProvider>
          {children}
          <NotificationPrompt />
        </NotificationProvider>
      </UnreadMessagesProvider>
    </MotionConfig>
  );
}
