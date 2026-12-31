import { createContext, useContext } from 'react';

/** Whether the open page is edited as Markdown. The toolbar and the page's menu can both change it. */
type EditorView = { isMarkdown: boolean; setIsMarkdown: (isMarkdown: boolean) => void };

export const EditorViewContext = createContext<EditorView>({ isMarkdown: false, setIsMarkdown: () => undefined });

export const useEditorView = () => useContext(EditorViewContext);
