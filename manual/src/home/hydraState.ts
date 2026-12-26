import { makeSharedState } from '../sharedState';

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
export const hydraState = makeSharedState<HydraState>({ name: 'Hydra', heads: 3, mood: 'Alert', fire: false });
