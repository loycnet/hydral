import { createElement, type ReactNode } from 'react';

import type { HostProps } from './nodes.js';
import type { SvgElement } from './svgMarkup.js';

// The host components of the terminal head, as <View> and <Text> are React Native's: widgets are
// made of them. A Text inside a Text is a span of its paragraph, a Box inside a Text flows in the
// paragraph as a word does, and a string in a Box is a paragraph with the text style of the Box.

/** A flexbox container (a column unless its style says otherwise), styled by `style`. */
export function Box(p: HostProps): ReactNode {
    return createElement('tui-box', p);
}

/** A box that shows the shapes in it as a drawing (an `m.Svg`); its prop `svg` has the attributes of
 *  the `<svg>`. */
export function Surface(p: HostProps & { svg: SvgElement }): ReactNode {
    return createElement('tui-svg', p);
}

/** An SVG element in a Surface. Layout ignores it, and events go to it and bubble through it as they do
 *  through boxes. */
export function Shape(p: HostProps & { svg: SvgElement }): ReactNode {
    return createElement('tui-shape', p);
}

/** A paragraph of text, or a span of one inside another Text. */
export function Text(p: HostProps): ReactNode {
    return createElement('tui-text', p);
}
