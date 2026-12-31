import { Link } from '@mui/material';

/** The logo is white, so it goes on the teal frame. */
export default function Logo() {
  return (
    <Link href="#/" aria-label="Marky, home" sx={{ display: 'flex', borderRadius: 1 }}>
      <img src="./marky_logo.svg" alt="" width={104} height={36} />
    </Link>
  );
}
