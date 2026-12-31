export type Finder = { text: string; isCaseSensitive: boolean; isWholeWord: boolean };

/** Some text around a match, to show what a change would do. */
export type Match = { before: string; found: string; after: string };

const CONTEXT = 40;

/**
 * What is not simply text. Blocks and pieces of code can be changed, except for the marks around them. Targets
 * of links, HTML tags, the marks of colored notes and the lines that make a table stay as they are.
 */
const SPECIAL =
  /((?:^|\n)[ \t>]*(`{3,}|~{3,})[^\n]*)([\s\S]*?)(\n[ \t>]*\2[`~]*[ \t]*(?=\n|$)|$)|(`+)(?!`)([^\n]*?[^`\n])\5(?!`)|\]\((?:<[^<>\n]*>|(?:\\.|[^\s()\\]|\([^\s()]*\))*)(?:[ \t]+"[^"\n]*")?\)|<\/?[a-z][^<>]*>|<https?:[^<>\s]*>|\[![a-z]+\]/gi;

const toPattern = ({ text, isCaseSensitive, isWholeWord }: Finder) => {
  const words = Array.from(text, (char) =>
    // Markdown can have a backslash in front of a character that means something.
    /[!-/:-@[-`{-~]/.test(char) ? `\\\\?${char.replace(/[$()*+./?[\\\]^{|}]/, '\\$&')}` : char === ' ' ? '\\s' : char
  ).join('');
  return new RegExp(
    isWholeWord ? `(?<![\\p{L}\\p{N}_])${words}(?![\\p{L}\\p{N}_])` : words,
    isCaseSensitive ? 'gu' : 'giu'
  );
};

/** Calls back for every part of a page that can be changed, and puts together what it returns. */
const mapText = (markdown: string, change: (text: string, isCode: boolean, start: number) => string) => {
  let result = '';
  let end = 0;
  for (const match of markdown.matchAll(SPECIAL)) {
    const { index = 0 } = match;
    const [whole, opening, , block, closing, tick, code] = match;
    result += change(markdown.slice(end, index), false, end);
    if (opening !== undefined) result += opening + change(block, true, index + opening.length) + closing;
    else if (tick) result += tick + change(code, true, index + tick.length) + tick;
    else result += whole;
    end = index + whole.length;
  }
  return result + change(markdown.slice(end), false, end);
};

export const findMatches = (markdown: string, finder: Finder): Match[] => {
  if (!finder.text) return [];
  const matches: Match[] = [];
  mapText(markdown, (text, _isCode, start) => {
    for (const { 0: found, index = 0 } of text.matchAll(toPattern(finder))) {
      const from = start + index;
      const to = from + found.length;
      matches.push({
        before: markdown
          .slice(Math.max(0, from - CONTEXT), from)
          .split('\n')
          .at(-1)!,
        found,
        after: markdown.slice(to, to + CONTEXT).split('\n')[0],
      });
    }
    return text;
  });
  return matches;
};

export const replaceMatches = (markdown: string, finder: Finder, replacement: string) =>
  finder.text
    ? mapText(markdown, (text, isCode) =>
        // What is typed is meant as text, not as a format.
        text.replace(toPattern(finder), () => (isCode ? replacement : replacement.replace(/[\\`*_[\]<>]/g, '\\$&')))
      )
    : markdown;
