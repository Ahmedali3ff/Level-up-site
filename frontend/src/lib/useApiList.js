import { useEffect, useState } from 'react';
import { api } from './api.js';

// Loads a public list. Fails quietly to an empty list so pages still render without the backend.
export function useApiList(path) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let alive = true;
    api(path).then((rows) => alive && Array.isArray(rows) && setItems(rows)).catch(() => {});
    return () => { alive = false; };
  }, [path]);
  return items;
}
