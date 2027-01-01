const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

export const isReduced = () => reduced.matches;

/** Starts fast and settles slowly, so that nothing feels late. */
export const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** The latest glide of each element. Asking the browser for it takes seconds in a list of thousands. */
const glides = new WeakMap<Element, Animation>();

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
  all.forEach((element) => glides.get(element)?.cancel());

  getPlaces(all).forEach((to, element) => {
    const from = before.get(element);
    // Long lists would be slow with all of them moving.
    if (!isInSight(to) && !(from && isInSight(from))) return;
    if (!from) {
      glides.set(element, element.animate({ opacity: [0, 1], scale: [0.94, 1] }, { duration: 260, easing: EASE_OUT }));
      return;
    }
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
    glides.set(element, element.animate({ translate: [`${x}px ${y}px`, '0 0'] }, { duration: 320, easing: EASE_OUT }));
  });
};
