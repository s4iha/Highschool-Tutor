/**
 * In-process single-flight request coalescing registry anchored on `globalThis`
 * so concurrent cache misses share one upstream execution per resource key.
 */

export interface SingleFlightResult<T> {
  value: T;
  coalesced: boolean;
}

const globalForSingleFlight = globalThis as typeof globalThis & {
  __hstSingleFlight?: Map<string, Promise<unknown>>;
};

function getRegistry(): Map<string, Promise<unknown>> {
  if (!globalForSingleFlight.__hstSingleFlight) {
    globalForSingleFlight.__hstSingleFlight = new Map<string, Promise<unknown>>();
  }
  return globalForSingleFlight.__hstSingleFlight;
}

/**
 * Ensures at most one in-flight execution of `fn` per `key` within this Node.js runtime.
 * Concurrent callers await the identical active promise and receive `{ value, coalesced: true }`.
 * Guarantees removal of `key` on resolve or reject via `finally`.
 */
export async function runSingleFlight<T>(
  key: string,
  fn: () => Promise<T>
): Promise<SingleFlightResult<T>> {
  const registry = getRegistry();
  const existing = registry.get(key) as Promise<T> | undefined;

  if (existing) {
    const value = await existing;
    return { value, coalesced: true };
  }

  const promise: Promise<T> = Promise.resolve()
    .then(fn)
    .finally(() => {
      if (registry.get(key) === promise) {
        registry.delete(key);
      }
    });

  registry.set(key, promise);
  const value = await promise;
  return { value, coalesced: false };
}

export function getInFlightCount(): number {
  return getRegistry().size;
}

export function clearSingleFlightForTests(): void {
  getRegistry().clear();
}
