import {
  $createParagraphNode,
  $getSelection,
  $isDecoratorNode,
  $isElementNode,
  $isParagraphNode,
  $isRangeSelection,
  COMMAND_PRIORITY_HIGH,
  ElementNode,
  INSERT_PARAGRAPH_COMMAND,
  KEY_BACKSPACE_COMMAND,
  LexicalEditor,
  LexicalNode,
  NodeKey,
  SerializedElementNode,
  Spread,
} from 'lexical';
import {
  addExportVisitor$,
  addImportVisitor$,
  addLexicalNode$,
  addToMarkdownExtension$,
  createRootEditorSubscription$,
  realmPlugin,
} from '@mdxeditor/editor';

import { NoteType, readNoteMarker, toNoteMarker } from '@utils/notes';

type SerializedNoteNode = Spread<{ noteType: NoteType }, SerializedElementNode>;

/** A colored note. It holds whole blocks, such as paragraphs and lists, like the page itself does. */
class NoteNode extends ElementNode {
  constructor(private __noteType: NoteType, key?: NodeKey) {
    super(key);
  }

  static getType() {
    return 'note';
  }

  static clone(node: NoteNode) {
    return new NoteNode(node.__noteType, node.__key);
  }

  static importJSON({ noteType }: SerializedNoteNode) {
    return new NoteNode(noteType);
  }

  exportJSON(): SerializedNoteNode {
    return { ...super.exportJSON(), noteType: this.__noteType, type: 'note', version: 1 };
  }

  createDOM() {
    const element = document.createElement('blockquote');
    element.dataset.note = this.__noteType;
    return element;
  }

  updateDOM(previous: NoteNode, element: HTMLElement) {
    if (previous.__noteType !== this.__noteType) element.dataset.note = this.__noteType;
    return false;
  }

  isShadowRoot() {
    return true;
  }

  canBeEmpty() {
    return false;
  }

  getNoteType() {
    return this.getLatest().__noteType;
  }

  setNoteType(type: NoteType) {
    this.getWritable().__noteType = type;
  }
}

const $isNoteNode = (node: LexicalNode | null | undefined): node is NoteNode => node instanceof NoteNode;

/** The block that holds the cursor, and the note around it. */
export const $getPlace = () => {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;

  const node = selection.anchor.getNode();
  const block = node.getTopLevelElement();
  const parent = block?.getParent();
  return block && { selection, block, parent, note: $isNoteNode(parent) ? parent : null };
};

/** Puts the block with the cursor in a note, or changes the note that it is in. */
export const $setNote = (type: NoteType) => {
  const place = $getPlace();
  if (!place) return;

  const { block, note } = place;
  if (note) {
    note.setNoteType(type);
    return;
  }

  const created = new NoteNode(type);
  block.replace(created);
  created.append(block);
  if ($isElementNode(block)) block.selectEnd();
};

/** Lets the cursor get out of a note, or something like it, with Enter on an empty last line. */
export const $leaveContainer = (isContainer: (node: LexicalNode | null | undefined) => boolean) => {
  const place = $getPlace();
  if (!place?.parent || !isContainer(place.parent) || !place.selection.isCollapsed()) return false;

  const { block, parent } = place;
  if (!$isParagraphNode(block) || !block.isEmpty() || block.getNextSibling() || !block.getPreviousSibling()) {
    return false;
  }
  parent.insertAfter(block);
  block.select();
  return true;
};

/** Turns a note back into plain text with Backspace at its start. */
const $unwrapNote = () => {
  const place = $getPlace();
  if (!place?.note || !place.selection.isCollapsed() || place.selection.anchor.offset) return false;

  const { block, note, selection } = place;
  const first = selection.anchor.getNode();
  if (!$isParagraphNode(block) || block.getPreviousSibling()) return false;
  if (first !== block && first !== block.getFirstDescendant()) return false;

  note.getChildren().forEach((child) => note.insertBefore(child));
  note.remove();
  block.selectStart();
  return true;
};

type Editor = LexicalEditor;
type ImportParams = {
  mdastNode: Quote;
  lexicalParent: ElementNode;
  actions: { visitChildren: (node: Quote, parent: ElementNode) => void };
};
type ExportParams = {
  lexicalNode: NoteNode;
  mdastParent: object;
  actions: {
    appendToParent: (parent: object, node: Quote) => void;
    visitChildren: (node: NoteNode, parent: Quote) => void;
  };
};
/** The parts that are used of the library that writes markdown. */
export type MarkdownState = {
  enter: (name: string) => () => void;
  createTracker: (info: object) => { move: (text: string) => void; shift: (by: number) => void; current: () => object };
  containerFlow: (node: object, info: object) => string;
  indentLines: (text: string, map: (line: string, index: number, isBlank: boolean) => string) => string;
};

type Quote = { type: 'blockquote'; note?: NoteType; children: { type: string; children?: unknown[] }[] };

const isEmptyParagraph = (node?: Quote['children'][number]) => node?.type === 'paragraph' && !node.children?.length;

export const notePlugin = realmPlugin({
  init: (realm) =>
    realm.pubIn({
      [addLexicalNode$]: NoteNode,
      [addImportVisitor$]: {
        priority: 1,
        testNode: (node: Quote) => {
          const [text] = (node.type === 'blockquote' && node.children[0]?.children) || [];
          return !!text && !!readNoteMarker((text as { value?: string }).value ?? '');
        },
        visitNode: ({ mdastNode, lexicalParent, actions }: ImportParams) => {
          const [first, ...others] = structuredClone(mdastNode.children);
          const [text, ...rest] = first.children as { value: string }[];
          const marker = readNoteMarker(text.value)!;
          const start = [...(marker.rest ? [{ ...text, value: marker.rest }] : []), ...rest];
          const children = [...(start.length ? [{ ...first, children: start }] : []), ...others];

          const note = new NoteNode(marker.type);
          lexicalParent.append(note);
          actions.visitChildren(
            { ...mdastNode, children: children.length ? children : [{ type: 'paragraph', children: [] }] },
            note
          );
        },
      },
      [addExportVisitor$]: {
        priority: 1,
        testLexicalNode: $isNoteNode,
        visitLexicalNode: ({ lexicalNode, mdastParent, actions }: ExportParams) => {
          const quote: Quote = { type: 'blockquote', note: lexicalNode.getNoteType(), children: [] };
          actions.appendToParent(mdastParent, quote);
          actions.visitChildren(lexicalNode, quote);
          while (isEmptyParagraph(quote.children.at(-1))) quote.children.pop();
        },
      },
      [addToMarkdownExtension$]: {
        handlers: {
          blockquote: (node: Quote, _: unknown, state: MarkdownState, info: object) => {
            const exit = state.enter('blockquote');
            const tracker = state.createTracker(info);
            tracker.move('> ');
            tracker.shift(2);
            const text = state.containerFlow(node, tracker.current());
            const separator = node.children[0]?.type === 'paragraph' ? '\n' : '\n\n';
            const value = node.note ? toNoteMarker(node.note) + (text && separator + text) : text;
            exit();
            return state.indentLines(value, (line, _line, isBlank) => `>${isBlank ? '' : ' '}${line}`);
          },
        },
      },
      [createRootEditorSubscription$]: [
        (editor: Editor) =>
          editor.registerCommand(INSERT_PARAGRAPH_COMMAND, () => $leaveContainer($isNoteNode), COMMAND_PRIORITY_HIGH),
        (editor: Editor) =>
          editor.registerCommand(
            KEY_BACKSPACE_COMMAND,
            (event) => {
              if (!$unwrapNote()) return false;
              event.preventDefault();
              return true;
            },
            COMMAND_PRIORITY_HIGH
          ),
        // The cursor needs a place after a note, and after a table or image at the end of one.
        (editor: Editor) =>
          editor.registerNodeTransform(NoteNode, (note) => {
            if (!note.getNextSibling()) note.insertAfter($createParagraphNode());
            if ($isDecoratorNode(note.getLastChild())) note.append($createParagraphNode());
          }),
      ],
    }),
});
