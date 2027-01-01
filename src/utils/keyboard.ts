const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** Writes a shortcut the way that this device does. The key can have "Shift+" before it. */
export const formatShortcut = (key: string) => (isMac ? `⌘${key.replace('Shift+', ' + Shift + ')}` : `Ctrl+${key}`);

export const isEditingText = () => !!document.activeElement?.closest('.marky-content, .marky-source');
export const hasSelectedText = () => isEditingText() && !!window.getSelection()?.toString();

/** Remembers where the keyboard is, with the selected text, and returns a function that puts it back there. */
export const keepFocus = () => {
  const element = document.activeElement as HTMLElement | null;
  const selection = window.getSelection();
  const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;

  return () => {
    if (!element?.isConnected || element === document.body) return;
    element.focus({ preventScroll: true });
    if (!range || !element.isContentEditable || !element.contains(range.commonAncestorContainer)) return;
    selection!.removeAllRanges();
    selection!.addRange(range);
  };
};
