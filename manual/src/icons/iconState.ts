import { makeSharedState } from '../sharedState';
import type { IconEntry } from './findIcons';

/** The state of the icon page, which every head shows: plain data, as `SharedState` needs. */
export type IconState = {
    search: string;
    /** Whether searches also find the icons of @loyc/hydral-icons-more. */
    includeMore: boolean;
    /** The module name of the icon whose details show. */
    selected: string;
    /** The icons of each package, the most popular first; undefined until they load. */
    popularIcons: readonly IconEntry[] | undefined;
    moreIcons: readonly IconEntry[] | undefined;
};

export const iconState = makeSharedState<IconState>({
    search: '', includeMore: true, selected: 'Home', popularIcons: undefined, moreIcons: undefined,
});
