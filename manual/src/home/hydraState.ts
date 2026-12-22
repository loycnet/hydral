import type { SharedState } from '../../heads/demoHost';

/** What the homepage's forms edit, in five heads at once, and its scene shows. (A type rather than
 *  an interface, so that it can be a `SharedState`'s record.) */
export type HydraState = {
    name: string;
    heads: number;
    mood: Mood;
    fire: boolean;
};

export type Mood = 'Sleepy' | 'Alert' | 'Hungry';

export const maxHeads = 9;

/** The state of the homepage's hydra, which lasts until the reader leaves the site. */
export const hydraState = makeSharedState<HydraState>({ name: 'Hydra', heads: 5, mood: 'Alert', fire: false });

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
