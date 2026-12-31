import { isReduced } from '@utils/motion';

/**
 * The small copy of the app at the top. Its scenes are animated by the styles, and so is the bar under the name of a
 * feature: when that is full, the next scene starts. This way, holding the animations holds everything.
 */
export const setUpDemo = (demo: HTMLElement) => {
  const scenes = Array.from(demo.querySelectorAll('.view'));
  const picks = Array.from(demo.querySelectorAll<HTMLElement>('.picks button'));
  const hold = demo.querySelector<HTMLElement>('.replay')!;
  let current = 0;
  let isHeld = false;
  let isSeen = true;

  const show = (index: number) => {
    current = index;
    demo.dataset.scene = String(index);
    demo.classList.toggle('phone', picks[index].dataset.phone !== undefined);
    scenes.forEach((scene, i) => scene.classList.toggle('on', i === index));
    picks.forEach((pick, i) => pick.setAttribute('aria-pressed', String(i === index)));
  };
  const update = () => {
    demo.classList.toggle('held', isHeld || !isSeen);
    hold.textContent = isHeld ? 'Continue' : 'Pause';
  };

  picks.forEach((pick, index) => {
    pick.addEventListener('click', () => {
      show(index);
      isHeld = false;
      update();
    });
    pick.addEventListener('animationend', () => index === current && show((index + 1) % scenes.length));
  });
  hold.addEventListener('click', () => {
    isHeld = !isHeld;
    update();
  });
  new IntersectionObserver(([entry]) => {
    isSeen = entry.isIntersecting;
    update();
  }).observe(demo);

  // Without motion nothing moves on by itself, and each scene shows how it ends.
  hold.hidden = isReduced();
  show(0);
};
