import { ReactNode, useState } from 'react';
import { Button, IconButton, ListItemIcon, Menu, MenuItem } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMoreRounded';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';

export type Action = {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  /** Draws a line after it. */
  divider?: boolean;
  /** Shows that it takes something away. */
  isDanger?: boolean;
};

type Props = {
  /** What the menu is for. */
  label: string;
  /** Shown on the button. Without it the button is an icon, which only suits menus of further actions. */
  text?: string;
  actions: Action[];
};

/** A button that opens a menu of actions. */
export default function ActionMenu({ label, text, actions }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const triggerProps = {
    'aria-haspopup': 'menu',
    'aria-expanded': !!anchor,
    color: 'inherit',
    size: 'small',
    onClick: (event: React.MouseEvent<HTMLElement>) => setAnchor(event.currentTarget),
  } as const;

  return (
    <>
      {text ? (
        <Button {...triggerProps} variant="text" endIcon={<ExpandMoreIcon />} sx={{ px: 1.5, flexShrink: 0 }}>
          {text}
        </Button>
      ) : (
        <IconButton {...triggerProps} aria-label={label} title={label}>
          <MoreHorizIcon />
        </IconButton>
      )}
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} MenuListProps={{ 'aria-label': label }}>
        {actions.map((action) => (
          <MenuItem
            key={action.label}
            divider={action.divider}
            sx={{ color: action.isDanger ? 'error.main' : undefined }}
            onClick={() => {
              setAnchor(null);
              action.onClick();
            }}
          >
            {action.icon && <ListItemIcon sx={{ color: 'inherit' }}>{action.icon}</ListItemIcon>}
            {action.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
