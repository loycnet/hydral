import { notifyStyleWatchers } from './defaultStyles.js';
import type { StyleProps, StyleValue } from './types.js';

/** Turns the value of a CSS property, as written (perhaps with `var()`), into other properties, or
 *  returns undefined to leave it as it is. */
export type StyleRewrite = (value: StyleValue) => StyleProps | undefined;

const rewrites = new Map<string, StyleRewrite>();

/** Teaches the React Native and terminal heads CSS that `StyleEngine` lacks, such as that which a
 *  third-party component uses, by rewriting it as CSS that the engine has. A rewrite sees every
 *  value of its property, in style sheets and in `style` props, and its results are not
 *  rewritten again. If a property is added again, the previous rewrite gets the values for which
 *  the new one returns undefined. Heads that render with a browser's CSS ignore rewrites.
 *  @example
 *      addStyleRewrites({
 *          background: value => ({ backgroundColor: value }),
 *          display: value => value === 'inline-block' ? { display: 'block', alignSelf: 'flex-start' } : undefined,
 *      }); */
export function addStyleRewrites(added: { readonly [property: string]: StyleRewrite }): void {
    for (const [property, rewrite] of Object.entries(added)) {
        const previous = rewrites.get(property);
        rewrites.set(property, value => rewrite(value) ?? previous?.(value));
    }
    notifyStyleWatchers();
}

/** Gets the declarations that replace `pairs`, or `pairs` itself if no rewrites are registered. */
export function rewriteDeclarations(pairs: ReadonlyArray<readonly [string, StyleValue]>)
    : ReadonlyArray<readonly [string, StyleValue]> {
    if (!rewrites.size)
        return pairs;
    const result: Array<readonly [string, StyleValue]> = [];
    for (const pair of pairs) {
        const style = rewrites.get(pair[0])?.(pair[1]);
        if (style) {
            for (const [property, value] of Object.entries(style)) {
                if (value !== undefined)
                    result.push([property, value]);
            }
        } else {
            result.push(pair);
        }
    }
    return result;
}
