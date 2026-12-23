import { createElement, type ReactNode } from 'react';

import type { HostProps } from './nodes.js';

// The host components of the terminal head, as <View> and <Text> are React Native's: widgets are
// made of them. A Text inside a Text is a span of its paragraph, a Box inside a Text flows in the
// paragraph as a word does, and a string in a Box is a paragraph with the text style of the Box.

/** A flexbox container (a column unless its style says otherwise), styled by `style`. */
export function Box(p: HostProps): ReactNode {
    return createElement('tui-box', p);
}

/** A paragraph of text, or a span of one inside another Text. */
export function Text(p: HostProps): ReactNode {
    return createElement('tui-text', p);
}
