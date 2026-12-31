import { createContext, ReactNode, useContext, useEffect, useRef } from 'react';

import { Action } from '@ui/ActionMenu';

/** Something that can be done from the search, without the mouse. */
export type Command = {
  title: string;
  /** What it is for or acts on, such as "This page". */
  group: string;
  /** Other words that find it. */
  words?: string;
  icon?: ReactNode;
  /** The key that does the same together with Cmd or Ctrl. */
  shortcut?: string;
  run: () => void;
};

type Source = { current: Command[] };

type Commands = {
  /** What is on the screen puts its commands in here, so the search offers those that fit. */
  sources: Set<Source>;
  /** Of two pages beside each other, only the one that was used last offers commands. */
  isActive: boolean;
  openSearch: (options?: { tags?: string[]; besideId?: string }) => void;
};

export const CommandsContext = createContext<Commands>({
  sources: new Set(),
  isActive: true,
  openSearch: () => undefined,
});

/** Offers commands in the search for as long as the component is on the screen. */
export const useCommands = (commands: Command[]) => {
  const { sources, isActive } = useContext(CommandsContext);
  const latest = useRef(commands);
  latest.current = commands;
  const hasCommands = isActive && !!commands.length;

  useEffect(() => {
    if (!hasCommands) return;
    sources.add(latest);
    return () => {
      sources.delete(latest);
    };
  }, [sources, hasCommands]);
};

/** Turns what is in a menu into commands. */
export const toCommands = (group: string, actions: Action[]): Command[] =>
  actions.map(({ label, icon, isOn, onClick }) => ({
    group,
    title: isOn === undefined ? label : `${isOn ? 'Hide' : 'Show'} ${label.toLowerCase()}`,
    icon,
    run: onClick,
  }));
