import { createContext, RefObject, useContext } from 'react';

/** Whether the open page is edited as Markdown, and what is shown beside it. */
type EditorView = {
  pageId?: string;
  /** The part of the screen that the page is in. Two pages can be open beside each other. */
  root: RefObject<HTMLElement>;
  /** Closes this page, when there is another one beside it. */
  onClose?: () => void;
  isMarkdown: boolean;
  setIsMarkdown: (isMarkdown: boolean) => void;
  /** Whether the text is shown as it reads. Markdown without its preview is not. */
  isRendered: boolean;
  setIsRendered: (isRendered: boolean) => void;
  hasOutline: boolean;
  setHasOutline: (hasOutline: boolean) => void;
  hasComments: boolean;
  setHasComments: (hasComments: boolean) => void;
  /** How many comments are not resolved. */
  openComments: number;
  setOpenComments: (openComments: number) => void;
};

export const EditorViewContext = createContext<EditorView>({
  root: { current: null },
  isMarkdown: false,
  setIsMarkdown: () => undefined,
  isRendered: true,
  setIsRendered: () => undefined,
  hasOutline: false,
  setHasOutline: () => undefined,
  hasComments: false,
  setHasComments: () => undefined,
  openComments: 0,
  setOpenComments: () => undefined,
});

export const useEditorView = () => useContext(EditorViewContext);
