/// <reference lib="dom" />
import type { ReactNode } from 'react';

/** Lets the scenarios of `describeSharedBehavior` use and read a head's widgets on any platform. */
export interface Driver {
    kind: 'html' | 'native' | 'tui';
    /** True if the head puts the value of a Slider in a place of its own. */
    readonly arrangesSlider?: boolean;
    /** For steps that need events or roles of the DOM; undefined in the terminal head. */
    readonly dom?: typeof import('@testing-library/react');
    /** The screen, for steps that need cells or the mouse; undefined except in the terminal head. */
    readonly terminal?: {
        screen(): string;
        lines(): string[];
        type(text: string): Promise<void>;
        paste(text: string): Promise<void>;
        click(x: number, y: number, button?: number): Promise<void>;
        press(...keys: string[]): Promise<void>;
        settle(): Promise<void>;
        mouse(action: 'down' | 'move' | 'up', x: number, y: number, button?: number): Promise<void>;
    };
    /** Shows an element in place of the last one. */
    render(element: ReactNode): Promise<void>;
    /** Gets all the text shown, except (in a DOM) the text in inputs. */
    text(): string;
    /** Gets the text in the input with a label. */
    input(label: string): string;
    /** Focuses the input with a label and replaces its text. */
    change(label: string, text: string): Promise<void>;
    /** Presses keys, named as in `KeyboardEvent.key`, on whatever has the focus. */
    press(...keys: string[]): Promise<void>;
    /** Clicks whatever shows a text. */
    click(text: string): Promise<void>;
    cleanup(): void;
}
