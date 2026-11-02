/** Share a rotating refresh token request between simultaneous API calls. */
export function singleFlight<T>(operation: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (pending) return pending;
    const current = Promise.resolve().then(operation);
    pending = current;
    const clear = () => { if (pending === current) pending = null; };
    current.then(clear, clear);
    return current;
  };
}
