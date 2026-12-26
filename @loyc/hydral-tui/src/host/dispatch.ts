import type { HostNode } from './nodes.js';

// Delivers widget events (`ElementEventProps` of the core) along a path of host nodes, as the DOM does:
// capture-phase handlers (`onXCapture`) from the outermost node inward, then, for events that
// bubble, handlers (`onX`) from the target outward. `stopPropagation()` skips the rest.

/** The fields that every event has, plus the node whose handler is running. */
export interface HostEvent {
    stopPropagation(): void;
    preventDefault(): void;
    readonly defaultPrevented: boolean;
    currentTarget: HostNode;
    /** The node the event happened to. */
    readonly target: HostNode;
}

/** Makes an event with the given fields for a target. */
export function makeEvent<F extends object>(target: HostNode, fields: F): F & HostEvent & { isStopped(): boolean } {
    let stopped = false, prevented = false;
    return {
        ...fields,
        target,
        currentTarget: target,
        stopPropagation() {
            stopped = true;
        },
        preventDefault() {
            prevented = true;
        },
        get defaultPrevented() {
            return prevented;
        },
        isStopped: () => stopped,
    };
}

/** Gets the path from a node to the root: the node, its parent, and so on. */
export function getPath(node: HostNode | undefined): HostNode[] {
    const path: HostNode[] = [];
    for (; node; node = node.parent)
        path.push(node);
    return path;
}

/** Calls the handlers of the event named `name` (as in 'PointerDown', for `onPointerDown`) along
 *  `path` (target first): capture handlers, then bubbling handlers if `bubbles`, else only the
 *  target's. */
export function dispatchEvent(path: readonly HostNode[], name: string,
                              event: HostEvent & { isStopped(): boolean }, bubbles = true): void {
    for (let i = path.length - 1; i >= 0 && !event.isStopped(); i--)
        callHandler(path[i], `on${name}Capture`, event);
    const end = bubbles ? path.length : Math.min(1, path.length);
    for (let i = 0; i < end && !event.isStopped(); i++)
        callHandler(path[i], `on${name}`, event);
}

/** Gets whether a node on the path has a handler for an event (either phase). */
export function hasHandler(path: readonly HostNode[], name: string): boolean {
    return path.some(node => typeof getProp(node, `on${name}`) === 'function'
                             || typeof getProp(node, `on${name}Capture`) === 'function');
}

function callHandler(node: HostNode, handlerName: string, event: HostEvent): void {
    const handler = getProp(node, handlerName);
    if (typeof handler === 'function') {
        event.currentTarget = node;
        handler(event);
    }
}

function getProp(node: HostNode, name: string): unknown {
    return (node.props as Record<string, unknown>)[name];
}
