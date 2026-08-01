import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Header } from "~/components/Header";
import { Footer } from "~/components/Footer";
import { ChatBubble } from "~/components/ChatBubble";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Mr. Trashcan — Trash Day, Handled." },
      {
        name: "description",
        content:
          "Mr. Trashcan takes the hassle out of trash day. We handle taking your bins to the curb and bringing them back — on your schedule, with photo verification, smart notifications, and a seamless digital experience.",
      },
      { name: "theme-color", content: "#059669" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Mr. Trashcan" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "google-signin-client_id", content: "YOUR_GOOGLE_CLIENT_ID" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "apple-touch-icon", href: "/icon-192x192.png" },
    ],
    scripts: [
      { src: "https://accounts.google.com/gsi/client", async: true, defer: true },
    ],
  }),
  notFoundComponent: () => (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="text-6xl">🗑️</span>
      <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="text-slate-600">This bin is empty — nothing to see here.</p>
      <a href="/" className="btn-primary mt-2">
        Go home
      </a>
    </div>
  ),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Header />
        <main className="min-h-dvh pt-16 pb-20 md:pb-0">{children}</main>
        <Footer />
        <StickyContact />
        <ChatBubble />
        <PwaInstallPrompt />
        <Scripts />
      </body>
    </html>
  );
}

/** Sticky contact buttons — floating at the bottom of the screen on mobile */
function StickyContact() {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden">
      <div className="flex gap-2 px-3 py-2">
        <a href="tel:+12014860347" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
          📞 Call
        </a>
        <a href="sms:+12014860347" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
          💬 Text
        </a>
        <Link to="/signup" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
          🗑️ Get Quote
        </Link>
      </div>
    </div>
  );
}

/** PWA install prompt — shows an inline banner on supported browsers */
function PwaInstallPrompt() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
(function() {
  'use strict';
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    deferredPrompt = e;
  });
  window.addEventListener('appinstalled', function() {
    deferredPrompt = null;
  });
  window.__PWA_INSTALL__ = function() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function(result) {
      deferredPrompt = null;
    });
  };
})();
`.trim(),
      }}
    />
  );
}
