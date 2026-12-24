import { box } from '@loyc/hydral/react';

import type { TerminalInput } from '../ansi/input.js';
import { getKeyName, TuiSession } from '../host/session.js';

/** A key, mouse report or paste that the terminal sent, or a sequence that the head ignores. */
export interface InputEntry {
    readonly id: number;
    readonly bytes: string;
    /** What apps get, unless the head ignores the bytes. */
    readonly input?: TerminalInput;
}

/** How many entries `InspectedSession.log` keeps. */
export const logLength = 50;

/** A session that keeps a log of its input, and the terminal's answers to the startup questions. */
export class InspectedSession extends TuiSession {
    /** The latest input, newest first. Mouse moves in a row share one entry. */
    readonly log = box<readonly InputEntry[]>([]);
    /** Whether the terminal has reported the mouse moving with no button held. */
    readonly hasHover = box(false);
    /** The terminal's answers, by type: a type is missing if the terminal did not answer. */
    readonly answers: { [K in TerminalInput['type']]?: Extract<TerminalInput, { type: K }> } = {};
    /** The input whose bytes `onParsed` is about to get. */
    private latestInput: TerminalInput | undefined;
    private lastId = 0;

    override dispatchInput(input: TerminalInput): void {
        super.dispatchInput(input);
        this.latestInput = input;
    }

    protected override onParsed(bytes: string): void {
        const input = this.latestInput;
        this.latestInput = undefined;
        if (input && input.type !== 'key' && input.type !== 'mouse' && input.type !== 'paste')
            Object.assign(this.answers, { [input.type]: input });
        else if (input || !/^\x1b[\]P]/.test(bytes)) { // OSC and DCS strings are answers too
            const log = this.log.get(), isSameMove = isMouseMove(input) && isMouseMove(log[0]?.input);
            this.log.set([{ id: isSameMove ? log[0].id : ++this.lastId, bytes, input },
                          ...log.slice(isSameMove ? 1 : 0, logLength - 1)]);
            if (isMouseMove(input) && input.button < 0)
                this.hasHover.set(true);
        }
    }
}

/** Names an input, a key as in `KeyBindings`: 'Ctrl+S', 'Mouse down'. */
export function getInputName(input: TerminalInput): string {
    return input.type === 'key' ? getKeyName(input) + (input.event === 'press' ? '' : ` (${input.event})`)
        : input.type === 'mouse' ? `Mouse ${input.action}` : input.type === 'paste' ? 'Paste' : input.type;
}

/** Tells the fields of an input that its name leaves out. */
export function describeInput(input: TerminalInput): string {
    if (input.type === 'key')
        return `key: ${JSON.stringify(input.key)}, code: ${JSON.stringify(input.code)}`;
    if (input.type === 'paste')
        return JSON.stringify(input.text);
    if (input.type !== 'mouse')
        return '';
    const modifiers = (['ctrlKey', 'altKey', 'shiftKey'] as const).filter(name => input[name]).join(', ');
    return `column ${input.x}, row ${input.y}`
        + (input.action === 'wheel' ? `, delta ${input.deltaX}, ${input.deltaY}`
            : input.button < 0 ? '' : `, button ${input.button}`)
        + (modifiers && `, ${modifiers}`);
}

/** Shows control characters as escapes: '\e[A'. */
export function escapeBytes(bytes: string): string {
    return bytes.replace(/\x1b/g, '\\e')
        .replace(/[\x00-\x1f\x7f-\x9f]/g, ch => '\\x' + ch.charCodeAt(0).toString(16).padStart(2, '0'));
}

function isMouseMove(input: TerminalInput | undefined): input is Extract<TerminalInput, { type: 'mouse' }> {
    return input?.type === 'mouse' && input.action === 'move';
}
