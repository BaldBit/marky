import { storeImageFile } from './images';
import { toNoteContent } from './noteBoard';
import { convertCopiedHtml, hasText } from './richPaste';

type Copied = { html: string; text: string; images: File[] };

export const fromPaste = ({ clipboardData }: ClipboardEvent): Copied => ({
  html: clipboardData?.getData('text/html') ?? '',
  text: clipboardData?.getData('text/plain') ?? '',
  images: Array.from(clipboardData?.files ?? []).filter(({ type }) => type.startsWith('image/')),
});

/** Reads what was copied last. The browser can ask whether that is allowed. */
export const readClipboard = async (): Promise<Copied> => {
  const copied: Copied = { html: '', text: '', images: [] };
  if (!navigator.clipboard.read) return { ...copied, text: await navigator.clipboard.readText() };

  for (const item of await navigator.clipboard.read()) {
    for (const type of item.types) {
      const blob = await item.getType(type);
      if (type === 'text/html') copied.html = await blob.text();
      else if (type === 'text/plain') copied.text = await blob.text();
      else if (type.startsWith('image/')) copied.images.push(new File([blob], 'image', { type }));
    }
  }
  return copied;
};

/** Turns what was copied into the text of a note. Empty when there is nothing that a note can have. */
export const toCopiedContent = async ({ html, text, images }: Copied) => {
  // Copied words can come with a picture of themselves, and a copied image with HTML that only refers to it.
  if (html && hasText(html)) return (await convertCopiedHtml(html)).markdown;
  if (images.length) return (await Promise.all(images.map(storeImageFile))).map((link) => `![](${link})`).join('\n\n');
  return toNoteContent(text);
};
