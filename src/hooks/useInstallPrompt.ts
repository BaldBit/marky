import { useSyncExternalStore } from 'react';

/** Only Chromium browsers have this event. In others, the app is installed from the browser's own menu. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

let promptEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

const setPromptEvent = (event: BeforeInstallPromptEvent | null) => {
  promptEvent = event;
  listeners.forEach((listener) => listener());
};

// Listens from the start, because the event can come before the button is on the page.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  setPromptEvent(event as BeforeInstallPromptEvent);
});
window.addEventListener('appinstalled', () => setPromptEvent(null));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Returns a function that offers to install the app, or null when that is not possible or already done. */
export const useInstallPrompt = () => {
  const event = useSyncExternalStore(subscribe, () => promptEvent);
  if (!event) return null;

  return () => {
    // The browser allows each event to be used once, and sends a new one if the user declines.
    setPromptEvent(null);
    event.prompt().catch(console.error);
  };
};
