import { createContext } from 'react';
import createReconciler from 'react-reconciler';
import { DefaultEventPriority, NoEventPriority } from 'react-reconciler/constants.js';

import { freeYoga, markTextDirty, unlinkYoga } from './layout.js';
import { HostNode, type HostProps } from './nodes.js';
import { pickTextStyle } from './text.js';

// The React renderer of the terminal head, in React's mutation mode: React creates, changes and
// removes host nodes (`tui-box` and `tui-text` elements, made by `Box` and `Text`), and after each
// commit the session lays the tree out (before layout effects, so that they can measure) and
// schedules painting. Every element can be anywhere, since an error would blank the whole screen: a
// box can be in a text (see text.ts), and a string in a box, where `Box`'s widgets could not wrap it
// because a component returned it, gets a text node of its own.

interface HostContext {
    isInsideText: boolean;
}

const outside: HostContext = { isInsideText: false }, inside: HostContext = { isInsideText: true };
let currentUpdatePriority: number = NoEventPriority;

export const reconciler = createReconciler<
    string, HostProps, HostNode, HostNode, HostNode, never, never, never, never, HostNode, HostContext, never,
    ReturnType<typeof setTimeout>, -1, null, null, never, never, never, never
>({
    supportsMutation: true,
    supportsPersistence: false,
    supportsHydration: false,
    isPrimaryRenderer: true,
    getRootHostContext: () => outside,
    getChildHostContext: (parent, type) => type === 'tui-text' ? inside : type === 'tui-box' ? outside : parent,
    prepareForCommit: () => null,
    preparePortalMount: () => null,
    clearContainer: container => {
        container.children.length = 0;
    },
    resetAfterCommit(container) {
        container.owner?.afterCommit();
    },
    shouldSetTextContent: () => false,
    createInstance: (type, props) => new HostNode(type === 'tui-text' ? 'text' : 'box', props),
    createTextInstance(text, _root, context) {
        const raw = new HostNode('raw', {}, text);
        if (context.isInsideText)
            return raw;
        const bareText = new HostNode('text', {}, '', true);
        appendChild(bareText, raw);
        return bareText;
    },
    appendInitialChild: appendChild,
    appendChild,
    appendChildToContainer: appendChild,
    insertBefore,
    insertInContainerBefore: insertBefore,
    removeChild,
    removeChildFromContainer: removeChild,
    finalizeInitialChildren: (_node, _type, props) => !!props.autoFocus,
    commitMount(node) {
        node.focus();
    },
    commitUpdate(node, _type, _oldProps, newProps) {
        node.props = newProps;
        markTextDirtyIfText(node);
        for (const child of node.children)
            styleIfBareText(child);
    },
    commitTextUpdate(node, _oldText, newText) {
        const raw = node.isBareText ? node.children[0] : node;
        raw.text = newText;
        markTextDirty(raw);
    },
    resetTextContent() {},
    hideInstance(node) {
        node.hidden = true;
        markTextDirtyIfText(node);
    },
    unhideInstance(node) {
        node.hidden = false;
        markTextDirtyIfText(node);
    },
    hideTextInstance(node) {
        node.hidden = true;
        markTextDirty(node);
    },
    unhideTextInstance(node) {
        node.hidden = false;
        markTextDirty(node);
    },
    getPublicInstance: node => node,
    scheduleTimeout: setTimeout,
    cancelTimeout: clearTimeout,
    noTimeout: -1,
    supportsMicrotasks: true,
    scheduleMicrotask: queueMicrotask,
    beforeActiveInstanceBlur() {},
    afterActiveInstanceBlur() {},
    detachDeletedInstance() {},
    getInstanceFromNode: () => null,
    getInstanceFromScope: () => null,
    prepareScopeUpdate() {},
    setCurrentUpdatePriority(priority) {
        currentUpdatePriority = priority;
    },
    getCurrentUpdatePriority: () => currentUpdatePriority,
    resolveUpdatePriority: () => currentUpdatePriority === NoEventPriority ? DefaultEventPriority : currentUpdatePriority,
    maySuspendCommit: () => false,
    maySuspendCommitOnUpdate: () => false,
    maySuspendCommitInSyncRender: () => false,
    NotPendingTransition: null,
    HostTransitionContext: createContext(null),
    resetFormInstance() {},
    requestPostPaintCallback() {},
    shouldAttemptEagerTransition: () => false,
    trackSchedulerEvent() {},
    resolveEventType: () => null,
    resolveEventTimeStamp: () => -1.1,
    preloadInstance: () => true,
    startSuspendingCommit: () => null,
    suspendInstance() {},
    suspendOnActiveViewTransition() {},
    waitForCommitToBeReady: () => null,
    getSuspendedCommitReason: () => null,
    extraDevToolsConfig: null,
    bindToConsole: (methodName, args) => () => Reflect.apply(Reflect.get(console, methodName), console, args),
    rendererPackageName: '@loyc/hydral-tui',
    rendererVersion: '0.1.0',
});

function appendChild(parent: HostNode, child: HostNode): void {
    detach(child);
    parent.children.push(child);
    child.parent = parent;
    styleIfBareText(child);
    markTextDirtyIfText(parent);
}

function insertBefore(parent: HostNode, child: HostNode, before: HostNode): void {
    detach(child);
    const index = parent.children.indexOf(before);
    parent.children.splice(index < 0 ? parent.children.length : index, 0, child);
    child.parent = parent;
    styleIfBareText(child);
    markTextDirtyIfText(parent);
}

function removeChild(parent: HostNode, child: HostNode): void {
    freeYoga(child);
    detach(child);
    markTextDirtyIfText(parent);
}

/** Takes a node out of its parent's children (React moves a node by inserting it again). */
function detach(child: HostNode): void {
    const parent = child.parent;
    if (parent) {
        unlinkYoga(child);
        const index = parent.children.indexOf(child);
        if (index >= 0)
            parent.children.splice(index, 1);
        child.parent = undefined;
    }
}

/** Gives bare text in a box the text style of the box, as `StyledPart.provideToBox` does. */
function styleIfBareText(node: HostNode): void {
    if (node.isBareText && node.parent) {
        node.props = { style: pickTextStyle(node.parent.style) };
        markTextDirty(node);
    }
}

/** Marks the paragraph that a node is part of, if any, stale: a text's, or that of a box in text. */
function markTextDirtyIfText(node: HostNode): void {
    const text = node.type === 'box' ? node.parent : node;
    if (text?.type === 'text' || text?.type === 'raw')
        markTextDirty(text);
}
