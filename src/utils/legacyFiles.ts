import { LEGACY_FILES_KEY } from '@constants/index';
import { NewPage } from '@type/workspace.types';

/** Reads the files saved by earlier versions of the app. They are left in place as a fallback. */
export const readLegacyFiles = (): NewPage[] => {
  try {
    const files: unknown = JSON.parse(localStorage.getItem(LEGACY_FILES_KEY) ?? '[]');
    if (!Array.isArray(files)) return [];

    return files
      .filter((file) => typeof file?.content === 'string')
      .map(({ name, content, originalContent }) => ({
        title: String(name ?? ''),
        content,
        originalContent: typeof originalContent === 'string' ? originalContent : undefined,
      }));
  } catch (error) {
    console.error(error);
    return [];
  }
};
