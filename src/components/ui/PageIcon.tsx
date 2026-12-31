import { Box } from '@mui/material';

type Props = { icon?: string };

/** The icon of a page in front of its title. It says nothing that the title does not. */
export default function PageIcon({ icon }: Props) {
  if (!icon) return null;

  return (
    <Box component="span" aria-hidden sx={{ mr: 0.75, fontWeight: 400 }}>
      {icon}
    </Box>
  );
}
