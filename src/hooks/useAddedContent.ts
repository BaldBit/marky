import { useMemo } from 'react';

import { useStore } from '@store';
import { storeImageFile } from '@utils/images';
import { count } from '@utils/index';
import { convertCopiedHtml } from '@utils/richPaste';

/** Stores what is pasted or dropped in a text, and tells about what could not be. */
export const useAddedContent = () => {
  const { workspace } = useStore();

  return useMemo(
    () => ({
      /** Converts copied web pages and documents to Markdown. */
      convertHtml: async (html: string) => {
        try {
          const { markdown, online, missing } = await convertCopiedHtml(html);
          const problems = [
            ...(online ? [`${count(online, 'image')} could not be downloaded and will only show online.`] : []),
            ...(missing ? [`${count(missing, 'image')} could not be read. Copy and paste them one by one.`] : []),
          ];
          if (problems.length) workspace.notify('warning', problems.join(' '));
          return markdown;
        } catch (error) {
          console.error(error);
          workspace.notify('error', 'Could not paste: the browser storage is full or blocked.');
          return '';
        }
      },
      /** Resolves to the address of the image. */
      storeImage: async (file: File) => {
        try {
          return await storeImageFile(file);
        } catch (error) {
          workspace.notify('error', 'Could not add the image: the browser storage is full or blocked.');
          throw error;
        }
      },
    }),
    [workspace]
  );
};
