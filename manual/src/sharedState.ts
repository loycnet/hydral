import type { SharedState } from '../heads/demoHost';

/** Makes state for examples in several heads to share, starting with `initial`. */
export function makeSharedState<T extends object>(initial: T): Omit<SharedState, 'get'> & { get(): T } {
    let current = initial;
    const listeners = new Set<() => void>();
    return {
        // The same object until the next change, as useSyncExternalStore needs
        get: () => current,
        set(name, value) {
            if (!Object.is((current as Record<string, unknown>)[name], value)) {
                current = { ...current, [name]: value };
                for (const listener of [...listeners])
                    listener();
            }
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}
