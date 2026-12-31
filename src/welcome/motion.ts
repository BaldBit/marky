const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

export const isReduced = () => reduced.matches;

export const pause = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time));

/** Writes the text of an element letter by letter. */
export const typeInto = async (element: HTMLElement, speed: number) => {
  const text = (element.dataset.text ??= element.textContent!);
  element.classList.add('writing');
  try {
    for (let length = 1; length <= text.length; length++) {
      element.textContent = text.slice(0, length);
      await pause(speed);
    }
  } finally {
    element.classList.remove('writing');
  }
};
