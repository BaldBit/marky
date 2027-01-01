import { elementToMarkdown, parseHtml } from './htmlToMarkdown';

// cspell:ignore rowspan

/** A web page, or the part of it that was selected, as the bookmark or the share menu sends it. */
export type Clip = { title: string; url: string; html: string };

const CLIP_URL = '#/clip/';
/** Browsers refuse addresses that are longer than this or a bit more. */
const MAX_LENGTH = 1_000_000;
/** When the first line of a text becomes its title. */
const MAX_TITLE_LENGTH = 80;

/**
 * What the bookmark does on the page that it is pressed on. It takes what is selected, or else the article, without the
 * menus around it and what is not visible, and opens Marky with it. The text is in the part of the address that is never sent to a server.
 * It is written out as text because it runs on other sites, where nothing of this app is.
 */
const SCRIPT = `(() => {
  const selection = getSelection();
  const box = document.createElement('div');
  if (selection.rangeCount && !selection.isCollapsed) {
    for (let i = 0; i < selection.rangeCount; i++) box.append(selection.getRangeAt(i).cloneContents());
  } else {
    const articles = document.querySelectorAll('article');
    const main = articles.length === 1 ? articles[0] : document.querySelector('main, [role=main]');
    const source = main || document.body;
    const copy = source.cloneNode(true);
    const copies = [...copy.querySelectorAll('*')];
    source.querySelectorAll('*').forEach((element, index) => {
      const { display, visibility } = getComputedStyle(element);
      if (display === 'none' || visibility === 'hidden') copies[index].remove();
    });
    box.append(copy);
    if (!main) box.querySelectorAll('header').forEach((element) => element.remove());
    box.querySelectorAll('nav, aside, footer, form, dialog').forEach((element) => element.remove());
  }
  box.querySelectorAll('script, style, noscript, template, svg, iframe, button, [hidden], [aria-hidden=true]')
    .forEach((element) => element.remove());
  box.querySelectorAll('img').forEach((image) => {
    const source = image.getAttribute('data-src');
    if (source) image.setAttribute('src', source);
    if (image.src.startsWith('data:') && image.src.length > 50000) image.remove();
    else image.setAttribute('src', image.src);
  });
  box.querySelectorAll('a[href]').forEach((link) => link.setAttribute('href', link.href));
  box.querySelectorAll('*').forEach((element) => {
    for (const { name } of [...element.attributes]) {
      const isKept = ['href', 'src', 'alt', 'colspan', 'rowspan', 'start', 'align', 'type', 'checked'].includes(name);
      if (!isKept && !(name === 'class' && element.closest('pre'))) element.removeAttribute(name);
    }
  });
  const clip = encodeURIComponent(JSON.stringify([document.title, location.href, box.innerHTML]));
  if (clip.length > ${MAX_LENGTH}) alert('This page is too long for Marky. Select a part of it and try again.');
  else if (!open(APP + clip)) alert('The browser kept Marky from opening. Allow pop-ups for this site and try again.');
})()`;

/** The address of the bookmark that saves the page it is pressed on. */
export const createBookmark = (appUrl: string) =>
  `javascript:${encodeURIComponent(
    SCRIPT.replace('APP', () => JSON.stringify(appUrl + CLIP_URL)).replace(/\n\s*/g, ' ')
  )}`;

/** Reads what the bookmark put in the address. Any site can make such an address, so nothing of it is trusted. */
export const readClip = (hash: string): Clip | undefined => {
  if (!hash.startsWith(CLIP_URL)) return undefined;
  try {
    const clip: unknown = JSON.parse(decodeURIComponent(hash.slice(CLIP_URL.length)));
    if (!Array.isArray(clip) || clip.length !== 3 || clip.some((item) => typeof item !== 'string')) return undefined;
    const [title, url, html] = clip as string[];
    return { title: title.trim(), url: /^https?:\/\//i.test(url) ? url : '', html };
  } catch {
    return undefined;
  }
};

/** Whether an installed app can be in the share menu. iPhones do not allow it. */
export const isAndroid = /Android/.test(navigator.userAgent);

/** Returns the host of a link to a site, or nothing when it is not one. */
const getHost = (link: string) => {
  try {
    const { protocol, host } = new URL(link);
    return /^https?:$/.test(protocol) ? host : '';
  } catch {
    return '';
  }
};

/** Reads what the share menu put in the address: the title and link of a site, words that were selected, or any text. */
export const readShare = (search: string): Clip | undefined => {
  const params = new URLSearchParams(search);
  const [title, shared, link] = ['title', 'text', 'url'].map((name) => params.get(`share-${name}`)?.trim() ?? '');
  // Browsers put the link at the end of the text, and leave its own field empty.
  const lastWord = /\S*$/.exec(shared)![0];
  const url = [link, lastWord].find(getHost) ?? '';
  const text = (url && lastWord === url ? shared.slice(0, -url.length) : shared).trim();
  if (!title && !text && !url) return undefined;

  const box = document.createElement('div');
  if (!text && url) {
    const anchor = box.appendChild(document.createElement('a'));
    anchor.href = url;
    anchor.textContent = title || url;
  } else {
    for (const part of (text || title).split(/\n\s*\n/)) {
      const paragraph = box.appendChild(document.createElement('p'));
      part.split('\n').forEach((line, index) => {
        if (index) paragraph.append(document.createElement('br'));
        paragraph.append(line);
      });
    }
  }
  return { title: title || text.split('\n')[0].slice(0, MAX_TITLE_LENGTH) || getHost(url), url, html: box.innerHTML };
};

/** A page has its title above the text already. */
export const withoutTitle = (markdown: string, title: string) => {
  const text = markdown.trimStart();
  const heading = /^# (.+)\n*/.exec(text);
  return heading && title.startsWith(heading[1].trim()) ? text.slice(heading[0].length) : markdown;
};

export const previewClip = ({ title, html }: Clip) => withoutTitle(elementToMarkdown(parseHtml(html).body), title);
