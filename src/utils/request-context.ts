import { AsyncLocalStorage } from 'async_hooks';

/**
 * Per-request context propagated through the async call chain via
 * {@link AsyncLocalStorage}. Holds the correlation id so that every log line
 * emitted while handling a request can be tied back to that request — even
 * across service/repository boundaries — without threading the id manually.
 */
export interface RequestStore {
  correlationId: string;
}

const storage = new AsyncLocalStorage<RequestStore>();

/** Run `callback` (and everything it awaits) within a fresh request context. */
export function runWithRequestContext<T>(store: RequestStore, callback: () => T): T {
  return storage.run(store, callback);
}

/** The current request's correlation id, or `undefined` outside a request. */
export function getCorrelationId(): string | undefined {
  return storage.getStore()?.correlationId;
}
