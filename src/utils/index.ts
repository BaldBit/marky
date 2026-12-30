/**
 * Extracts the name and extension from a given file name.
 *
 * @param fileName - The file name including the extension.
 * @returns An object containing the name and the lower case extension, which is empty if there is none.
 */
export const getFileNameAndExtension = (fileName: string) => {
  const lastDot = fileName.lastIndexOf('.');

  if (lastDot <= 0) return { name: fileName, extension: '' };

  return { name: fileName.slice(0, lastDot), extension: fileName.slice(lastDot + 1).toLowerCase() };
};

export const getTitle = (page: { title: string }) => page.title.trim() || 'Untitled';

export const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;
