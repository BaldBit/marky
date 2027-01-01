import { useEffect, useMemo, useRef, useState } from 'react';
import { EditorView } from '@codemirror/view';
import { Box, ButtonBase, Collapse, IconButton, Stack, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

import { OpenPage } from '@store/reducer';
import { useEditorView } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import { findSourceHeadings } from '@utils/markdownEdit';
import { isReduced } from '@utils/motion';
import { buildOutline, Heading, OutlineNode } from '@utils/outline';
import { tint, TOOLBAR_HEIGHT, turn } from '@ui/theme';

import SidePanel from './SidePanel';

/** Waits for the editor to show what was typed. */
const FIND_DELAY = 150;
const INDENT = 14;
/** How far below the top of the page a heading counts as reached. The toolbar is there. */
const REACHED = 90;

type PageHeading = Heading & {
  /** Stays the same for as long as the heading exists, so that other changes do not open it again. */
  key: unknown;
  /** Where it is on the screen. Those in a closed section have no place. */
  getTop: () => number | undefined;
  show: () => void;
};
type Node = OutlineNode<PageHeading>;

/** The headings in Markdown. They are not all in the document, as the editor only draws what is in sight. */
const findInMarkdown = (view: EditorView): PageHeading[] => {
  const seen = new Map<string, number>();
  return findSourceHeadings(view.state).map(({ text, level, from }) => {
    const name = `${level} ${text}`;
    seen.set(name, (seen.get(name) ?? 0) + 1);
    const getPlace = () => Math.min(from, view.state.doc.length);
    return {
      text,
      level,
      key: `${name} ${seen.get(name)}`,
      getTop: () => view.documentTop + view.lineBlockAt(getPlace()).top,
      show: () =>
        view.dispatch({
          selection: { anchor: view.state.doc.lineAt(getPlace()).to },
          effects: EditorView.scrollIntoView(getPlace(), { y: 'start', yMargin: TOOLBAR_HEIGHT + 16 }),
        }),
    };
  });
};

const findInText = (root: HTMLElement): PageHeading[] =>
  Array.from(root.querySelectorAll<HTMLElement>(':is(.marky-content, .marky-preview) :is(h1, h2, h3, h4, h5, h6)')).map(
    (element) => ({
      text: element.textContent?.trim() ?? '',
      level: Number(element.nodeName[1]),
      key: element,
      getTop: () => (element.getClientRects().length ? element.getBoundingClientRect().top : undefined),
      show: () => {
        // It can be in sections that are closed.
        for (let node = element.parentElement; node; node = node.parentElement) {
          if (node.dataset.section !== undefined) node.setAttribute('data-open', '');
          if (node instanceof HTMLDetailsElement) node.open = true;
        }
        element.scrollIntoView({ block: 'start', behavior: isReduced() ? 'auto' : 'smooth' });
      },
    })
  );

/** The headings of the open page, as they are in the editor. */
const findHeadings = (root: HTMLElement | null): PageHeading[] => {
  if (!root) return [];
  const source = root.querySelector<HTMLElement>('.marky-source .cm-editor');
  // Only the preview is shown when the Markdown has no room.
  const view = source?.getClientRects().length ? EditorView.findFromDOM(source) : null;
  return (view ? findInMarkdown(view) : findInText(root)).filter(({ text }) => text);
};

const contains = (node: Node, key: unknown): boolean =>
  node.heading.key === key || node.children.some((child) => contains(child, key));

type Props = { page: OpenPage };

/** The headings of the page as a tree beside it, to go to one and to see which one is being read. */
export default function Outline({ page }: Props) {
  const { root, isMarkdown, isRendered, hasOutline, setHasOutline } = useEditorView();
  const { isFocused } = useFocusMode();
  const isShown = hasOutline && !isFocused;
  const [headings, setHeadings] = useState<PageHeading[]>([]);
  const [collapsed, setCollapsed] = useState<unknown[]>([]);
  const [current, setCurrent] = useState<unknown>(null);
  const picked = useRef<PageHeading | null>(null);
  const tree = useMemo(() => buildOutline(headings), [headings]);

  useEffect(() => {
    if (!isShown) return;
    const timeout = setTimeout(() => setHeadings(findHeadings(root.current)), FIND_DELAY);
    return () => clearTimeout(timeout);
  }, [isShown, isMarkdown, isRendered, page.content, page.loads, root]);

  useEffect(() => {
    const scroller = root.current?.querySelector<HTMLElement>('[data-page-scroller]');
    if (!isShown || !scroller) return;

    const update = () => {
      const { top, bottom } = scroller.getBoundingClientRect();
      const reached = headings.filter(({ getTop }) => (getTop() ?? Infinity) <= top + REACHED).at(-1)?.key ?? null;
      // The last headings of a page cannot get to the top.
      const isAtEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      const isPickedInSight =
        headings.some(({ key }) => key === picked.current?.key) && (picked.current!.getTop() ?? Infinity) < bottom;
      setCurrent(isAtEnd && isPickedInSight ? picked.current!.key : reached);
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    return () => scroller.removeEventListener('scroll', update);
  }, [isShown, headings, root]);

  const handleOnPick = (heading: PageHeading) => {
    picked.current = heading;
    setCurrent(heading.key);
    heading.show();
  };

  const renderNodes = (nodes: Node[], depth: number) => (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {nodes.map((node, index) => {
        const { heading, children } = node;
        const { key, text } = heading;
        const isCollapsed = collapsed.includes(key);
        // A closed one stands for what is in it.
        const isCurrent = key === current || (isCollapsed && contains(node, current));

        return (
          <li key={index}>
            <Stack
              direction="row"
              alignItems="center"
              sx={{
                pl: `${depth * INDENT}px`,
                borderRadius: 1,
                transition: 'background-color 0.2s, color 0.2s',
                color: isCurrent ? 'primary.main' : 'text.primary',
                bgcolor: isCurrent ? tint(10) : undefined,
                '&:hover': { bgcolor: tint(isCurrent ? 14 : 6) },
              }}
            >
              <IconButton
                size="small"
                color="inherit"
                aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${text}`}
                aria-expanded={!isCollapsed}
                onClick={() =>
                  setCollapsed(isCollapsed ? collapsed.filter((item) => item !== key) : [...collapsed, key])
                }
                sx={{ p: 0.25, visibility: children.length ? 'visible' : 'hidden' }}
              >
                <ChevronRightIcon fontSize="small" sx={turn(isCollapsed ? 0 : 90)} />
              </IconButton>
              <ButtonBase
                title={text}
                aria-current={isCurrent ? 'location' : undefined}
                onClick={() => handleOnPick(heading)}
                sx={{
                  flexGrow: 1,
                  minWidth: 0,
                  minHeight: 34,
                  '@media (pointer: coarse)': { minHeight: 44 },
                  px: 0.5,
                  borderRadius: 1,
                  justifyContent: 'flex-start',
                }}
              >
                <Typography variant="body2" noWrap fontWeight={isCurrent || !depth ? 600 : 400}>
                  {text}
                </Typography>
              </ButtonBase>
            </Stack>
            {!!children.length && (
              <Collapse in={!isCollapsed} unmountOnExit>
                {renderNodes(children, depth + 1)}
              </Collapse>
            )}
          </li>
        );
      })}
    </Box>
  );

  return (
    <SidePanel side="left" title="Outline" isShown={isShown} onHide={() => setHasOutline(false)}>
      {headings.length ? (
        renderNodes(tree, 0)
      ) : (
        <Typography variant="body2" color="text.secondary" px={1}>
          The headings of this page will be listed here.
        </Typography>
      )}
    </SidePanel>
  );
}
