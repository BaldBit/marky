import { EditorView } from '@codemirror/view';

import { findSourceHeadings, SourceHeading } from './markdownEdit';

/** Kept between the line with the cursor and the edges of the preview. */
const MARGIN = 60;

/**
 * Keeps a preview at the same place as the Markdown beside it. Both have the same headings, and the text between two of
 * them takes about the same share of the room.
 */
export const followScroll = (view: EditorView, scroller: HTMLElement, preview: HTMLElement) => {
  let known: { doc: unknown; headings: SourceHeading[] } | undefined;

  /** Finds the height in the preview for one in the Markdown. */
  const toPreview = (height: number) => {
    if (known?.doc !== view.state.doc) known = { doc: view.state.doc, headings: findSourceHeadings(view.state) };
    const { headings } = known;
    const shown = Array.from(preview.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    const top = preview.getBoundingClientRect().top - preview.scrollTop;
    const places = [
      [0, 0],
      // Headings that are written as HTML are only in the preview. Those in a closed section have no place.
      ...(shown.length === headings.length
        ? headings.flatMap(({ from }, index) =>
            shown[index].getClientRects().length
              ? [[view.lineBlockAt(from).top, shown[index].getBoundingClientRect().top - top]]
              : []
          )
        : []),
      [view.contentHeight, preview.scrollHeight],
    ];
    const next = Math.max(
      1,
      places.findIndex(([source]) => source > height)
    );
    const [[fromSource, from], [toSource, to]] = [places[next - 1], places[next]];
    const share = toSource > fromSource ? (height - fromSource) / (toSource - fromSource) : 0;
    return from + Math.min(Math.max(share, 0), 1) * (to - from);
  };

  const update = () => {
    const room = scroller.scrollHeight - scroller.clientHeight;
    // What is compared moves from the top of the screen to the bottom, so that both reach their end together.
    const progress = room > 0 ? scroller.scrollTop / room : 0;
    const line = scroller.getBoundingClientRect().top + progress * scroller.clientHeight;
    preview.scrollTop = toPreview(line - view.documentTop) - progress * preview.clientHeight;
  };
  scroller.addEventListener('scroll', update, { passive: true });

  return {
    /** Brings what is being written in sight, if it is not. */
    showCursor: () => {
      if (!view.hasFocus) return;
      const place = toPreview(view.lineBlockAt(view.state.selection.main.head).top) - preview.scrollTop;
      if (place < 0 || place > preview.clientHeight - MARGIN) preview.scrollTop += place - preview.clientHeight / 3;
    },
    stop: () => scroller.removeEventListener('scroll', update),
  };
};
