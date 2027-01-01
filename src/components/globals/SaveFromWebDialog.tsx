import { MouseEvent, ReactNode } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material';
import BookmarkIcon from '@mui/icons-material/BookmarkAddRounded';

import { useStore } from '@store';
import { useInstallPrompt } from '@hooks/useInstallPrompt';
import { createBookmark, isAndroid } from '@utils/clip';
import { formatShortcut } from '@utils/keyboard';
import Section from '@ui/Section';
import { tint } from '@ui/theme';

const BUTTON_NAME = 'Save to Marky';

/** A browser that has the button in its bookmarks bar, above an article. */
function Picture() {
  return (
    <Box
      component="svg"
      viewBox="0 0 400 132"
      aria-hidden
      sx={({ palette }) => ({
        display: 'block',
        width: '100%',
        borderRadius: 2,
        bgcolor: tint(5),
        '& .paper': { fill: palette.background.paper, stroke: palette.divider },
        '& .line': { fill: palette.text.primary, opacity: 0.14 },
        '& .ink': { fill: palette.text.primary, opacity: 0.6 },
        '& .button': { fill: palette.primary.main },
        '& text': { fill: palette.primary.contrastText, fontSize: 11, fontWeight: 700 },
      })}
    >
      <path className="paper" d="M40 132V28a12 12 0 0 1 12-12h296a12 12 0 0 1 12 12v104" />
      {[56, 68, 80].map((x) => (
        <circle key={x} className="line" cx={x} cy="31" r="4" />
      ))}
      <rect className="line" x="100" y="24" width="200" height="14" rx="7" />
      <rect className="line" x="56" y="54" width="44" height="8" rx="4" />
      <rect className="line" x="112" y="54" width="36" height="8" rx="4" />
      <rect className="button" x="160" y="46" width="100" height="24" rx="12" />
      <text x="210" y="62" textAnchor="middle">
        {BUTTON_NAME}
      </text>
      <rect className="ink" x="56" y="86" width="150" height="10" rx="5" />
      <rect className="line" x="56" y="106" width="288" height="7" rx="3.5" />
      <rect className="line" x="56" y="120" width="250" height="7" rx="3.5" />
    </Box>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="li" sx={{ '&::marker': { fontWeight: 700, color: 'primary.main' } }}>
      <Typography fontWeight={700}>{title}</Typography>
      <Typography component="div" variant="body2" color="text.secondary">
        {children}
      </Typography>
    </Box>
  );
}

/** On a computer, a bookmark takes the whole article. */
function FromBookmark() {
  const { workspace } = useStore();
  const bookmark = createBookmark(window.location.origin + window.location.pathname);

  // React warns about such an address, as it is usually a mistake.
  const setAddress = (link: HTMLAnchorElement | null) => link?.setAttribute('href', bookmark);

  const handleOnClick = (event: MouseEvent) => {
    event.preventDefault();
    workspace.notify('info', 'Hold this button and drag it up to your bookmarks bar. Then press it on any website.');
  };

  const handleOnCopy = async () => {
    try {
      await navigator.clipboard.writeText(bookmark);
      workspace.notify('success', 'Copied. Now paste it as the address of a new bookmark.');
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'The browser did not allow copying');
    }
  };

  return (
    <>
      <Typography>
        Found an article worth keeping? One press turns it into a page in Marky, without the menus around it. You only
        set this up once.
      </Typography>
      <Picture />
      <Stack component="ol" spacing={2} m={0} pl={2.5}>
        <Step title="Show the bookmarks bar of your browser">
          It is the row under the address. If you do not see it, press {formatShortcut('Shift+B')}.
        </Step>
        <Step title="Drag this button onto that bar">
          <Button
            ref={setAddress}
            component="a"
            href="#"
            draggable
            startIcon={<BookmarkIcon />}
            onClick={handleOnClick}
            sx={{ mt: 1, cursor: 'grab' }}
          >
            {BUTTON_NAME}
          </Button>
        </Step>
        <Step title="On any website, press it in the bar">
          Marky opens and shows the article, and you choose whether to save it. To keep only a part, select that part
          first.
        </Step>
      </Stack>
      <Section
        title="Can’t drag the button?"
        detail="Some browsers do not let you drag it, and some hide the bar. Then you can make the same bookmark by hand. A bookmark usually holds the address of a site. This one holds a bit of code instead, which sends the page you are reading to Marky, so that code is what you copy."
      >
        <Stack component="ol" spacing={2} m={0} pl={2.5}>
          <Step title="Copy the code">
            <Button variant="outlined" onClick={handleOnCopy} sx={{ mt: 1 }}>
              Copy the bookmark code
            </Button>
          </Step>
          <Step title="Add a new bookmark in your browser">
            Use its bookmarks menu, and name the bookmark {BUTTON_NAME}.
          </Step>
          <Step title="Paste the code as its address">The field is often called URL. Replace what is in it.</Step>
        </Stack>
      </Section>
      <Typography variant="body2" color="text.secondary">
        A few websites block bookmarks like this. There, copy the text and paste it in a page.
      </Typography>
    </>
  );
}

/** On Android, the installed app is in the share menu. */
function FromShareMenu() {
  const install = useInstallPrompt();
  const isInstalled = useMediaQuery('(display-mode: standalone)', { noSsr: true });

  return (
    <>
      <Typography>
        Found something worth keeping? Share it to Marky from your browser, and it becomes a page with a link to the
        site.
      </Typography>
      <Stack component="ol" spacing={2} m={0} pl={2.5}>
        {!isInstalled && (
          <Step title="Install Marky on this phone">
            {install ? (
              <Button onClick={install} sx={{ mt: 1 }}>
                Install app
              </Button>
            ) : (
              'Open the menu of Chrome and pick “Add to Home screen”. Only an installed app is in the share menu.'
            )}
          </Step>
        )}
        <Step title="On any website, open the share menu">
          Press Share in the menu of the browser. To keep a quote, select the words first and press Share beside them.
        </Step>
        <Step title="Pick Marky">Marky shows what it got, and you choose whether to save it.</Step>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        A phone shares the link or the words you selected, not the whole article. To keep all of it, copy its text and
        paste it in a page.
      </Typography>
    </>
  );
}

/** Explains how to save a page of any site. That differs between computers and phones. */
export default function SaveFromWebDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog open maxWidth="sm" fullWidth onClose={onClose} aria-labelledby="from-web-title">
      <DialogTitle id="from-web-title">Save from a website</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>{isAndroid ? <FromShareMenu /> : <FromBookmark />}</Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
