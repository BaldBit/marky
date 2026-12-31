import { ReactNode, useState } from 'react';
import { Button, IconButton, ListItemIcon, Menu, MenuItem, Switch } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMoreRounded';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';

import { turn } from './theme';

export type Action = {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  /** Draws a line after it. */
  divider?: boolean;
  /** Makes it a switch, which is on or off. The menu then stays open, to show that it changed. */
  isOn?: boolean;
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
        <Button
          {...triggerProps}
          variant="text"
          endIcon={<ExpandMoreIcon sx={turn(anchor ? 180 : 0)} />}
          sx={{ px: 1.5, flexShrink: 0 }}
        >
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
            {...(action.isOn !== undefined && { role: 'menuitemcheckbox', 'aria-checked': action.isOn })}
            sx={{ color: action.isDanger ? 'error.main' : undefined }}
            onClick={() => {
              if (action.isOn === undefined) setAnchor(null);
              action.onClick();
            }}
          >
            {action.icon && <ListItemIcon sx={{ color: 'inherit' }}>{action.icon}</ListItemIcon>}
            {action.label}
            {action.isOn !== undefined && (
              // Only shows the state. The whole item is what is pressed.
              <Switch
                size="small"
                checked={action.isOn}
                inputProps={{ 'aria-hidden': true, tabIndex: -1, readOnly: true }}
                sx={{ ml: 'auto', left: 8, pointerEvents: 'none' }}
              />
            )}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
