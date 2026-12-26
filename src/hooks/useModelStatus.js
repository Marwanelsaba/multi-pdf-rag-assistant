import { useCallback, useEffect, useRef, useState } from 'react';
import { getModelStatus } from '../services/api';

/** Track whether Ollama can answer. Checking on focus notices when it was started in another window. */
export default function useModelStatus() {
  const [status, setStatus] = useState({ state: 'checking' });

  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++latest.current;
    const result = await getModelStatus().catch(() => ({ state: 'unknown' }));
    // Finding Ollama offline takes longer, so an older check can finish after a newer one.
    if (current === latest.current) setStatus(result);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);

  return { ...status, refresh };
}
