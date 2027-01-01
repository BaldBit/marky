import { useCallback, useState } from 'react';

import { EDITOR_MODE_KEY } from '@constants/index';
import { useStore } from '@store';

import { useLocalStorage } from './useLocalStorage';

/** Whether text is written as Markdown, which it is until someone picks formatted text. It is remembered for the next. */
export const useEditorMode = () => {
  const { workspace } = useStore();
  const [mode, setMode] = useLocalStorage<'markdown' | 'formatted'>(EDITOR_MODE_KEY, 'markdown');
  // Some Markdown can only be edited as it is written. That is no reason to change what was picked.
  const [isUnreadable, setIsUnreadable] = useState(false);

  const setIsMarkdown = (isMarkdown: boolean) => {
    setIsUnreadable(false);
    setMode(isMarkdown ? 'markdown' : 'formatted');
  };

  const onUnreadable = useCallback(() => {
    setIsUnreadable(true);
    workspace.notify('info', 'This has Markdown or HTML that formatted text cannot show, so it stays as Markdown.');
  }, [workspace]);

  return { isMarkdown: isUnreadable || mode === 'markdown', setIsMarkdown, onUnreadable };
};
