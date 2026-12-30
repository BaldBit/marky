import DOMPurify from 'dompurify';
import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';

/**
 * Renders markdown as HTML that is safe to show. HTML in the markdown is kept, as the editor uses it for underlined
 * text and sized images, but everything that could run a script or change the rest of the page is removed.
 */
export const renderMarkdown = (markdown: string): DocumentFragment =>
  DOMPurify.sanitize(
    micromark(markdown, {
      extensions: [gfm()],
      htmlExtensions: [gfmHtml()],
      allowDangerousHtml: true,
      allowDangerousProtocol: true,
    }),
    { FORBID_TAGS: ['style', 'form'], FORBID_ATTR: ['id', 'name', 'class'], RETURN_DOM_FRAGMENT: true }
  ) ?? document.createDocumentFragment();
