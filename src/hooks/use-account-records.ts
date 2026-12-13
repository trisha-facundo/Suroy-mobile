import { useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

type Mutation<T> = (value: T) => T;
type Persist = (ownerId: string, signal: AbortSignal) => Promise<void>;

type AccountScope<T> = {
  ownerId: string;
  value: T;
  ready: boolean;
  read?: AbortController;
  write?: AbortController;
  pending: { preview?: Mutation<T> }[];
  queue: Promise<unknown>;
  publish: () => void;
  refresh: () => void;
};

function visibleValue<T>({ value, pending }: AccountScope<T>) {
  return pending.reduce((result, operation) => operation.preview ? operation.preview(result) : result, value);
}

const requestTimeoutMs = 8000;

export function useAccountRecords<T>(
  ownerId: string | undefined,
  initialValue: T,
  load?: (ownerId: string, signal: AbortSignal) => Promise<T>,
  writeTimeoutMs = requestTimeoutMs,
) {
  const [snapshot, setSnapshot] = useState<{ ownerId?: string; value: T; ready: boolean }>({
    ownerId, value: initialValue, ready: !ownerId || !load,
  });
  const active = useRef<AccountScope<T> | null>(null);
  if (snapshot.ownerId !== ownerId) {
    setSnapshot({ ownerId, value: initialValue, ready: !ownerId || !load });
  }

  useLayoutEffect(() => {
    if (!ownerId) return;

    const scope: AccountScope<T> = {
      ownerId, value: initialValue, ready: !load, pending: [], queue: Promise.resolve(), publish, refresh,
    };
    active.current = scope;
    function publish() {
      if (active.current === scope) setSnapshot({ ownerId: scope.ownerId, value: visibleValue(scope), ready: scope.ready });
    }

    function refresh() {
      if (!load || scope.read || scope.pending.length || active.current !== scope) return;
      const request = new AbortController();
      scope.read = request;
      const timeout = setTimeout(() => request.abort(), requestTimeoutMs);
      void load(scope.ownerId, request.signal)
        .then((value) => {
          if (!request.signal.aborted) scope.value = value;
        })
        .catch(() => { /* Keep the last confirmed value when a refresh fails. */ })
        .finally(() => {
          clearTimeout(timeout);
          if (scope.read !== request) return;
          scope.read = undefined;
          scope.ready = true;
          publish();
        });
    }

    refresh();
    const subscription = load && AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      active.current = null;
      scope.read?.abort();
      scope.write?.abort();
      subscription?.remove();
    };
  }, [ownerId, initialValue, load]);

  function currentValue(expectedOwnerId: string) {
    const scope = active.current;
    return scope?.ownerId === expectedOwnerId ? visibleValue(scope) : initialValue;
  }

  function mutate(expectedOwnerId: string, change: Mutation<T>, persist: Persist, optimistic = false) {
    const scope = active.current;
    if (scope?.ownerId !== expectedOwnerId) return Promise.reject(new Error('Account changed.'));

    if (!load) {
      scope.value = change(scope.value);
      scope.publish();
      return Promise.resolve();
    }

    // A read that began before a write must not replace the result of that write.
    scope.read?.abort();
    scope.read = undefined;
    const operation = { preview: optimistic ? change : undefined };
    scope.pending.push(operation);
    if (optimistic) scope.publish();

    const completion = scope.queue.then(async () => {
      if (active.current !== scope) throw new Error('Account changed.');
      const request = new AbortController();
      scope.write = request;
      const timeout = setTimeout(() => request.abort(), writeTimeoutMs);
      try {
        await persist(scope.ownerId, request.signal);
        if (active.current !== scope || request.signal.aborted) throw new Error('Save interrupted.');
        scope.value = change(scope.value);
      } finally {
        clearTimeout(timeout);
        scope.write = undefined;
      }
    }).finally(() => {
      scope.pending = scope.pending.filter((item) => item !== operation);
      scope.publish();
      // Reconcile both known failures and requests that might have committed before losing their response.
      scope.refresh();
    });
    scope.queue = completion.catch(() => {});
    return completion;
  }

  return {
    value: snapshot.ownerId === ownerId ? snapshot.value : initialValue,
    loading: Boolean(ownerId && load && (snapshot.ownerId !== ownerId || !snapshot.ready)),
    currentValue,
    isCurrentOwner: (expectedOwnerId: string) => active.current?.ownerId === expectedOwnerId,
    mutate,
  };
}
