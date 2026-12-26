import type { ElementEventProps, ElementProps } from '@loyc/hydral/react';
import { useWidgetStyle, type RootProps } from '@loyc/hydral-html';

/** Computes the class, style, `data-state` and event handlers of a widget's root, as the HTML
 *  head's `useWidgetStyle` does, but with the class `h-Mui<type>` instead of `h-<type>` (for each
 *  type in `types`): the HTML head's style sheet styles `h-<type>`, which would fight MUI's own
 *  styles, while themes can still style MUI widgets as `MuiTextBox` and so on. */
export function useMuiStyle(types: string | readonly string[], p: ElementProps, states?: readonly string[],
    ownEvents?: readonly (keyof ElementEventProps)[]): RootProps {
    return useWidgetStyle([types].flat().map(type => 'Mui' + type), p, states, ownEvents);
}

/** Converts a container's `gap` (pixels, or CSS text) to a value for MUI's `sx`, in which a number
 *  would count spacing units; without a gap, one spacing unit. */
export function getSxGap(gap: number | string | undefined): number | string {
    return gap === undefined ? 1 : typeof gap === 'number' ? `${gap}px` : gap;
}
