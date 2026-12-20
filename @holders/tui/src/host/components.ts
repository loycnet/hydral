import { createElement, type ReactNode } from 'react';

import type { HostProps } from './nodes.js';

// The host components of the terminal head, as <View> and <Text> are React Native's: widgets are
// made of them. Strings must be inside a Text; a Text inside a Text is a span of its paragraph.

/** A flexbox container (a column unless its style says otherwise), styled by `style`. */
export function Box(p: HostProps): ReactNode {
    return createElement('tui-box', p);
}

/** A paragraph of text, or a span of one inside another Text. */
export function Text(p: HostProps): ReactNode {
    return createElement('tui-text', p);
}
