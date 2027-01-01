import { useEffect, useState } from 'react';

/** Whether the browser promised not to clear the pages by itself, or null when it cannot tell. */
export const useStorageProtection = () => {
  const [isProtected, setIsProtected] = useState<boolean | null>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setIsProtected, console.error);
  }, []);

  /** Asks for it. Some browsers ask the user, and others decide by how much the app is used. */
  const protect = async () => {
    const isGranted = await navigator.storage.persist();
    setIsProtected(isGranted);
    return isGranted;
  };

  return { isProtected, protect };
};
