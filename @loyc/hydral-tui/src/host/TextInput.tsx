import type { ElementKeyEvent, ElementPointerEvent } from '@loyc/hydral/react';
import { mergeRefs } from '@loyc/hydral/impl';
import { useRef, useState, type Ref } from 'react';

import { getGraphemeWidth, splitGraphemes } from '../cells/width.js';
import { Box, Text } from './components.js';
import type { HostEvent } from './dispatch.js';
import { CellHeight, CellWidth, type HostNode, type HostProps, type HostStyle } from './nodes.js';
import { useTuiSession } from './session.js';

// A text field for the terminal, as React Native's TextInput is for phones: it keeps the caret and
// a selection, handles the editing keys, the mouse, pasting and copying, and puts the terminal's
// cursor at the caret while it has the focus. One line then scrolls sideways to keep the caret in
// view, and shows its start again without the focus, as in a browser; several lines wrap at the
// field's width (between characters) and scroll up and down. With
// `secureTextEntry`, it shows a bullet for each character, and does not copy the text.

export interface TextInputProps extends Pick<HostProps, 'id' | 'role' | 'aria-label' | 'aria-labelledby'
    | 'aria-invalid' | 'aria-disabled' | 'onFocus' | 'onBlur' | 'onPointerDown'> {
    value: string;
    onChangeText?(text: string): void;
    multiline?: boolean;
    placeholder?: string;
    /** Whether typing changes the text (read-only text can still be selected and copied). */
    editable?: boolean;
    /** Hides the text, as a password: shows '•' for each character, which Ctrl+Left and Ctrl+Right
     *  treat as one word, and refuses to copy or cut it. */
    secureTextEntry?: boolean;
    /** Takes the field out of the Tab order. */
    disabled?: boolean;
    autoFocus?: boolean;
    /** The field's style, including its text's color. */
    style?: HostStyle;
    placeholderStyle?: HostStyle;
    /** The style of selected text (its background, typically). */
    selectionStyle?: HostStyle;
    /** Runs before the field's own handling of a key, which `preventDefault()` cancels. */
    onKeyDown?(event: ElementKeyEvent & HostEvent): void;
    ref?: Ref<HostNode>;
}

interface Selection {
    /** The caret, as an index of graphemes. */
    caret: number;
    /** The other end of the selection (equal to `caret` when nothing is selected). */
    anchor: number;
    /** The text when the selection was set. */
    text?: string;
}

export function TextInput(p: TextInputProps) {
    const { session } = useTuiSession();
    const node = useRef<HostNode>(null);
    const [selection, setSelection] = useState<Selection>({ caret: 0, anchor: 0 });
    const [size, setSize] = useState({ width: 0, height: 1 });
    const scroll = useRef({ x: 0, y: 0 });
    const [isFocused, setIsFocused] = useState(false);
    const dragging = useRef(false);
    const graphemes = splitGraphemes(p.value);
    // What the field shows, which positions and words come from: a bullet per character of a password
    const shown = p.secureTextEntry ? graphemes.map(() => '•') : graphemes;
    const editable = p.editable !== false && !p.disabled;
    // Where the app set the text (rather than the user typing it), the caret is at its end, as in a
    // browser, so that typing adds to the text
    const isTyped = selection.text === p.value;
    const caret = isTyped ? selection.caret : graphemes.length, anchor = isTyped ? selection.anchor : graphemes.length;
    const select = (to: number, from = to) => setSelection({ caret: to, anchor: from, text: p.value });
    const [start, end] = caret < anchor ? [caret, anchor] : [anchor, caret];
    const rows = getRows(shown, p.multiline ? Math.max(1, size.width) : Infinity);
    const caretAt = findRowAndColumn(rows, shown, caret);
    const s = scroll.current;
    if (isFocused) {
        // Keep the caret in view
        if (size.width > 0 && caretAt.column - s.x >= size.width)
            s.x = caretAt.column - size.width + 1;
        if (caretAt.column < s.x)
            s.x = caretAt.column;
        if (caretAt.row - s.y >= size.height)
            s.y = caretAt.row - size.height + 1;
        if (caretAt.row < s.y)
            s.y = caretAt.row;
    } else {
        // Several lines stay where they were scrolled to, as a <textarea>'s do, if there is text there
        s.x = 0;
        s.y = Math.min(s.y, Math.max(0, rows.length - size.height));
    }
    if (p.multiline)
        s.x = 0;
    return (
        <Box ref={mergeRefs(node, p.ref)} id={p.id} role={p.role} aria-label={p['aria-label']}
             aria-labelledby={p['aria-labelledby']} aria-invalid={p['aria-invalid']}
             aria-disabled={p['aria-disabled'] ?? p.disabled}
             tabIndex={p.disabled ? undefined : 0} autoFocus={p.autoFocus}
             style={{ ...p.style, overflow: 'hidden' }}
             caret={{ x: caretAt.column - s.x, y: caretAt.row - s.y }}
             onLayout={() => {
                 const box = node.current?.getContentBox();
                 if (box && (box.width !== size.width || box.height !== size.height))
                     setSize({ width: box.width, height: Math.max(1, box.height) });
             }}
             onFocus={e => {
                 setIsFocused(true);
                 p.onFocus?.(e);
             }}
             onBlur={e => {
                 setIsFocused(false);
                 p.onBlur?.(e);
             }}
             onKeyDown={onKeyDown} onPaste={text => insert(p.multiline ? text : text.replace(/\r?\n/g, ' '))}
             onPointerDown={e => {
                 p.onPointerDown?.(e);
                 if (!e.defaultPrevented && e.button === 0) {
                     dragging.current = true;
                     e.currentTarget.setPointerCapture(e.pointerId);
                     const index = findIndexAt(e);
                     select(index, e.shiftKey ? anchor : index);
                 }
             }}
             onPointerMove={e => {
                 if (dragging.current) {
                     const index = findIndexAt(e);
                     select(index, anchor);
                 }
             }}
             onPointerUp={e => {
                 dragging.current = false;
                 e.currentTarget.releasePointerCapture(e.pointerId);
             }}>
            {!graphemes.length && p.placeholder
                ? <Text style={{ ...p.placeholderStyle, whiteSpace: 'nowrap' }}>{p.placeholder}</Text>
                // (An empty row is a row tall, as a browser's empty input is, although React gives
                // its Text no text)
                : rows.slice(s.y, s.y + size.height).map((row, i) =>
                    <Text key={s.y + i} style={{ whiteSpace: 'nowrap', minHeight: CellHeight }}>
                        {renderRow(row.start, row.end)}
                    </Text>)}
        </Box>
    );

    /** Renders the part of a row that the field shows, with the selection highlighted. */
    function renderRow(rowStart: number, rowEnd: number) {
        const visible = sliceByCells(shown, rowStart, rowEnd, s.x);
        const a = Math.max(start, visible.start), b = Math.min(end, visible.end);
        if (a >= b)
            return shown.slice(visible.start, visible.end).join('');
        return <>
            {shown.slice(visible.start, a).join('')}
            <Text style={p.selectionStyle}>{shown.slice(a, b).join('')}</Text>
            {shown.slice(b, visible.end).join('')}
        </>;
    }

    function onKeyDown(e: ElementKeyEvent & HostEvent) {
        p.onKeyDown?.(e);
        if (e.defaultPrevented)
            return;
        const word = e.ctrlKey || e.altKey;
        const handled = handleKey(e.key, word, e.shiftKey, e.ctrlKey && !e.altKey && !e.metaKey,
                                  !e.ctrlKey && !e.altKey && !e.metaKey);
        if (handled)
            e.preventDefault();
    }

    /** Handles an editing key; returns whether it was used. */
    function handleKey(key: string, word: boolean, shift: boolean, ctrl: boolean, canType: boolean): boolean {
        const move = (to: number) => select(to, shift ? anchor : to);
        if (ctrl && key.length === 1) {
            switch (key.toLowerCase()) {
                case 'a':
                    select(graphemes.length, 0);
                    return true;
                case 'c':
                    if (start === end)
                        return false;
                    if (!p.secureTextEntry)
                        session.setClipboard(graphemes.slice(start, end).join(''));
                    return true;
                case 'x':
                    if (start === end)
                        return false;
                    if (!p.secureTextEntry) {
                        session.setClipboard(graphemes.slice(start, end).join(''));
                        replace(start, end, '');
                    }
                    return true;
                case 'h':
                    return deleteBack(false);
                default:
                    return false;
            }
        }
        switch (key) {
            case 'ArrowLeft':
                move(start !== end && !shift ? start : word ? findWordStart(shown, caret) : Math.max(0, caret - 1));
                return true;
            case 'ArrowRight':
                move(start !== end && !shift ? end : word ? findWordEnd(shown, caret)
                     : Math.min(graphemes.length, caret + 1));
                return true;
            case 'Home':
                move(ctrl ? 0 : rows[caretAt.row].start);
                return true;
            case 'End':
                move(ctrl ? graphemes.length : rows[caretAt.row].end);
                return true;
            case 'ArrowUp':
            case 'ArrowDown': {
                const row = caretAt.row + (key === 'ArrowUp' ? -1 : 1);
                if (!p.multiline || row < 0 || row >= rows.length)
                    return false;
                move(findIndexInRow(rows[row], shown, caretAt.column));
                return true;
            }
            case 'Backspace':
                return deleteBack(word);
            case 'Delete':
                if (!editable)
                    return false;
                replace(start, start !== end ? end
                    : word ? findWordEnd(shown, caret) : Math.min(graphemes.length, caret + 1), '');
                return true;
            case 'Enter':
                if (!p.multiline)
                    return false;
                return insert('\n');
            default:
                if (canType && getGraphemeWidth(key) > 0 && splitGraphemes(key).length === 1)
                    return insert(key);
                return false;
        }
    }

    function deleteBack(word: boolean): boolean {
        if (!editable)
            return false;
        replace(start === end ? (word ? findWordStart(shown, caret) : Math.max(0, caret - 1)) : start, end, '');
        return true;
    }

    function insert(text: string): boolean {
        if (!editable)
            return false;
        replace(start, end, text);
        return true;
    }

    function replace(from: number, to: number, text: string) {
        const next = graphemes.slice(0, from).join('') + text + graphemes.slice(to).join('');
        const at = from + splitGraphemes(text).length;
        setSelection({ caret: at, anchor: at, text: next });
        p.onChangeText?.(next);
    }

    /** Finds the grapheme index nearest a pointer's position. */
    function findIndexAt(e: ElementPointerEvent) {
        const box = node.current!.getContentBox();
        const column = Math.floor(e.clientX / CellWidth) - box.x + s.x;
        const row = Math.min(rows.length - 1, Math.max(0, Math.floor(e.clientY / CellHeight) - box.y + s.y));
        return findIndexInRow(rows[row], shown, column);
    }
}

/** The graphemes from `start` to `end` that a field shows on one row. */
interface Row {
    start: number;
    end: number;
}

/** Splits text into rows: at newlines, and (if `width` is finite) where a row would be wider. */
function getRows(graphemes: readonly string[], width: number): Row[] {
    const rows: Row[] = [];
    let start = 0, used = 0;
    for (let i = 0; i < graphemes.length; i++) {
        if (graphemes[i] === '\n') {
            rows.push({ start, end: i });
            start = i + 1;
            used = 0;
            continue;
        }
        const w = getGraphemeWidth(graphemes[i]);
        if (used + w > width && i > start) {
            rows.push({ start, end: i });
            start = i;
            used = 0;
        }
        used += w;
    }
    rows.push({ start, end: graphemes.length });
    return rows;
}

function findRowAndColumn(rows: readonly Row[], graphemes: readonly string[], index: number) {
    let row = rows.findIndex(r => index >= r.start && index <= r.end && (index < r.end || r === rows[rows.length - 1]
        || graphemes[r.end] === '\n'));
    if (row < 0)
        row = rows.length - 1;
    let column = 0;
    for (let i = rows[row].start; i < index; i++)
        column += getGraphemeWidth(graphemes[i]);
    return { row, column };
}

/** Finds the grapheme index in a row nearest a column. */
function findIndexInRow(row: Row, graphemes: readonly string[], column: number): number {
    let used = 0;
    for (let i = row.start; i < row.end; i++) {
        const w = getGraphemeWidth(graphemes[i]);
        if (used + w / 2 > column)
            return i;
        used += w;
    }
    return row.end;
}

/** Gets the graphemes of a row that start at or after `scrollX` cells. */
function sliceByCells(graphemes: readonly string[], start: number, end: number, scrollX: number) {
    let used = 0, first = start;
    while (first < end && used < scrollX)
        used += getGraphemeWidth(graphemes[first++]);
    return { start: first, end };
}

const wordCharacter = /[\p{L}\p{N}_]/u;

function findWordStart(graphemes: readonly string[], index: number): number {
    let i = index;
    while (i > 0 && !wordCharacter.test(graphemes[i - 1]))
        i--;
    while (i > 0 && wordCharacter.test(graphemes[i - 1]))
        i--;
    return i;
}

function findWordEnd(graphemes: readonly string[], index: number): number {
    let i = index;
    while (i < graphemes.length && !wordCharacter.test(graphemes[i]))
        i++;
    while (i < graphemes.length && wordCharacter.test(graphemes[i]))
        i++;
    return i;
}
