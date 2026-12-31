import { useState } from 'react';
import { Box, Theme, useMediaQuery } from '@mui/material';
import CodeIcon from '@mui/icons-material/CodeRounded';
import CommentIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import FocusIcon from '@mui/icons-material/CenterFocusStrongOutlined';
import OutlineIcon from '@mui/icons-material/TocRounded';
import PresentIcon from '@mui/icons-material/SlideshowRounded';

import { OpenPage } from '@store/reducer';
import { toCommands, useCommands } from '@hooks/useCommands';
import { useEditorView } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import ActionMenu, { Action } from '@ui/ActionMenu';

import Presentation from './Presentation';

type Props = { page: OpenPage };

/** The ways to look at the open page. */
export default function ViewMenu({ page }: Props) {
  const { onClose, isMarkdown, setIsMarkdown, hasOutline, setHasOutline, hasComments, setHasComments, openComments } =
    useEditorView();
  const { setIsFocused } = useFocusMode();
  // Larger screens have room for this in the toolbar.
  const isSmall = useMediaQuery<Theme>((theme) => theme.breakpoints.down('sm'), { noSsr: true });
  const [isPresenting, setIsPresenting] = useState(false);

  const actions: Action[] = [
    ...(isMarkdown
      ? []
      : [
          {
            label: 'Outline',
            icon: <OutlineIcon fontSize="small" />,
            isOn: hasOutline,
            onClick: () => setHasOutline(!hasOutline),
          },
          {
            label: `Comments${openComments ? ` (${openComments})` : ''}`,
            icon: <CommentIcon fontSize="small" />,
            isOn: hasComments,
            onClick: () => setHasComments(!hasComments),
            divider: true,
          },
        ]),
    // Only one page can be alone on the screen.
    ...(onClose
      ? []
      : [{ label: 'Focus mode', icon: <FocusIcon fontSize="small" />, onClick: () => setIsFocused(true) }]),
    {
      label: 'Present as slides',
      icon: <PresentIcon fontSize="small" />,
      onClick: () => setIsPresenting(true),
      divider: isSmall,
    },
    ...(isSmall
      ? [
          {
            label: isMarkdown ? 'Back to formatted text' : 'Edit as Markdown',
            icon: <CodeIcon fontSize="small" />,
            onClick: () => setIsMarkdown(!isMarkdown),
          },
        ]
      : []),
  ];
  useCommands(toCommands('This page', actions));

  return (
    <Box component="span" flexShrink={0}>
      <ActionMenu label="View" text="View" actions={actions} />
      {isPresenting && <Presentation page={page} onClose={() => setIsPresenting(false)} />}
    </Box>
  );
}
