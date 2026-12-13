import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../utils/apiError';

// Loads data when a page opens (and again when `deps` change). Every page needs the
// same three states — loading, error, data — so they live here once.
export function useFetch(load, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const latest = useRef(0);

  const reload = useCallback(() => {
    latest.current += 1;
    const requestId = latest.current;
    setState((s) => ({ ...s, error: '', loading: true }));
    load()
      .then((data) => ({ data, error: '', loading: false }))
      .catch((err) => ({ data: null, error: getErrorMessage(err), loading: false }))
      .then((next) => {
        // Ignore a slow answer if a newer request was already sent.
        if (requestId === latest.current) setState(next);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload, setData };
}
