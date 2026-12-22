import {
    initUi, LabelPlacementContext, MessageBoxProvider, simpleReactivityAdapter, type Head, type LabelPlacement,
} from '@loyc/hydra/react';
import { Component, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

import { compileExample, type ModuleLoaders } from './compile.js';

// Each head's module in this folder is built into a bundle of its own (scripts/buildHeads.mts), with
// its own copy of @loyc/hydra. The widget registries (`e`, `c`, `m`) are global within a copy, so
// this is what lets one page show examples in several heads.

/** Shows examples in an element. */
export type MountDemo = (element: HTMLElement, onError: (message: string | undefined) => void) => Demo;

export interface Demo {
    /** Compiles an example's module and shows its component `name`. If it does not compile, the
     *  previous one stays. */
    show(code: string, name: string, look: DemoLook): Promise<void>;
    unmount(): void;
}

/** How an example looks. A change of it keeps the example's state. */
export interface DemoLook {
    isDark: boolean;
    /** Where editors put their labels; undefined means the head's default. */
    labelPlacement?: LabelPlacement;
}

/** Installs a head in this bundle's copy of @loyc/hydra. `wrap` surrounds each example with what
 *  the head's apps have at their root, such as a theme; examples can import `modules`. */
export function setUpHead(head: Head, wrap: (example: ReactNode, isDark: boolean) => ReactNode,
                          modules: ModuleLoaders): MountDemo {
    initUi({ heads: head, reactivity: simpleReactivityAdapter });
    return (element, onError) => {
        const root = createRoot(element);
        let runs = 0, shown: { key: number; Example: ComponentType } | undefined;
        let latest: { code: string; key: number; example: Promise<ComponentType> } | undefined;
        return {
            async show(code, name, { isDark, labelPlacement }) {
                const run = ++runs;
                // The same code with another look keeps its component, and so its state
                if (latest?.code !== code)
                    latest = { code, key: run, example: compileExample(code, name, modules) };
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
                            <LabelPlacementContext.Provider value={labelPlacement}>
                                <MessageBoxProvider><shown.Example/></MessageBoxProvider>
                            </LabelPlacementContext.Provider>
                        </ErrorBoundary>, isDark));
                }
            },
            unmount() {
                runs++;
                // React objects if a root unmounts while another root (the page's) renders
                setTimeout(() => root.unmount());
            },
        };
    };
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
