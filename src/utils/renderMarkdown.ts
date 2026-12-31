import DOMPurify from 'dompurify';
import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';

import { DIAGRAM_LANGUAGE } from './diagrams';
import { readNoteMarker } from './notes';

/** Marks quotes that are colored notes, and takes their marker out of the text. */
const markNotes = (root: DocumentFragment) =>
  root.querySelectorAll('blockquote').forEach((quote) => {
    const paragraph = quote.firstElementChild;
    const text = paragraph?.nodeName === 'P' ? paragraph.firstChild : null;
    const marker = text?.nodeType === Node.TEXT_NODE ? readNoteMarker(text.textContent ?? '') : null;
    if (!paragraph || !text || !marker) return;

    quote.dataset.note = marker.type;
    text.textContent = marker.rest;
    if (!paragraph.textContent && !paragraph.childElementCount) paragraph.remove();
  });

/**
 * Renders markdown as HTML that is safe to show. HTML in the markdown is kept, as the editor uses it for underlined
 * text and sized images, but everything that could run a script or change the rest of the page is removed.
 */
export const renderMarkdown = (markdown: string): DocumentFragment => {
  const root =
    DOMPurify.sanitize(
      micromark(markdown, {
        extensions: [gfm()],
        htmlExtensions: [gfmHtml()],
        allowDangerousHtml: true,
        allowDangerousProtocol: true,
      }),
      { FORBID_TAGS: ['style', 'form'], FORBID_ATTR: ['id', 'name'], RETURN_DOM_FRAGMENT: true }
    ) ?? document.createDocumentFragment();

  markNotes(root);
  root.querySelectorAll('[class]').forEach((element) => {
    if (element.matches(`pre > code.language-${DIAGRAM_LANGUAGE}`)) element.setAttribute('data-diagram', '');
    element.removeAttribute('class');
  });
  return root;
};

/** The code blocks that are shown as diagrams. */
export const findDiagrams = (root: ParentNode) =>
  Array.from(root.querySelectorAll('pre > code[data-diagram]'), (code) => ({
    block: code.parentElement!,
    code: code.textContent ?? '',
  }));
