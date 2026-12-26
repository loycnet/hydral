// Attributes and event handlers that the HTML head's editors give their elements
import type { FieldLogic, TextEditLogic, UntypedEditorProps } from '@loyc/hydral/impl';
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react';

/** Gets the attributes that every editor's control needs: its id, and its accessible name when
 *  the label is not shown. */
export function getControlAttributes(p: UntypedEditorProps, field: FieldLogic)
    : { id: string; 'aria-invalid'?: boolean; 'aria-label'?: string } {
    return {
        id: field.controlId,
        'aria-invalid': field.states.includes('invalid') || undefined,
        'aria-label': field.labelPlacement === 'none' ? field.labelText : undefined,
    };
}

/** Attributes that name a group of options after the field's label. */
export function getGroupAttributes(p: UntypedEditorProps, field: FieldLogic) {
    const attributes = getControlAttributes(p, field);
    const isLabelShown = p.label !== undefined && !attributes['aria-label'];
    return { ...attributes, 'aria-labelledby': isLabelShown ? attributes.id + '-label' : undefined };
}

/** Event handlers of a text control, which call any handlers the app gave in `htmlInput`. */
export function getTextEvents<E extends HTMLInputElement | HTMLTextAreaElement>(
    editing: Pick<TextEditLogic, 'onTextChange' | 'onFocus' | 'onBlur' | 'onKey'>,
    app: {
        onChange?(e: ChangeEvent<E>): void; onFocus?(e: FocusEvent<E>): void; onBlur?(e: FocusEvent<E>): void;
        onKeyDown?(e: KeyboardEvent<E>): void;
    } | undefined) {
    return {
        onChange: (e: ChangeEvent<E>) => {
            app?.onChange?.(e);
            editing.onTextChange(e.target.value);
        },
        onFocus: (e: FocusEvent<E>) => {
            app?.onFocus?.(e);
            editing.onFocus();
        },
        onBlur: (e: FocusEvent<E>) => {
            app?.onBlur?.(e);
            editing.onBlur();
        },
        onKeyDown: (e: KeyboardEvent<E>) => {
            app?.onKeyDown?.(e);
            if (!e.defaultPrevented && editing.onKey(e.key))
                e.preventDefault();
        },
    };
}
