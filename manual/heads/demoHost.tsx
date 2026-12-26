import { box, runInAction, type Holder } from '@loyc/hydral';
import {
    initUi, LabelPlacementContext, MessageBoxProvider, ReadOnlyContext, simpleReactivityAdapter, TooltipModeContext,
    type Head, type LabelPlacement, type TooltipMode,
} from '@loyc/hydral/react';
import { Component, useEffect, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

import { compileExample, type ModuleLoaders } from './compile.js';

// Each head's module in this folder is built into a bundle of its own (scripts/buildHeads.mts), with
// its own copy of @loyc/hydral. The widget registries (`e`, `c`, `m`) are global within a copy, so
// this is what lets one page show examples in several heads.

/** Shows examples in an element. With `shared`, they can import `holders` from './shared'. */
export type MountDemo = (element: HTMLElement, onError: (message: string | undefined) => void,
                         shared?: SharedState) => Demo;

/** State that examples in several heads share, by property. It holds plain data only (strings,
 *  numbers...), since each head has its own copy of the classes in @loyc/hydral. */
export interface SharedState {
    get(): Readonly<Record<string, unknown>>;
    set(name: string, value: unknown): void;
    /** Calls `listener` after each change; returns a function that stops it. */
    subscribe(listener: () => void): () => void;
}

export interface Demo {
    /** Compiles an example's module and shows its component `name`. If it does not compile, the
     *  previous one stays. Calls `onShown` after React commits a successful render. */
    show(code: string, name: string, look: DemoLook, onShown?: () => void): Promise<void>;
    unmount(): void;
}

/** What the manual's EditorLookPicker chooses for the editors in examples. */
export interface EditorLook {
    /** Where editors put their labels; undefined means the head's default. */
    labelPlacement?: LabelPlacement;
    /** How widgets show their tooltips (by default, as InfoTips). */
    tooltipMode?: TooltipMode;
    /** Whether editors are read-only (by default, they are not). */
    readOnly?: boolean;
}

/** How an example looks. A change of it keeps the example's state. */
export interface DemoLook extends EditorLook {
    isDark: boolean;
    /** The size in pixels of an example that fills the area it is given, such as an app's page, without
     *  the frame or padding that a head may put around examples. */
    size?: { width: number; height: number };
}

/** Installs a head in this bundle's copy of @loyc/hydral. `wrap` surrounds each example with what
 *  the head's apps have at their root, such as a theme; examples can import `modules`. */
export function setUpHead(head: Head, wrap: (example: ReactNode, look: DemoLook) => ReactNode,
                          modules: ModuleLoaders): MountDemo {
    initUi({ heads: head, reactivity: simpleReactivityAdapter });
    return (element, onError, shared) => {
        // Each bundle's copy of React counts IDs from the start, so without a prefix a label could
        // point to a control in another head. (crypto.randomUUID is missing in pages without HTTPS.)
        const root = createRoot(element, { identifierPrefix: `demo-${Math.random().toString(36).slice(2)}-` });
        const sharing = shared && makeSharedHolders(shared);
        const allModules = sharing ? { ...modules, './shared': async () => sharing } : modules;
        let runs = 0, shown: { key: number; Example: ComponentType } | undefined;
        let latest: { code: string; key: number; example: Promise<ComponentType> } | undefined;
        return {
            async show(code, name, look, onShown) {
                const run = ++runs;
                // The same code with another look keeps its component, and so its state
                if (latest?.code !== code)
                    latest = { code, key: run, example: compileExample(code, name, allModules) };
                const { key, example } = latest;
                try {
                    const Example = await example;
                    if (run === runs) {
                        if (key !== shown?.key)
                            onError(undefined);
                        shown = { key, Example };
                    }
                } catch (error) {
                    if (run === runs)
                        onError(getMessage(error));
                }
                // After an error too, since the look may have changed
                if (run === runs && shown) {
                    root.render(wrap(
                        <ErrorBoundary key={shown.key} onError={onError}>
                            <ReportShown onShown={onShown}>
                                <LabelPlacementContext.Provider value={look.labelPlacement}>
                                    <TooltipModeContext.Provider value={look.tooltipMode ?? 'infotip'}>
                                        <ReadOnlyContext.Provider value={!!look.readOnly}>
                                            <MessageBoxProvider><shown.Example/></MessageBoxProvider>
                                        </ReadOnlyContext.Provider>
                                    </TooltipModeContext.Provider>
                                </LabelPlacementContext.Provider>
                            </ReportShown>
                        </ErrorBoundary>, look));
                }
            },
            unmount() {
                runs++;
                sharing?.stop();
                // React objects if a root unmounts while another root (the page's) renders
                setTimeout(() => root.unmount());
            },
        };
    };
}

/** Reports a committed example; a rejected or failed render never mounts this component. */
function ReportShown({ onShown, children }: { onShown?: () => void; children: ReactNode }) {
    useEffect(() => { onShown?.(); }, [onShown]);
    return children;
}

/** Makes a holder for each property of the shared state. This copy of @loyc/hydral tracks the
 *  values through boxes of its own, which follow the state. */
function makeSharedHolders(shared: SharedState) {
    const boxes = Object.entries(shared.get()).map(([name, value]) => [name, box(value)] as const);
    const holders: Record<string, Holder<unknown>> = Object.fromEntries(boxes.map(([name, box]) =>
        [name, { $name: name, get: () => box.get(), set: value => shared.set(name, value) }]));
    const stop = shared.subscribe(() => runInAction(() => {
        const values = shared.get();
        for (const [name, box] of boxes)
            box.set(values[name]);
    }));
    return { holders, stop };
}

/** Reports an error in an example, and renders nothing in its place. */
class ErrorBoundary extends Component<{ children: ReactNode; onError(message: string): void }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch(error: unknown) {
        this.props.onError(getMessage(error));
    }

    render() {
        return this.state.failed ? null : this.props.children;
    }
}

function getMessage(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    // What the registries' stubs throw, whose advice about initUi() does not help here
    const missing = /^(\w\.\w+) is missing: call initUi/.exec(message)?.[1];
    return missing ? `This head does not have ${missing} yet.` : message;
}
