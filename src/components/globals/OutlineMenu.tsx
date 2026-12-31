import { useMemo } from 'react';
import { Menu, MenuItem, Typography } from '@mui/material';

type Props = { anchor: HTMLElement | null; onClose: () => void };

/** The headings of the open page, as they are in the editor. */
const findHeadings = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.marky-content :is(h1, h2, h3, h4, h5, h6)'))
    .map((element) => ({ element, text: element.textContent?.trim() ?? '', level: Number(element.nodeName[1]) }))
    .filter(({ text }) => text);

/** Lists the headings of the open page, to jump to one. */
export default function OutlineMenu({ anchor, onClose }: Props) {
  const headings = useMemo(() => (anchor ? findHeadings() : []), [anchor]);
  const topLevel = Math.min(...headings.map(({ level }) => level));

  const handleOnPick = (element: HTMLElement) => {
    onClose();
    // Once the menu has given the focus back, which can scroll as well.
    setTimeout(() => {
      const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ block: 'start', behavior: isReduced ? 'auto' : 'smooth' });
    });
  };

  return (
    <Menu
      anchorEl={anchor}
      open={!!anchor}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      MenuListProps={{ 'aria-label': 'Outline' }}
      slotProps={{ paper: { sx: { width: 320, maxHeight: '70vh' } } }}
    >
      {headings.map(({ element, text, level }, index) => (
        <MenuItem key={index} onClick={() => handleOnPick(element)} sx={{ pl: 2 + (level - topLevel) * 2 }}>
          <Typography noWrap fontWeight={level === topLevel ? 600 : 400}>
            {text}
          </Typography>
        </MenuItem>
      ))}
      {!headings.length && (
        <Typography px={2} py={1} color="text.secondary">
          The headings of this page will be listed here.
        </Typography>
      )}
    </Menu>
  );
}
