import { cloneElement, createElement, Fragment, isValidElement, type ReactNode } from 'react';

// Helpers for text in ReactNode props, for heads that cannot render text as freely as HTML can.
// React Native, for example, throws an error if a string is not inside a <Text>, and needs plain
// strings for accessibility labels.

/** Gets the text in a ReactNode: strings and numbers, and the text in the `children` of
 *  elements, fragments and iterables, joined. It reads props without rendering components, so
 *  text that a component produces internally is unavailable and the result may be empty. */
export function getNodeText(node: ReactNode): string {
    if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint')
        return String(node);
    if (isIterable(node))
        return Array.from(node, getNodeText).join('');
    if (isValidElement<{ children?: ReactNode }>(node))
        return getNodeText(node.props.children);
    return '';
}

/** Puts the bare strings and numbers among `children` (including those in fragments and iterables)
 *  in elements made by `wrap`, such as React Native's `<Text>`, joining adjacent ones within each
 *  fragment or iterable. Preserves their boundaries so React can match keyed children between
 *  renders.
 *  Returns `children` unchanged if they contain no bare text. A head calls it on its containers;
 *  it cannot reach text that a child component renders. */
export function wrapBareText(children: ReactNode, wrap: (text: string) => ReactNode): ReactNode {
    const nodes: ReactNode[] = [];
    let text = '', hasChanges = false;
    if (isIterable(children)) {
        for (const child of children)
            visit(child);
    } else {
        visit(children);
    }
    flushText();
    // Passing the nodes as separate arguments, not as an array, tells React that they need no keys
    return hasChanges ? createElement(Fragment, null, ...nodes) : children;

    function visit(node: ReactNode) {
        if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
            text += String(node);
            hasChanges = true;
        } else if (node != null && typeof node !== 'boolean') {
            flushText();
            if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
                const wrapped = wrapBareText(node.props.children, wrap);
                hasChanges ||= wrapped !== node.props.children;
                nodes.push(wrapped === node.props.children ? node : cloneElement(node, undefined, wrapped));
            } else if (isIterable(node)) {
                const wrapped = wrapBareText(node, wrap);
                hasChanges ||= wrapped !== node;
                nodes.push(wrapped);
            } else {
                nodes.push(node);
            }
        }
    }
    function flushText() {
        if (text) {
            nodes.push(wrap(text));
            text = '';
        }
    }
}

function isIterable(node: ReactNode): node is Iterable<ReactNode> {
    return node !== null && typeof node === 'object' && Symbol.iterator in node;
}
