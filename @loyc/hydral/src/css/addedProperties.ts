import { notifyStyleWatchers } from './defaultStyles.js';

/** What `StyleEngine` needs to know of a property given to `addStyleProperties`. */
export interface AddedPropertyInfo {
    /** Whether nodes take the value of their parent if they have none, as with `color`. */
    readonly inherited?: boolean;
}

/** The properties given to `addStyleProperties`. */
export const addedProperties = new Map<string, AddedPropertyInfo>();

/** Declares CSS properties that `StyleEngine` lacks, so that it computes them (as text, with `var()`
 *  resolved) without a warning, for widgets that read them from their computed style. To give them
 *  to React Native, call `addNativeProperties` of `@loyc/hydral-native` instead. Adding a property
 *  again keeps what the new info leaves out. For TypeScript, also add them to `ExtraStyleProps`.
 *  @example
 *      addStyleProperties({ elevation: {}, userSelect: { inherited: true } }); */
export function addStyleProperties(added: { readonly [property: string]: AddedPropertyInfo }): void {
    for (const [property, info] of Object.entries(added))
        addedProperties.set(property, { ...addedProperties.get(property), ...info });
    notifyStyleWatchers();
}
