import { createContext, useContext } from 'react';

/** Whether everything but the page is hidden. */
type FocusMode = { isFocused: boolean; setIsFocused: (isFocused: boolean) => void };

export const FocusModeContext = createContext<FocusMode>({ isFocused: false, setIsFocused: () => undefined });

export const useFocusMode = () => useContext(FocusModeContext);
