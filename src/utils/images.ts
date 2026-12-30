import uuid from 'short-uuid';

import { addImages, readImage } from '@db/index';
import { StoredImage } from '@type/workspace.types';

import { getFileNameAndExtension } from './index';
import { imageLink } from './links';

const TYPES: Record<string, string> = {
  avif: 'image/avif',
  bmp: 'image/bmp',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};

export const getImageType = (path: string): string | undefined => TYPES[getFileNameAndExtension(path).extension];

export const getImageFileName = ({ id, type }: StoredImage) =>
  `${id}.${Object.keys(TYPES).find((extension) => TYPES[extension] === type) ?? 'png'}`;

export const newImage = (name: string, type: string, data: Uint8Array): StoredImage => ({
  id: uuid.generate(),
  name,
  type,
  data,
  createdAt: Date.now(),
});

/** Stores an image file and returns the link to it. */
export const storeImageFile = async (file: File) => {
  const image = newImage(file.name, file.type, new Uint8Array(await file.arrayBuffer()));
  await addImages([image]);
  return imageLink(image.id);
};

/** Reads an image that is written out in full as a "data:" address. */
export const decodeDataUrl = (url: string): StoredImage | undefined => {
  const [, type, base64, data] = /^data:(image\/[\w.+-]+)[^,]*?(;base64)?,(.*)$/is.exec(url) ?? [];
  if (!type) return undefined;

  try {
    const text = decodeURIComponent(data);
    const bytes = base64
      ? Uint8Array.from(atob(text.replace(/\s/g, '')), (char) => char.charCodeAt(0))
      : new TextEncoder().encode(text);
    return newImage('', type.toLowerCase(), bytes);
  } catch {
    return undefined;
  }
};

const MISSING_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="60"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="55%" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#666">Image not found</text></svg>'
)}`;

const objectUrls = new Map<string, string>();

/** Turns the address of an image in a page into one that the browser can show. */
export const getImagePreview = async (src: string) => {
  const id = /^#\/image\/([\w-]+)$/.exec(src)?.[1];
  if (!id) return src;

  const known = objectUrls.get(id);
  if (known) return known;

  const image = await readImage(id).catch(console.error);
  if (!image) return MISSING_IMAGE;

  const url = URL.createObjectURL(new Blob([image.data], { type: image.type }));
  objectUrls.set(id, url);
  return url;
};
