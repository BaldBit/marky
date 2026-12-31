import '@fontsource-variable/urbanist/wght.css';
import './welcome.css';

import { canInstall, install, subscribeToInstallPrompt } from '@utils/installPrompt';

import { setUpDemo } from './demo';
import { isReduced } from '@utils/motion';

import { pause, typeInto } from './motion';

const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector));
const one = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;

// Without this script nothing is hidden, so the page can be read either way.
document.documentElement.classList.add('js');

/** Runs once for each element, when it comes into sight. */
const whenSeen = (elements: Element[], onSeen: (element: Element) => void, threshold = 0.25) => {
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        onSeen(target);
      }),
    { threshold }
  );
  elements.forEach((element) => observer.observe(element));
};

whenSeen(all('[data-reveal]'), (element) => element.classList.add('seen'), 0.15);
whenSeen(all('[data-play]'), async (element) => {
  const typed = element.querySelector<HTMLElement>('[data-type]');
  if (typed && !isReduced()) {
    element.classList.add('typing');
    await typeInto(typed, 90);
    await pause(200);
  }
  element.classList.add('seen');
});

setUpDemo(one('#demo'));

/* The story: the stage shows the scene of the step that is being read. */
const scenes = all('.scene');
const steps = all('.steps > li');
const showStep = (index: number) => {
  scenes.forEach((scene, i) => scene.classList.toggle('on', i === index));
  steps.forEach((step, i) => step.classList.toggle('on', i === index));
};
const stepObserver = new IntersectionObserver(
  (entries) => entries.forEach((entry) => entry.isIntersecting && showStep(steps.indexOf(entry.target as HTMLElement))),
  // On small screens the stage covers the upper half, so a step starts lower.
  { rootMargin: window.matchMedia('(max-width: 900px)').matches ? '-82% 0px -17% 0px' : '-55% 0px -44% 0px' }
);
steps.forEach((step) => stepObserver.observe(step));
// The first one starts when the stage is in sight, unless the page opened further down.
whenSeen([one('.stage')], () => scenes.some((scene) => scene.classList.contains('on')) || showStep(0), 0.5);

/* What follows the scroll position. */
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => value * value * (3 - 2 * value);
const board = one('.board');
const traveler = one('.traveler');
const ghosts = all('.ghost');
const tasks = all('.tasks li');

const moveBoard = (progress: number) => {
  const first = ease(clamp((progress - 0.12) / 0.28));
  const second = ease(clamp((progress - 0.55) / 0.28));
  const [start, middle, end] = ghosts.map((ghost) => ghost.getBoundingClientRect());
  const origin = board.getBoundingClientRect();
  const between = (key: 'left' | 'top') =>
    start[key] + (middle[key] - start[key]) * first + (end[key] - middle[key]) * second - origin[key];
  const lift = Math.sin(first * Math.PI) + Math.sin(second * Math.PI);

  traveler.style.width = `${start.width}px`;
  traveler.style.transform = `translate(${between('left')}px, ${between('top') - lift * 14}px) rotate(${lift * 4}deg)`;
  traveler.classList.toggle('lifted', lift > 0.05);
  tasks.forEach((task, index) => task.classList.toggle('tick', progress > 0.2 + index * 0.27));
};

const pinned = one('[data-pin]');
const scrubbed = all('[data-scrub]');
const marks = all('.mark');
let isPlanned = false;
const update = () => {
  isPlanned = false;
  const height = window.innerHeight;
  const pin = pinned.getBoundingClientRect();
  // Every step of the board is at its end for those who asked for less motion.
  moveBoard(isReduced() ? 1 : clamp(-pin.top / Math.max(1, pin.height - height)));
  scrubbed.forEach((element) => {
    const { top } = element.getBoundingClientRect();
    element.style.setProperty('--p', String(isReduced() ? 1 : ease(clamp((height - top) / (height * 0.85)))));
  });
  if (!isReduced()) {
    marks.forEach((mark) => {
      const { top, height: size } = mark.parentElement!.getBoundingClientRect();
      if (top < height && top + size > 0) mark.style.setProperty('--scroll', String(top / height));
    });
  }
  document.documentElement.classList.toggle('scrolled', window.scrollY > 20);
};
const plan = () => {
  if (isPlanned) return;
  isPlanned = true;
  requestAnimationFrame(update);
};
window.addEventListener('scroll', plan, { passive: true });
window.addEventListener('resize', plan);
document.fonts.ready.then(plan);
update();

/* The capsules of the logo lean away from the pointer. */
window.addEventListener(
  'pointermove',
  ({ clientX, clientY, pointerType }) => {
    if (pointerType !== 'mouse' || isReduced()) return;
    const { style } = document.documentElement;
    style.setProperty('--x', String(clientX / window.innerWidth - 0.5));
    style.setProperty('--y', String(clientY / window.innerHeight - 0.5));
  },
  { passive: true }
);

/* Earlier versions. */
const VERSIONS = [
  { when: 'Three weeks ago', parts: ['We launch in ', 'March', '.'] },
  { when: 'Last week', parts: ['We launch in ', 'March', ', in ', 'two markets', '.'] },
  { when: 'Yesterday', parts: ['We launch in ', 'April', ', in ', 'two markets', '.'] },
  { when: 'Now', parts: ['We launch in ', 'April', ', in ', 'all markets', '.'] },
];
one<HTMLInputElement>('#time').addEventListener('input', ({ target }) => {
  const { when, parts } = VERSIONS[Number((target as HTMLInputElement).value)];
  one('#when').textContent = when;
  one('#version').replaceChildren(
    ...parts.map((part, index) => {
      if (index % 2 === 0) return part;
      const changed = document.createElement('ins');
      changed.textContent = part;
      return changed;
    })
  );
});

/* The connection and the lock. */
const toggle = (button: HTMLElement) => {
  const isOn = button.getAttribute('aria-checked') !== 'true';
  button.setAttribute('aria-checked', String(isOn));
  return isOn;
};
const connection = one('#connection');
connection.addEventListener('click', () => {
  const isOnline = toggle(connection);
  one('#private').classList.toggle('offline', !isOnline);
  one('#offline-text').textContent = isOnline
    ? 'Connected. Marky does not need it.'
    : 'No connection. You can still write, search and save.';
});

const SIGNS = 'QxZ7aK9mW3+fR/8bT5=eJ2';
const secret = one('#secret');
const secretText = secret.textContent!;
let lockRun = 0;
one('#lock').addEventListener('click', async ({ currentTarget }) => {
  const isLocked = toggle(currentTarget as HTMLElement);
  const run = ++lockRun;
  const sign = () => SIGNS[Math.floor(Math.random() * SIGNS.length)];
  // Turns into signs, or back, from the start to the end.
  for (let done = isReduced() ? secretText.length : 0; done <= secretText.length; done++) {
    if (run !== lockRun) return;
    secret.textContent = Array.from(secretText, (letter, index) => (index < done === isLocked ? sign() : letter)).join(
      ''
    );
    await pause(16);
  }
  secret.classList.toggle('locked', isLocked);
});

/* Light and dark. */
const compare = one('.compare');
one<HTMLInputElement>('input', compare).addEventListener('input', ({ target }) =>
  compare.style.setProperty('--dark', `${(target as HTMLInputElement).value}%`)
);

/* The list of features. */
const features = all('.feature').map((element) => ({ element, text: element.textContent!.toLowerCase() }));
one<HTMLInputElement>('.filter input').addEventListener('input', ({ target }) => {
  const words = (target as HTMLInputElement).value.toLowerCase().split(/\s+/).filter(Boolean);
  const found = features.filter(({ element, text }) => {
    const isFound = words.every((word) => text.includes(word));
    element.hidden = !isFound;
    return isFound;
  });
  all('.group').forEach((group) => (group.hidden = !group.querySelector('.feature:not([hidden])')));
  one('.none').hidden = !!found.length;
  one('#found').textContent = words.length
    ? `${found.length} ${found.length === 1 ? 'feature' : 'features'} found`
    : '';
});

/* Installing and bookmarking. A page may not add a bookmark itself, so this one tells how. */
const { userAgent, maxTouchPoints } = navigator;
const isApple = /Mac|iPhone|iPad/.test(userAgent);
const isIos = /iPhone|iPad/.test(userAgent) || (isApple && maxTouchPoints > 1);
const isPhone = isIos || /Android/.test(userAgent);
const isSafari = /Safari/.test(userAgent) && !/Chrome|Chromium|Edg|Android/.test(userAgent);

const describeInstall = () => {
  if (isIos) return 'Press the Share button of your browser, then Add to Home Screen.';
  if (isPhone) return 'Open the menu of your browser, then pick Install app or Add to Home screen.';
  if (isSafari) return 'In the menu bar, pick File, then Add to Dock.';
  if (/Firefox/.test(userAgent))
    return 'Not every version of Firefox can install web apps. Open this page in Chrome, Edge or Safari to install Marky, or bookmark it here.';
  return 'Press the install icon at the end of the address bar, or look for Install in the menu of your browser. If you have installed Marky before, it is among your other apps.';
};

const installDialog = one<HTMLDialogElement>('#install');
// The browser may only offer it after a while, also when this is already open.
const showInstallOffer = () => {
  one('#install-now').hidden = !canInstall();
  one('#install-how').textContent = canInstall()
    ? 'Marky gets its own icon and window, and opens without a connection.'
    : describeInstall();
};
subscribeToInstallPrompt(showInstallOffer);
one('#install-now').addEventListener('click', () => {
  installDialog.close();
  install();
});
all('[data-install]').forEach((button) =>
  button.addEventListener('click', () => {
    if (canInstall()) return install();
    showInstallOffer();
    installDialog.showModal();
  })
);
// The browser can move this page into the window of the new app, where the wiki is expected.
window.addEventListener('appinstalled', () => location.replace('../'));

all('[data-bookmark]').forEach((button) =>
  button.addEventListener('click', () => {
    one('#bookmark-how').textContent = isPhone
      ? 'Open Marky with the button below, then add a bookmark from the menu or Share button of your browser.'
      : `Drag this button to your bookmarks bar to open Marky from there. To save this page instead, close this and press ${
          isApple ? 'Cmd' : 'Ctrl'
        }+D.`;
    one<HTMLDialogElement>('#bookmark').showModal();
  })
);
all<HTMLDialogElement>('dialog').forEach((dialog) =>
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog || (target as Element).matches('[data-close]')) dialog.close();
  })
);
