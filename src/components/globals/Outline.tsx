import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, Collapse, IconButton, Stack, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

import { OpenPage } from '@store/reducer';
import { useEditorView } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import { isReduced } from '@utils/motion';
import { buildOutline, Heading, OutlineNode } from '@utils/outline';
import { tint, turn } from '@ui/theme';

import SidePanel from './SidePanel';

/** Waits for the editor to show what was typed. */
const FIND_DELAY = 150;
const INDENT = 14;
/** How far below the top of the page a heading counts as reached. The toolbar is there. */
const REACHED = 90;

type PageHeading = Heading & { element: HTMLElement };
type Node = OutlineNode<PageHeading>;

/** The headings of the open page, as they are in the editor. */
const findHeadings = (root: HTMLElement | null): PageHeading[] =>
  Array.from(root?.querySelectorAll<HTMLElement>('.marky-content :is(h1, h2, h3, h4, h5, h6)') ?? [])
    .map((element) => ({ element, text: element.textContent?.trim() ?? '', level: Number(element.nodeName[1]) }))
    .filter(({ text }) => text);

const contains = (node: Node, element: HTMLElement | null): boolean =>
  node.heading.element === element || node.children.some((child) => contains(child, element));

type Props = { page: OpenPage };

/** The headings of the page as a tree beside it, to go to one and to see which one is being read. */
export default function Outline({ page }: Props) {
  const { root, isMarkdown, hasOutline, setHasOutline } = useEditorView();
  const { isFocused } = useFocusMode();
  const isShown = hasOutline && !isMarkdown && !isFocused;
  const [headings, setHeadings] = useState<PageHeading[]>([]);
  // The editor keeps an element for as long as its heading exists, so other changes do not open it again.
  const [collapsed, setCollapsed] = useState<HTMLElement[]>([]);
  const [current, setCurrent] = useState<HTMLElement | null>(null);
  const picked = useRef<HTMLElement | null>(null);
  const tree = useMemo(() => buildOutline(headings), [headings]);

  useEffect(() => {
    if (!isShown) return;
    const timeout = setTimeout(() => setHeadings(findHeadings(root.current)), FIND_DELAY);
    return () => clearTimeout(timeout);
  }, [isShown, page.content, page.loads, root]);

  useEffect(() => {
    const scroller = root.current?.querySelector<HTMLElement>('[data-page-scroller]');
    if (!isShown || !scroller) return;

    const update = () => {
      const { top, bottom } = scroller.getBoundingClientRect();
      // Those in a closed section have no place.
      const visible = headings.filter(({ element }) => element.getClientRects().length);
      const topOf = (element: HTMLElement) => element.getBoundingClientRect().top;
      const reached = visible.filter(({ element }) => topOf(element) <= top + REACHED).at(-1)?.element ?? null;
      // The last headings of a page cannot get to the top.
      const isAtEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      const isPickedInSight = !!picked.current?.isConnected && topOf(picked.current) < bottom;
      setCurrent(isAtEnd && isPickedInSight ? picked.current : reached);
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    return () => scroller.removeEventListener('scroll', update);
  }, [isShown, headings, root]);

  const handleOnPick = (element: HTMLElement) => {
    picked.current = element;
    setCurrent(element);
    // It can be in sections that are closed.
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (node.dataset.section !== undefined) node.setAttribute('data-open', '');
    }
    element.scrollIntoView({ block: 'start', behavior: isReduced() ? 'auto' : 'smooth' });
  };

  const renderNodes = (nodes: Node[], depth: number) => (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {nodes.map((node, index) => {
        const { heading, children } = node;
        const { element, text } = heading;
        const isCollapsed = collapsed.includes(element);
        // A closed one stands for what is in it.
        const isCurrent = element === current || (isCollapsed && contains(node, current));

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
                  setCollapsed(isCollapsed ? collapsed.filter((item) => item !== element) : [...collapsed, element])
                }
                sx={{ p: 0.25, visibility: children.length ? 'visible' : 'hidden' }}
              >
                <ChevronRightIcon fontSize="small" sx={turn(isCollapsed ? 0 : 90)} />
              </IconButton>
              <ButtonBase
                title={text}
                aria-current={isCurrent ? 'location' : undefined}
                onClick={() => handleOnPick(element)}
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
