const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

export const isReduced = () => reduced.matches;

/** Starts fast and settles slowly, so that nothing feels late. */
export const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

const GLIDE = 'glide';

export type Places = Map<Element, DOMRect>;

/** Where elements are, to `glide` from there after a change. */
export const getPlaces = (elements: Iterable<Element>): Places =>
  new Map(Array.from(elements, (element) => [element, element.getBoundingClientRect()]));

const isInSight = ({ top, bottom }: DOMRect) => bottom > 0 && top < window.innerHeight;

/** Moves elements from where they were to where they are now. Those that were not there appear. */
export const glide = (before: Places, elements: Iterable<Element>) => {
  if (isReduced()) return;
  const all = Array.from(elements);
  // One that is still moving would not be measured at its place.
  all.forEach((element) =>
    element
      .getAnimations()
      .filter(({ id }) => id === GLIDE)
      .forEach((animation) => animation.cancel())
  );

  getPlaces(all).forEach((to, element) => {
    const from = before.get(element);
    // Long lists would be slow with all of them moving.
    if (!isInSight(to) && !(from && isInSight(from))) return;
    if (!from) {
      element.animate({ opacity: [0, 1], scale: [0.94, 1] }, { id: GLIDE, duration: 260, easing: EASE_OUT });
      return;
    }
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
    element.animate({ translate: [`${x}px ${y}px`, '0 0'] }, { id: GLIDE, duration: 320, easing: EASE_OUT });
  });
};
