import { createCodeTracker } from './code';

const HEADING = /^#{1,2}\s/;
const LINE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;

/** Splits a page into slides: a new one starts at every large heading, and at every line across the page. */
export const toSlides = (markdown: string): string[] => {
  const slides: string[][] = [[]];
  const isCode = createCodeTracker();
  let depth = 0;

  markdown.split('\n').forEach((line, index, lines) => {
    if (!isCode(line)) {
      // A collapsible section stays in one piece.
      depth += (line.match(/<details\b/gi)?.length ?? 0) - (line.match(/<\/details>/gi)?.length ?? 0);
      // Right below text, dashes make that text a heading.
      const isLine = LINE.test(line) && !lines[index - 1]?.trim();
      if (depth <= 0 && (isLine || HEADING.test(line))) slides.push([]);
      if (depth <= 0 && isLine) return;
    }
    slides.at(-1)!.push(line);
  });

  return slides.map((slide) => slide.join('\n').trim()).filter(Boolean);
};
