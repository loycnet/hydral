import { createContext } from 'react';
import createReconciler from 'react-reconciler';
import { DefaultEventPriority, NoEventPriority } from 'react-reconciler/constants.js';

import { freeYoga, markTextDirty, unlinkYoga } from './layout.js';
import { HostNode, type HostProps } from './nodes.js';

// The React renderer of the terminal head, in React's mutation mode: React creates, changes and
// removes host nodes (`tui-box` and `tui-text` elements, made by `Box` and `Text`), and after each
// commit the session lays the tree out (before layout effects, so that they can measure) and
// schedules painting.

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
    createInstance(type, props, _root, context) {
        if (type === 'tui-box' && context.isInsideText)
            throw new Error('@loyc/hydra-tui: a <Box> cannot be inside a <Text>');
        return new HostNode(type === 'tui-text' ? 'text' : 'box', props);
    },
    createTextInstance(text, _root, context) {
        if (!context.isInsideText)
            throw new Error(`@loyc/hydra-tui: the text "${text}" must be inside a <Text>`);
        return new HostNode('raw', {}, text);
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
        if (node.type === 'text')
            markTextDirty(node);
    },
    commitTextUpdate(node, _oldText, newText) {
        node.text = newText;
        markTextDirty(node);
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
    rendererPackageName: '@loyc/hydra-tui',
    rendererVersion: '0.1.0',
});

function appendChild(parent: HostNode, child: HostNode): void {
    detach(child);
    parent.children.push(child);
    child.parent = parent;
    markTextDirtyIfText(parent);
}

function insertBefore(parent: HostNode, child: HostNode, before: HostNode): void {
    detach(child);
    const index = parent.children.indexOf(before);
    parent.children.splice(index < 0 ? parent.children.length : index, 0, child);
    child.parent = parent;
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

function markTextDirtyIfText(node: HostNode): void {
    if (node.type === 'text' || node.type === 'raw')
        markTextDirty(node);
}
