import { useMemo, useRef, useState } from 'react';
import { Box, Button, Stack, Theme, Typography, useMediaQuery } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { PAGE_PANELS_KEY } from '@constants/index';
import { useEditorMode } from '@hooks/useEditorMode';
import { EditorViewContext } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { TRASH_URL } from '@hooks/useRoute';
import { isLive } from '@utils/pageTree';
import { PANEL_WIDTHS } from '@ui/theme';

import Comments from './Comments';
import LockedPage from './LockedPage';
import Outline from './Outline';
import PageBar from './PageBar';
import PageCommands from './PageCommands';
import PageHeader from './PageHeader';
import TextEditor from './TextEditor';

type Props = {
  pageId: string;
  onOpenTag: (tag: string) => void;
  /** Set when there is another page beside it. */
  onClose?: () => void;
};

export default function PageView({ pageId, ...props }: Props) {
  const { spaces, pages } = useStore();
  const page = pages.find((item) => item.id === pageId);

  if (page && isLive({ spaces, pages }, page)) return <LivePage page={page} {...props} />;

  return (
    <Stack height="100%" justifyContent="center" alignItems="center" textAlign="center" spacing={2} p={3}>
      <img src="./empty_files_hero.svg" alt="" width={180} height={180} />
      <Typography variant="h6" component="h1">
        {page ? 'This page is in the trash' : 'This page does not exist, or was deleted for good'}
      </Typography>
      {page && <Button href={TRASH_URL}>Open trash</Button>}
      {props.onClose && (
        <Button variant="outlined" onClick={props.onClose}>
          Close
        </Button>
      )}
    </Stack>
  );
}

function LivePage({ page, onOpenTag, onClose }: Omit<Props, 'pageId'> & { page: OpenPage }) {
  const { workspace } = useStore();
  const root = useRef<HTMLDivElement>(null);
  // Decided once, so that the focus does not move while the first words are typed.
  const [isNew] = useState(!page.title && !page.content);

  const mode = useEditorMode();
  const { isMarkdown, setIsMarkdown } = mode;
  const [isPreviewShown, setIsRendered] = useState(false);
  const [openComments, setOpenComments] = useState(0);
  // Stay as they are for the next page.
  const [panels, setPanels] = useLocalStorage(PAGE_PANELS_KEY, { outline: false, comments: false });
  // With both, no room would be left for the page.
  const isVeryWide = useMediaQuery<Theme>((theme) => theme.breakpoints.up(1400), { noSsr: true });
  const hasRoomForBoth = isVeryWide && !onClose;
  const editorView = useMemo(
    () => ({
      pageId: page.id,
      root,
      onClose,
      isMarkdown,
      setIsMarkdown,
      isRendered: !isMarkdown || isPreviewShown,
      setIsRendered,
      hasOutline: panels.outline && (hasRoomForBoth || !panels.comments),
      setHasOutline: (outline: boolean) =>
        setPanels({ outline, comments: panels.comments && (hasRoomForBoth || !outline) }),
      openComments,
      setOpenComments,
      hasComments: panels.comments,
      setHasComments: (comments: boolean) =>
        setPanels({ comments, outline: panels.outline && (hasRoomForBoth || !comments) }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isMarkdown, isPreviewShown, panels, hasRoomForBoth, openComments, page.id, onClose]
  );
  const { isFocused } = useFocusMode();
  const hasPanels = !isFocused;
  const { hasOutline, hasComments } = editorView;

  return (
    <EditorViewContext.Provider value={editorView}>
      <Stack ref={root} height="100%">
        <PageCommands page={page} />
        <PageBar page={page} />
        {page.lock && !page.isUnlocked ? (
          <LockedPage page={page} />
        ) : (
          <Stack position="relative" minHeight={0} flexGrow={1}>
            <Box
              data-page-scroller
              minHeight={0}
              minWidth={0}
              flexGrow={1}
              overflow="auto"
              sx={{
                // Keeps the line with the cursor from scrolling under the toolbar.
                scrollPaddingTop: 64,
                ...(isFocused && { '& .mdxeditor-toolbar, & .marky-toolbar': { display: 'none' } }),
              }}
            >
              <PageHeader page={page} isNew={isNew} onOpenTag={onOpenTag} />
              <Box
                sx={{
                  position: { md: 'relative' },
                  // On small screens the card covers the end of the page.
                  pb: { xs: hasPanels && (hasOutline || hasComments) ? '45vh' : 0, md: 0 },
                  // The cards are at the edges when the text takes all the room.
                  '&:has(.marky-preview[data-beside])': { '--half-text': '50%' },
                  '--room-left': { md: hasPanels && hasOutline ? `${PANEL_WIDTHS.left + 52}px` : '0px' },
                  '--room-right': { md: hasPanels && hasComments ? `${PANEL_WIDTHS.right + 40}px` : '0px' },
                }}
              >
                <Outline page={page} />
                <TextEditor
                  key={page.loads}
                  content={page.content}
                  spaceId={page.spaceId}
                  pageId={page.id}
                  autoFocus={!isNew}
                  mode={mode}
                  onChange={(content) => workspace.editPage(page.id, { content })}
                />
                <Comments page={page} />
              </Box>
            </Box>
          </Stack>
        )}
      </Stack>
    </EditorViewContext.Provider>
  );
}
