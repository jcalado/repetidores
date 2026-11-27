'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker (offline support, push notifications) and keeps the
 * browser's own "install app" mini-infobar from appearing. There is deliberately no
 * install banner: it covered the filters on a first visit on phones. Users who want
 * the app can still install it from the browser menu.
 */
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let updateInterval: ReturnType<typeof setInterval> | undefined;

    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('[PWA] SW registered:', registration.scope);
        // Check for updates periodically
        updateInterval = setInterval(() => {
          registration.update();
        }, 60 * 60 * 1000); // Check every hour
      })
      .catch((error) => {
        console.log('[PWA] SW registration failed:', error);
      });

    return () => {
      if (updateInterval) clearInterval(updateInterval);
    };
  }, []);

  // Suppress Chrome's automatic install mini-infobar on mobile.
  useEffect(() => {
    const suppress = (e: Event) => e.preventDefault();
    window.addEventListener('beforeinstallprompt', suppress);
    return () => window.removeEventListener('beforeinstallprompt', suppress);
  }, []);

  return null;
}
