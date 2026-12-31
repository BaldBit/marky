import { $createLineBreakNode, ElementNode } from 'lexical';
import { $createListItemNode, $isListItemNode, $isListNode, ListItemNode, ListNode } from '@lexical/list';
import { addExportVisitor$, addImportVisitor$, realmPlugin } from '@mdxeditor/editor';

type Block = { type: string; checked?: boolean | null; spread?: boolean; children: Block[] };

const BLOCKS = ['blockquote', 'code', 'heading', 'list', 'section', 'table', 'thematicBreak'];

/**
 * Keeps what else a list item holds besides one line of text, such as code or a second paragraph. The editor's own
 * version writes all of it on one line, which breaks it.
 */
export const listItemPlugin = realmPlugin({
  init: (realm) =>
    realm.pubIn({
      [addImportVisitor$]: {
        priority: 1,
        testNode: 'listItem',
        visitNode: ({
          mdastNode,
          lexicalParent,
          actions,
        }: {
          mdastNode: Block;
          lexicalParent: ListNode;
          actions: { visitChildren: (node: Block, parent: ElementNode) => void };
        }) => {
          const item = $createListItemNode(
            lexicalParent.getListType() === 'check' ? mdastNode.checked ?? false : undefined
          );
          lexicalParent.append(item);
          mdastNode.children.forEach((child, index, children) => {
            // The text of a list item is in no paragraph here. An empty line sets them apart, also when it is written.
            if (child.type === 'paragraph' && children[index - 1]?.type === 'paragraph') {
              item.append($createLineBreakNode(), $createLineBreakNode());
            }
            actions.visitChildren({ ...mdastNode, children: [child] }, item);
          });
        },
      },
      [addExportVisitor$]: {
        priority: 1,
        // One that only holds a list is how the editor nests lists, which it writes well.
        testLexicalNode: (node: ElementNode) =>
          $isListItemNode(node) && !(node.getChildrenSize() === 1 && $isListNode(node.getFirstChild())),
        visitLexicalNode: ({
          lexicalNode,
          mdastParent,
          actions,
        }: {
          lexicalNode: ListItemNode;
          mdastParent: Block;
          actions: {
            appendToParent: (parent: Block, node: Block) => void;
            visitChildren: (node: ElementNode, parent: Block) => void;
          };
        }) => {
          const content: Block = { type: 'paragraph', children: [] };
          actions.visitChildren(lexicalNode, content);

          const children: Block[] = [];
          let breaks: Block[] = [];
          content.children.forEach((child) => {
            const last = children.at(-1);
            if (BLOCKS.includes(child.type)) children.push(child);
            else if (child.type === 'break') {
              breaks.push(child);
              return;
            } else if (last?.type === 'paragraph' && breaks.length < 2) last.children.push(...breaks, child);
            else children.push({ type: 'paragraph', children: [child] });
            breaks = [];
          });

          const list = lexicalNode.getParent<ListNode>();
          actions.appendToParent(mdastParent, {
            type: 'listItem',
            checked: list?.getListType() === 'check' ? !!lexicalNode.getChecked() : undefined,
            spread: children.length > 1,
            children: children.length ? children : [content],
          });
        },
      },
    }),
});
