import { useEffect, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 250;

export function useDebouncedSearch(search: string): string {
  const [settled, setSettled] = useState(search);

  useEffect(() => {
    const timeout = setTimeout(() => setSettled(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [search]);

  return settled;
}
