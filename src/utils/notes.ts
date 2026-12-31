/** Colored notes are quotes that start with a marker, as on GitHub: "> [!TIP]". */
export const NOTE_LABELS = {
  note: 'Info',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Danger',
};

export type NoteType = keyof typeof NOTE_LABELS;

/** The light and dark color of each kind of note, for its edge and title. */
export const NOTE_COLORS: Record<NoteType, [string, string]> = {
  note: ['#0d47a1', '#90caf9'],
  tip: ['#1b5e20', '#a5d6a7'],
  important: ['#4a148c', '#ce93d8'],
  warning: ['#a13d00', '#ffcc80'],
  caution: ['#b71c1c', '#ef9a9a'],
};

const MARKER = /^\s*\[!(note|tip|important|warning|caution)\][ \t]*(?:\n|$)/i;

/** Splits the marker off the text that a quote starts with. */
export const readNoteMarker = (text: string): { type: NoteType; rest: string } | null => {
  const match = MARKER.exec(text);
  return match && { type: match[1].toLowerCase() as NoteType, rest: text.slice(match[0].length) };
};

export const toNoteMarker = (type: NoteType) => `[!${type.toUpperCase()}]`;
