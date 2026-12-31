import { useState } from 'react';
import { Divider, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import CheckIcon from '@mui/icons-material/CheckRounded';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMoreRounded';

import { useStore } from '@store';
import { navigate, spaceUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { liveSpaces } from '@utils/pageTree';
import NameDialog from '@ui/NameDialog';
import NavRow from '@ui/NavRow';

type Props = { space?: Space };

/** Picks the space whose pages are listed, or makes a new one. */
export default function SpaceSwitcher({ space }: Props) {
  const { spaces, workspace } = useStore();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleOnCreate = async (name: string) => {
    const created = await workspace.createSpace(name);
    if (created) navigate(spaceUrl(created.id));
  };

  return (
    <>
      <NavRow
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ minHeight: 48 }}
      >
        <Typography component="span" flexGrow={1} minWidth={0} sx={{ font: 'inherit', lineHeight: 1.3 }}>
          <Typography component="span" display="block" variant="caption" lineHeight={1.3} sx={{ opacity: 0.8 }}>
            Space
          </Typography>
          <Typography component="span" display="block" noWrap fontWeight={700} lineHeight={1.3}>
            {space?.name ?? 'None yet'}
          </Typography>
        </Typography>
        <UnfoldMoreIcon fontSize="small" />
      </NavRow>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        MenuListProps={{ 'aria-label': 'Switch space' }}
        slotProps={{ paper: { sx: { width: 264, maxHeight: '70vh' } } }}
      >
        {liveSpaces(spaces).map(({ id, name }) => (
          <MenuItem
            key={id}
            selected={id === space?.id}
            onClick={() => {
              setAnchor(null);
              navigate(spaceUrl(id));
            }}
          >
            <ListItemText primary={name} primaryTypographyProps={{ noWrap: true, fontWeight: 600 }} />
            {id === space?.id && <CheckIcon fontSize="small" />}
          </MenuItem>
        ))}
        {space && <Divider />}
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setIsCreating(true);
          }}
        >
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          New space
        </MenuItem>
      </Menu>
      {isCreating && (
        <NameDialog
          title="New space"
          confirmLabel="Create"
          onConfirm={handleOnCreate}
          onClose={() => setIsCreating(false)}
        />
      )}
    </>
  );
}
