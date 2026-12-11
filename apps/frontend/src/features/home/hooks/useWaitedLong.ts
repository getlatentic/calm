import { useEffect, useState } from "react";

/** Whether ``ms`` have passed since the wait numbered ``wait`` began; a new number starts a new wait. */
export function useWaitedLong(ms: number, wait: number): boolean {
  const [longFor, setLongFor] = useState<null | number>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setLongFor(wait), ms);
    return () => window.clearTimeout(timer);
  }, [ms, wait]);
  return longFor === wait;
}
