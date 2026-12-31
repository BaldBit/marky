import { findImageIds } from './links';

/** The colors that can be behind the header of a page. */
export const COVER_COLORS: Record<string, { label: string; background: string }> = {
  teal: { label: 'Teal', background: 'linear-gradient(120deg, #00695c, #4db6ac)' },
  sea: { label: 'Sea', background: 'linear-gradient(120deg, #01579b, #4dd0e1)' },
  dusk: { label: 'Dusk', background: 'linear-gradient(120deg, #4527a0, #f06292)' },
  sunrise: { label: 'Sunrise', background: 'linear-gradient(120deg, #e65100, #ffd54f)' },
  forest: { label: 'Forest', background: 'linear-gradient(120deg, #1b5e20, #aed581)' },
  stone: { label: 'Stone', background: 'linear-gradient(120deg, #37474f, #b0bec5)' },
};

/** The link to the image of a cover, when it is one. */
export const getCoverImage = (cover?: string) => (cover && findImageIds(cover).length ? cover : undefined);
