import {
  $createParagraphNode,
  $createTextNode,
  $isParagraphNode,
  $isRootOrShadowRoot,
  COMMAND_PRIORITY_HIGH,
  ElementNode,
  INSERT_PARAGRAPH_COMMAND,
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

import { EASE_OUT, isReduced } from '@utils/motion';
import { toSummary } from '@utils/sections';

import { $getPlace, $leaveContainer, MarkdownState } from './NotePlugin';

/** Those that were just added, which start open whatever is written, as the title is about to be typed. */
const added = new Set<NodeKey>();

/** The width of the arrow in front of a title, which opens and closes the section. */
const ARROW_WIDTH = 28;

type SerializedSectionNode = Spread<{ isOpen: boolean }, SerializedElementNode>;

/**
 * A title with blocks below it that can be hidden. Whether they are is only kept in the DOM: looking at a page should
 * not change it.
 */
class SectionNode extends ElementNode {
  /** Only how it starts out. */
  constructor(private __isOpen: boolean, key?: NodeKey) {
    super(key);
  }

  static getType() {
    return 'section';
  }

  static clone(node: SectionNode) {
    return new SectionNode(node.__isOpen, node.__key);
  }

  static importJSON({ isOpen }: SerializedSectionNode) {
    return new SectionNode(isOpen);
  }

  exportJSON(): SerializedSectionNode {
    return { ...super.exportJSON(), isOpen: this.__isOpen, type: 'section', version: 1 };
  }

  createDOM() {
    const element = document.createElement('div');
    element.dataset.section = '';
    element.toggleAttribute('data-open', this.__isOpen || added.has(this.__key));
    return element;
  }

  updateDOM() {
    return false;
  }

  isShadowRoot() {
    return true;
  }

  canBeEmpty() {
    return false;
  }

  startsOpen() {
    return this.getLatest().__isOpen;
  }
}

const toggle = (title: HTMLElement) => {
  const section = title.parentElement;
  if (!section) return;
  const isOpen = section.hasAttribute('data-open');
  const parts = Array.from(section.children).filter((part) => part !== title);
  const from = section.offsetHeight;
  const shown = parts.map((part) => getComputedStyle(part).display);
  section.toggleAttribute('data-open');
  if (isReduced()) return;

  const timing = { duration: 240, easing: EASE_OUT };
  section.animate({ height: [`${from}px`, `${section.offsetHeight}px`], overflow: ['hidden', 'hidden'] }, timing);
  parts.forEach((part, index) =>
    // What closes is already hidden, but stays in sight until the section has closed over it.
    part.animate(isOpen ? { opacity: [1, 0], display: [shown[index], shown[index]] } : { opacity: [0, 1] }, timing)
  );
};

/** The title, which is plain text. */
class SectionTitleNode extends ElementNode {
  static getType() {
    return 'section-title';
  }

  static clone(node: SectionTitleNode) {
    return new SectionTitleNode(node.__key);
  }

  static importJSON() {
    return new SectionTitleNode();
  }

  exportJSON(): SerializedElementNode {
    return { ...super.exportJSON(), type: 'section-title', version: 1 };
  }

  createDOM() {
    const element = document.createElement('p');
    element.dataset.sectionTitle = '';
    element.title = 'The arrow, or Ctrl+Enter, shows and hides what is below';
    element.addEventListener('click', (event) => {
      if (event.clientX - element.getBoundingClientRect().left < ARROW_WIDTH) toggle(element);
    });
    return element;
  }

  updateDOM() {
    return false;
  }

  /** Enter goes on to the text below the title. */
  insertNewAfter(_: unknown, restoreSelection?: boolean) {
    const next = this.getNextSibling();
    if ($isParagraphNode(next) && next.isEmpty()) return next;

    const paragraph = $createParagraphNode();
    this.insertAfter(paragraph, restoreSelection);
    return paragraph;
  }

  /** Backspace at the start of the title turns the section into plain text. */
  collapseAtStart() {
    const section = this.getParent();
    if (!$isSectionNode(section)) return false;
    $unwrap(section);
    return true;
  }
}

const $isSectionNode = (node: LexicalNode | null | undefined): node is SectionNode => node instanceof SectionNode;
const $isTitleNode = (node: LexicalNode | null | undefined): node is SectionTitleNode =>
  node instanceof SectionTitleNode;

const $toParagraph = (title: SectionTitleNode) => {
  const paragraph = $createParagraphNode();
  title.replace(paragraph, true);
  return paragraph;
};

const $unwrap = (section: SectionNode) => {
  section.getChildren().forEach((child) => {
    section.insertBefore(child);
    if ($isTitleNode(child)) $toParagraph(child);
  });
  section.remove();
};

/** Puts the block with the cursor in a new section, and goes to its title. */
export const $insertSection = () => {
  const place = $getPlace();
  // A title cannot hold a section.
  if (!place || $isTitleNode(place.block)) return;

  const section = new SectionNode(false);
  added.add(section.getKey());
  const title = new SectionTitleNode();
  place.block.replace(section);
  section.append(title, place.block);
  title.select();
};

type Mdast = {
  type: string;
  name?: string;
  value?: string;
  title?: string;
  attributes?: { name?: string }[];
  children?: Mdast[];
};

const toText = ({ value = '', children = [] }: Mdast): string => value + children.map(toText).join('');

/** The summary is in a paragraph of its own when it is on one line. */
const findSummary = ({ children = [] }: Mdast): Mdast | undefined => {
  const [first] = children;
  if (first?.name === 'summary') return first;
  return first?.type === 'paragraph' && first.children?.length === 1 && first.children[0].name === 'summary'
    ? first.children[0]
    : undefined;
};

export const sectionPlugin = realmPlugin({
  init: (realm) =>
    realm.pubIn({
      [addLexicalNode$]: [SectionNode, SectionTitleNode],
      [addImportVisitor$]: {
        priority: 1,
        testNode: (node: Mdast) => node.name === 'details' && !!findSummary(node),
        visitNode: ({
          mdastNode,
          lexicalParent,
          actions,
        }: {
          mdastNode: Mdast;
          lexicalParent: ElementNode;
          actions: { visitChildren: (node: Mdast, parent: ElementNode) => void };
        }) => {
          const section = new SectionNode(!!mdastNode.attributes?.some(({ name }) => name === 'open'));
          const title = new SectionTitleNode();
          const text = toText(findSummary(mdastNode)!).trim();
          if (text) title.append($createTextNode(text));
          section.append(title);
          lexicalParent.append(section);
          actions.visitChildren({ ...mdastNode, children: mdastNode.children!.slice(1) }, section);
        },
      },
      [addExportVisitor$]: [
        {
          priority: 1,
          testLexicalNode: $isSectionNode,
          visitLexicalNode: ({
            lexicalNode,
            mdastParent,
            actions,
          }: {
            lexicalNode: SectionNode;
            mdastParent: Mdast;
            actions: {
              appendToParent: (parent: Mdast, node: Mdast) => void;
              visitChildren: (node: ElementNode, parent: Mdast) => void;
            };
          }) => {
            const title = lexicalNode.getFirstChild()?.getTextContent().trim() ?? '';
            const attributes = lexicalNode.startsOpen() ? [{ name: 'open' }] : [];
            const section: Mdast = { type: 'section', title, attributes, children: [] };
            actions.appendToParent(mdastParent, section);
            actions.visitChildren(lexicalNode, section);
          },
        },
        // Written with its section.
        { priority: 1, testLexicalNode: $isTitleNode, visitLexicalNode: () => undefined },
      ],
      [addToMarkdownExtension$]: {
        handlers: {
          section: (node: Mdast, _: unknown, state: MarkdownState, info: object) => {
            const exit = state.enter('section');
            const text = state.containerFlow(node, info).trim();
            exit();
            const start = `<details${node.attributes?.length ? ' open' : ''}>`;
            return `${start}\n<summary>${toSummary(node.title ?? '')}</summary>\n\n${text}${text && '\n\n'}</details>`;
          },
        },
      },
      [createRootEditorSubscription$]: [
        (editor: LexicalEditor) =>
          editor.registerCommand(
            INSERT_PARAGRAPH_COMMAND,
            () => $leaveContainer($isSectionNode),
            COMMAND_PRIORITY_HIGH
          ),
        (editor: LexicalEditor) =>
          editor.registerRootListener((root, previous) => {
            const handleKeyDown = (event: KeyboardEvent) => {
              if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
              const title = window
                .getSelection()
                ?.anchorNode?.parentElement?.closest<HTMLElement>('[data-section-title]');
              if (!title) return;
              event.preventDefault();
              event.stopPropagation();
              toggle(title);
            };
            previous?.removeEventListener('keydown', handlers.get(previous)!, true);
            if (!root) return;
            handlers.set(root, handleKeyDown);
            root.addEventListener('keydown', handleKeyDown, true);
          }),
        // Deleting across the edge of a section can leave one of the parts on its own.
        (editor: LexicalEditor) =>
          editor.registerNodeTransform(SectionNode, (section) => {
            if (!$isTitleNode(section.getFirstChild())) {
              $unwrap(section);
              return;
            }
            if (section.getChildrenSize() === 1) section.append($createParagraphNode());
            // The cursor needs a place after it. In a list, that is the next item.
            if (!section.getNextSibling() && $isRootOrShadowRoot(section.getParent()))
              section.insertAfter($createParagraphNode());
          }),
        (editor: LexicalEditor) =>
          editor.registerNodeTransform(SectionTitleNode, (title) => {
            const parent = title.getParent();
            if (!$isSectionNode(parent) || title.getPreviousSibling()) $toParagraph(title);
          }),
      ],
    }),
});

const handlers = new WeakMap<HTMLElement, (event: KeyboardEvent) => void>();
