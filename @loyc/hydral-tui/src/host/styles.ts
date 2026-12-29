import { markTextDirty } from './layout.js';
import type { HostNode } from './nodes.js';
import { pickTextStyle } from './text.js';

/** Updates what depends on a node's style, after it changed: its text, and the bare text in it. */
export function refreshStyle(node: HostNode): void {
    markContentDirty(node);
    for (const child of node.children)
        styleIfBareText(child);
}

/** Gives bare text in a box the text style of the box, as `StyledPart.provideToBox` does. */
export function styleIfBareText(node: HostNode): void {
    if (node.isBareText && node.parent) {
        node.props = { style: pickTextStyle(node.parent.style) };
        markTextDirty(node);
    }
}

/** Marks what a node is part of stale: the paragraph of a text or of a box in text, or a drawing. */
export function markContentDirty(node: HostNode): void {
    node.getDrawing()?.invalidate();
    const text = node.type === 'box' ? node.parent : node;
    if (text?.type === 'text' || text?.type === 'raw')
        markTextDirty(text);
}
