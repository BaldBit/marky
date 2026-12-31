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

export const subscribeToInstallPrompt = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const canInstall = () => !!promptEvent;

/** Offers to install the app. The browser allows each event to be used once, and sends a new one if the user declines. */
export const install = () => {
  const event = promptEvent;
  setPromptEvent(null);
  event?.prompt().catch(console.error);
};
