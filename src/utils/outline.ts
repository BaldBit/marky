export type Heading = { text: string; level: number };
export type OutlineNode<T extends Heading> = { heading: T; children: OutlineNode<T>[] };

/** Puts every heading inside the last one before it with a higher rank, also when a rank is skipped. */
export const buildOutline = <T extends Heading>(headings: T[]): OutlineNode<T>[] => {
  const top: OutlineNode<T>[] = [];
  const path: OutlineNode<T>[] = [];

  headings.forEach((heading) => {
    const node = { heading, children: [] };
    while (path.length && path.at(-1)!.heading.level >= heading.level) path.pop();
    (path.at(-1)?.children ?? top).push(node);
    path.push(node);
  });
  return top;
};
