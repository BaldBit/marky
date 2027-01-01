import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { alpha, Theme } from '@mui/material';
import { blue, green, orange, purple, red, teal } from '@mui/material/colors';

import { TOOLBAR_HEIGHT } from './index';

/** The colors of code. They are variables, so that code that is already open follows a change of theme. */
export const codeVariables = ({ palette, colors }: Theme) => {
  const { isDark } = colors;

  return {
    '--code-text': palette.text.primary,
    '--code-muted': palette.text.secondary,
    '--code-background': colors.soft,
    '--code-active': alpha(isDark ? '#ffffff' : colors.frameColor, 0.05),
    '--code-selection': alpha(colors.accent, isDark ? 0.3 : 0.2),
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

/** How Markdown looks while it is written. Every letter is as wide, so that tables line up. */
export const markdownTheme = [
  EditorView.theme({
    '&': { fontSize: '0.9375rem' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.75' },
    '.cm-content': { minHeight: '60vh', padding: '24px 0 96px' },
    '.cm-line': { padding: '0' },
    '.cm-placeholder': { color: 'var(--code-muted)' },
    '.cm-panels.cm-panels-top': { top: `${TOOLBAR_HEIGHT}px !important`, border: 0, zIndex: 1 },
    '.cm-panel.cm-search': { padding: '8px 32px 8px 12px', fontFamily: 'inherit' },
    '.cm-panel.cm-search [name=close]': { top: '8px', right: '10px', color: 'inherit', fontSize: '1.25rem' },
    '.cm-textfield': {
      color: 'inherit',
      backgroundColor: 'transparent',
      border: '1px solid var(--code-muted)',
      borderRadius: '6px',
      padding: '4px 8px',
    },
    '.cm-button': {
      color: 'inherit',
      background: 'var(--code-active)',
      border: '1px solid transparent',
      borderRadius: '6px',
      padding: '4px 10px',
    },
    '.cm-tooltip.cm-tooltip-autocomplete': {
      // Above dialogs.
      zIndex: 1400,
      border: '1px solid var(--code-active)',
      borderRadius: '10px',
      boxShadow: '0 6px 24px rgba(0, 0, 0, 0.2)',
      padding: '6px',
      '& > ul': { fontFamily: 'inherit', maxHeight: '20rem', minWidth: '18rem', maxWidth: 'min(26rem, 90vw)' },
      '& > ul > li': {
        display: 'flex',
        alignItems: 'baseline',
        gap: '16px',
        padding: '6px 10px',
        borderRadius: '6px',
        lineHeight: 1.5,
      },
      '& > ul > li[aria-selected]': { color: 'inherit', background: 'var(--code-selection)' },
    },
    '.cm-completionLabel': { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis' },
    '.cm-completionDetail': {
      margin: 0,
      maxWidth: '55%',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      color: 'var(--code-muted)',
      fontStyle: 'normal',
    },
  }),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: tags.heading1, fontSize: '1.5em' },
      { tag: tags.heading2, fontSize: '1.3em' },
      { tag: tags.heading3, fontSize: '1.15em' },
      { tag: tags.strong, fontWeight: 'bold' },
      { tag: tags.emphasis, fontStyle: 'italic' },
      { tag: tags.strikethrough, textDecoration: 'line-through' },
      { tag: tags.monospace, color: 'var(--code-string)' },
      // The signs step back behind the words.
      { tag: [tags.processingInstruction, tags.contentSeparator], color: 'var(--code-muted)', fontWeight: 'normal' },
    ])
  ),
];
