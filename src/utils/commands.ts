type Named = { title: string; group: string; words?: string };

const toWords = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Finds the commands that have a word starting with each word of the query. Those whose title starts with it come first. */
export const findCommands = <T extends Named>(commands: T[], query: string): T[] => {
  const terms = toWords(query);
  const isFirst = ({ title }: T) => title.toLowerCase().startsWith(query.trim().toLowerCase());

  return commands
    .filter(({ title, group, words = '' }) => {
      const known = toWords(`${title} ${group} ${words}`);
      return terms.every((term) => known.some((word) => word.startsWith(term)));
    })
    .sort((a, b) => Number(isFirst(b)) - Number(isFirst(a)));
};

/** Whether the query looks like the name of a command, rather than like something to search for. */
export const isCommandName = (command: Pick<Named, 'title'> | undefined, query: string) =>
  query.trim().length > 1 &&
  !!command &&
  [command.title, command.title.replace(/^Go to /, '')].some((name) =>
    name.toLowerCase().startsWith(query.trim().toLowerCase())
  );
