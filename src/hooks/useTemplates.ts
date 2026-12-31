import { useMemo } from 'react';
import TemplateIcon from '@mui/icons-material/DashboardCustomizeOutlined';

import { useStore } from '@store';
import { getTitle } from '@utils/index';
import { getLivePages, getPath } from '@utils/pageTree';
import { Template, templates } from '@utils/templates';

/** The pages that were made templates, from every space, after the ones that come with the app. */
export const useTemplates = (): (Template & { isOwn?: boolean })[] => {
  const { spaces, pages } = useStore();

  return useMemo(
    () => [
      ...templates,
      ...getLivePages({ spaces, pages })
        .filter((page) => page.isTemplate)
        .sort((a, b) => getTitle(a).localeCompare(getTitle(b)))
        .map((page) => ({
          label: getTitle(page),
          detail: getPath({ spaces, pages }, page),
          Icon: TemplateIcon,
          create: () => {
            const { title, content, tags, icon, cover } = page;
            return { title, content, tags, icon, cover };
          },
          isOwn: true,
        })),
    ],
    [spaces, pages]
  );
};
