import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { readVersions } from '@db/index';
import { PageVersion } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import MarkdownPreview from '@ui/MarkdownPreview';
import TextDiff from '@ui/TextDiff';

type View = 'since' | 'before' | 'preview';

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The title is part of a version, so it is compared as the first line. */
const toText = (version: { title: string; content: string }) => `${getTitle(version)}\n\n${version.content}`;

type Props = { page: OpenPage; onClose: () => void };

/** Lists the earlier versions of a page, compares them, and puts one back. */
export default function HistoryDialog({ page, onClose }: Props) {
  const { workspace } = useStore();
  const [versions, setVersions] = useState<PageVersion[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [view, setView] = useState<View>('since');

  useEffect(() => {
    // What was just typed may be the reason for a new version.
    workspace
      .save()
      .then(() => readVersions(page.id))
      .then(setVersions, (error) => {
        console.error(error);
        setHasFailed(true);
      });
  }, [workspace, page.id]);

  const selected = versions?.[selectedIndex];
  const previous = versions?.[selectedIndex + 1];

  const handleOnRestore = async () => {
    if (!selected || !(await workspace.restoreVersion(page.id, selected.createdAt))) return;
    workspace.notify('success', 'Version restored. What it replaced is in the history');
    onClose();
  };

  return (
    <Dialog open fullWidth maxWidth="lg" onClose={onClose} PaperProps={{ sx: { height: '85vh' } }}>
      <DialogTitle>History of {getTitle(page)}</DialogTitle>
      <DialogContent dividers sx={{ display: 'flex', p: 0 }}>
        {!selected ? (
          <Typography p={3}>
            {hasFailed && 'The history could not be read.'}
            {versions && 'There are no earlier versions yet. They are kept while you change the page.'}
          </Typography>
        ) : (
          <>
            <List
              aria-label="Versions"
              sx={{ flex: '0 0 220px', overflow: 'auto', px: 1, borderRight: 1, borderColor: 'divider' }}
            >
              {versions.map((version, index) => (
                <ListItemButton
                  key={version.createdAt}
                  selected={version === selected}
                  aria-current={version === selected}
                  onClick={() => setSelectedIndex(index)}
                >
                  <ListItemText primary={formatTime(version.createdAt)} />
                </ListItemButton>
              ))}
            </List>
            <Stack flexGrow={1} minWidth={0}>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                aria-label="What to show"
                value={view}
                onChange={(_, newView: View | null) => newView && setView(newView)}
                sx={{ p: 1.5 }}
              >
                <ToggleButton value="since">Changes since then</ToggleButton>
                <ToggleButton value="before" disabled={!previous}>
                  Changes in this version
                </ToggleButton>
                <ToggleButton value="preview">Preview</ToggleButton>
              </ToggleButtonGroup>
              <Box flexGrow={1} minHeight={0} overflow="auto" px={2} pb={2}>
                {view === 'preview' && (
                  <>
                    <Typography variant="h4">{getTitle(selected)}</Typography>
                    <MarkdownPreview markdown={selected.content} />
                  </>
                )}
                {view === 'since' && <TextDiff before={toText(selected)} after={toText(page)} />}
                {view === 'before' &&
                  (previous ? (
                    <TextDiff before={toText(previous)} after={toText(selected)} />
                  ) : (
                    <Typography>This is the oldest version that was kept.</Typography>
                  ))}
              </Box>
            </Stack>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Close
        </Button>
        <Button disabled={!selected} onClick={handleOnRestore}>
          Restore this version
        </Button>
      </DialogActions>
    </Dialog>
  );
}
