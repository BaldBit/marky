import { createContext, useContext } from 'react';

/** Whether the open page is edited as Markdown, and what is shown beside it. */
type EditorView = {
  isMarkdown: boolean;
  setIsMarkdown: (isMarkdown: boolean) => void;
  hasOutline: boolean;
  setHasOutline: (hasOutline: boolean) => void;
  hasComments: boolean;
  setHasComments: (hasComments: boolean) => void;
  /** How many comments are not resolved. */
  openComments: number;
  setOpenComments: (openComments: number) => void;
};

export const EditorViewContext = createContext<EditorView>({
  isMarkdown: false,
  setIsMarkdown: () => undefined,
  hasOutline: false,
  setHasOutline: () => undefined,
  hasComments: false,
  setHasComments: () => undefined,
  openComments: 0,
  setOpenComments: () => undefined,
});

export const useEditorView = () => useContext(EditorViewContext);
