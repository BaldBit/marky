import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { Theme } from '@mui/material';
import { blue, green, orange, purple, red, teal } from '@mui/material/colors';

/** The colors of code. They are variables, so that code that is already open follows a change of theme. */
export const codeVariables = ({ palette }: Theme) => {
  const isDark = palette.mode === 'dark';

  return {
    '--code-text': palette.text.primary,
    '--code-muted': palette.text.secondary,
    '--code-background': isDark ? '#182522' : '#f2f7f6',
    '--code-active': isDark ? '#ffffff0d' : '#004d400d',
    '--code-selection': isDark ? '#4db6ac4d' : '#00796b33',
    '--code-keyword': isDark ? teal[200] : teal[800],
    '--code-string': isDark ? green[200] : green[800],
    '--code-number': isDark ? orange[200] : '#b34700',
    '--code-name': isDark ? blue[200] : blue[800],
    '--code-type': isDark ? purple[200] : purple[700],
    '--code-added': isDark ? '#4db6ac33' : '#26a69a2e',
    '--code-added-word': isDark ? '#4db6ac66' : '#26a69a66',
    '--code-removed': isDark ? '#ef535033' : '#ef53501f',
    '--code-removed-word': isDark ? '#ef535080' : '#ef535059',
    '--code-invalid': isDark ? red[300] : red[700],
  };
};

export const codeMirrorTheme = [
  EditorView.theme({
    '&': { color: 'var(--code-text)', backgroundColor: 'transparent' },
    '.cm-content': { caretColor: 'var(--code-text)' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--code-text)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'var(--code-selection)',
    },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--code-active)' },
    '.cm-gutters': { color: 'var(--code-muted)', backgroundColor: 'transparent' },
    '&.cm-focused .cm-matchingBracket, .cm-selectionMatch': { backgroundColor: 'var(--code-selection)' },
    '.cm-panels, .cm-tooltip': { color: 'var(--code-text)', backgroundColor: 'var(--code-background)' },
    '.cm-changedLine, .cm-insertedLine': { backgroundColor: 'var(--code-added) !important' },
    '.cm-deletedChunk, .cm-deletedLine': { backgroundColor: 'var(--code-removed) !important' },
    '.cm-changedText': { background: 'var(--code-added-word) !important' },
    '.cm-deletedChunk .cm-deletedText, &.cm-merge-a .cm-changedText': {
      background: 'var(--code-removed-word) !important',
    },
    '&.cm-merge-a .cm-changedLine': { backgroundColor: 'var(--code-removed) !important' },
  }),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: [tags.keyword, tags.tagName, tags.operatorKeyword], color: 'var(--code-keyword)' },
      { tag: [tags.string, tags.special(tags.string), tags.inserted], color: 'var(--code-string)' },
      { tag: [tags.number, tags.bool, tags.null, tags.atom], color: 'var(--code-number)' },
      { tag: [tags.function(tags.variableName), tags.propertyName, tags.link, tags.url], color: 'var(--code-name)' },
      { tag: [tags.typeName, tags.className, tags.attributeName], color: 'var(--code-type)' },
      { tag: [tags.name, tags.definition(tags.name), tags.operator, tags.punctuation], color: 'var(--code-text)' },
      { tag: [tags.comment, tags.meta, tags.quote], color: 'var(--code-muted)' },
      { tag: tags.heading, color: 'var(--code-text)', fontWeight: 'bold' },
      { tag: tags.invalid, color: 'var(--code-invalid)' },
    ])
  ),
];
