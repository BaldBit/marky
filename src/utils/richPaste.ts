import { addImages } from '@db/index';
import { StoredImage } from '@type/workspace.types';

import { elementToMarkdown, parseHtml } from './htmlToMarkdown';
import { decodeDataUrl, newImage } from './images';
import { imageLink } from './links';

const DOWNLOAD_TIMEOUT = 4000;

/** Downloads an image from another site. Many sites do not allow this, and then the image stays a link to the site. */
const downloadImage = async (url: string) => {
  try {
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT),
    });
    const type = response.headers.get('content-type')?.split(';')[0] ?? '';
    if (!response.ok || !type.startsWith('image/')) return undefined;

    return newImage('', type, new Uint8Array(await response.arrayBuffer()));
  } catch {
    return undefined;
  }
};

/** Whether copied HTML has something to convert, and is not only the wrapper that browsers put around an image. */
export const hasText = (html: string) => !!parseHtml(html).body.textContent?.trim();

export type PasteResult = { markdown: string; online: number; missing: number };

/**
 * Converts copied content to markdown and stores its images. Counts the images that stayed links to another site,
 * and those that were left out because a web page may not read them, such as files that Word refers to.
 */
export const convertCopiedHtml = async (html: string): Promise<PasteResult> => {
  const { body } = parseHtml(html);
  const stored: StoredImage[] = [];
  let online = 0;
  let missing = 0;

  await Promise.all(
    Array.from(body.querySelectorAll('img'), async (element) => {
      const src = element.getAttribute('src') ?? '';
      const isOnline = /^https?:/i.test(src);
      const image = isOnline ? await downloadImage(src) : decodeDataUrl(src);

      if (image) {
        stored.push(image);
        element.setAttribute('src', imageLink(image.id));
      } else if (isOnline) {
        online++;
      } else {
        missing++;
        element.remove();
      }
    })
  );
  if (stored.length) await addImages(stored);

  return { markdown: elementToMarkdown(body), online, missing };
};
