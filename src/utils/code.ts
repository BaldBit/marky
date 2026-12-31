const FENCE = /^[\s>]*(`{3,}|~{3,})/;

/** Returns a function that takes the lines of a page one by one, and tells whether each is part of a block of code. */
export const createCodeTracker = () => {
  let fence = '';

  return (line: string) => {
    const marker = FENCE.exec(line)?.[1];
    if (!fence) {
      fence = marker ?? '';
      return !!marker;
    }
    if (marker?.startsWith(fence)) fence = '';
    return true;
  };
};
