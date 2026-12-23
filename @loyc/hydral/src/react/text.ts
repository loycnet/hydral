import { cloneElement, createElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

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
 *  iterable or keyed fragment, whose boundaries it keeps so that React can match keyed children
 *  between renders; text-only unkeyed fragments join the text around them. Fragments containing
 *  components keep their boundaries, since their keys belong to that fragment's scope.
 *  With `isInline`, a run also takes in adjacent elements for which it returns true, and arrays
 *  and fragments containing only text and inline elements, keeping their key scopes. `wrap`
 *  gets strings and elements that flow as one paragraph; a lone inline element stays unwrapped.
 *  Returns `children` unchanged if nothing needs a wrapper. A head calls it on its containers;
 *  it cannot reach text that a child component renders. */
export function wrapBareText(children: ReactNode, wrap: (run: ReactNode) => ReactNode,
                             isInline?: (element: ReactElement) => boolean): ReactNode {
    const nodes: ReactNode[] = [];
    // The current run: its elements and text so far, the text since its last element, and the
    // index in `nodes` that it will fill
    let run: ReactNode[] = [], text = '', runIndex = -1, hasChanges = false;
    forEachNode(children, visitChild);
    flushRun();
    // Passing the nodes as separate arguments, not as an array, tells React that they need no keys
    return hasChanges ? createElement(Fragment, null, ...nodes) : children;

    // Each child keeps its place in `nodes`, which holds null for a child that joined an earlier
    // child's run or renders nothing, so that the children after it keep their positions, by
    // which React matches unkeyed children between renders
    function visitChild(node: ReactNode) {
        const count = nodes.length;
        visit(node);
        if (nodes.length === count)
            nodes.push(null);
    }
    function visit(node: ReactNode) {
        // Without a key, `key` is null in React and undefined in Preact
        if (!isInline && isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment &&
            node.key == null && hasOnlyText(node.props.children)) {
            forEachNode(node.props.children, visit);
        } else if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
            addToRun(String(node));
        } else if (isInline && (isValidElement(node) || Array.isArray(node)) && hasOnlyText(node, isInline)) {
            addToRun(node);
        } else if (node != null && typeof node !== 'boolean') {
            flushRun();
            if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
                const wrapped = wrapBareText(node.props.children, wrap, isInline);
                hasChanges ||= wrapped !== node.props.children;
                nodes.push(wrapped === node.props.children ? node : cloneElement(node, undefined, wrapped));
            } else if (isIterable(node)) {
                const wrapped = wrapBareText(node, wrap, isInline);
                hasChanges ||= wrapped !== node;
                nodes.push(wrapped);
            } else {
                nodes.push(node);
            }
        }
    }
    function addToRun(item: ReactNode) {
        if (runIndex < 0) {
            runIndex = nodes.length;
            nodes.push(null);
        }
        if (typeof item === 'string') {
            text += item;
        } else {
            flushText();
            run.push(item);
        }
    }
    function flushText() {
        if (text) {
            run.push(text);
            text = '';
        }
    }
    function flushRun() {
        flushText();
        if (run.length === 1 && isValidElement(run[0]) && run[0].type !== Fragment) {
            nodes[runIndex] = run[0];
        } else if (run.length) {
            // Passing the nodes as separate arguments tells React that they need no keys
            nodes[runIndex] = wrap(run.length === 1 ? run[0] : createElement(Fragment, null, ...run));
            hasChanges = true;
        }
        run = [];
        runIndex = -1;
    }
}

/** Calls `visit` on each node of `nodes` if it is iterable, else on `nodes`. */
function forEachNode(nodes: ReactNode, visit: (node: ReactNode) => void) {
    if (isIterable(nodes)) {
        for (const node of nodes)
            visit(node);
    } else {
        visit(nodes);
    }
}

function isIterable(node: ReactNode): node is Iterable<ReactNode> {
    return node !== null && typeof node === 'object' && Symbol.iterator in node;
}

function hasOnlyText(node: ReactNode, isInline?: (element: ReactElement) => boolean): boolean {
    if (Array.isArray(node))
        return node.every(child => hasOnlyText(child, isInline));
    if (isValidElement<{ children?: ReactNode }>(node))
        return node.type === Fragment
            ? (node.key == null || isInline !== undefined) && hasOnlyText(node.props.children, isInline)
            : isInline?.(node) ?? false;
    return node === null || typeof node !== 'object';
}
