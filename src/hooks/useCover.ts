import { useEffect, useState } from 'react';

import { COVER_COLORS, getCoverImage } from '@utils/covers';
import { getImagePreview } from '@utils/images';

/** The background that a cover gives. It is empty while an image loads, and undefined without a cover. */
export const useCover = (cover?: string) => {
  const image = getCoverImage(cover);
  const [url, setUrl] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setUrl('');
    if (image) getImagePreview(image).then((found) => isCurrent && setUrl(found));
    return () => {
      isCurrent = false;
    };
  }, [image]);

  const background = image ? url && `url("${url}")` : COVER_COLORS[cover ?? '']?.background;
  return { isImage: !!image, background };
};
