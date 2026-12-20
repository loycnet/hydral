import {
    m, mergeProps, pickAccessibilityProps, pickWidgetEvents, reactive, type FullModalProps, type WidgetMouseEvent,
} from '@holders/core/react';
import { useId, useLayoutEffect, useRef } from 'react';

import { Box, Text } from '../host/components.js';
import type { HostEvent } from '../host/dispatch.js';
import type { HostNode } from '../host/nodes.js';
import { collectFocusable } from '../host/session.js';
import { useOverlay } from './overlays.js';
import { useWidgetStyle } from './styling.js';

/** A modal dialog: the root is a layer (`layer="modal"`) that fills the screen, darkens the page
 *  below it and keeps the Tab key's focus inside it. It centers the part `dialog`, a box whose
 *  `title` (part `title`) sits in its top border (`┌─ Title ───┐`), above the part `content` and
 *  the part `buttons`, which holds an `m.Button` for each of the `buttons`. Escape closes it, and
 *  so does a click outside the dialog if `closeOnBackdropClick`. When it opens, it focuses the
 *  first node in its Tab order, unless something inside took the focus (`autoFocus`), as
 *  `showModal()` does. Without focusable content, the layer itself takes the focus. Its content
 *  is mounted only while it is open. */
export const Modal = reactive(function Modal(p: FullModalProps) {
    return p.open.get() ? <OpenModal {...p}/> : null;
});

function OpenModal(p: FullModalProps) {
    const ref = useRef<HostNode>(null);
    const titleId = useId();
    const isPressOnBackdrop = useRef(false);
    const withoutTitle = { ...p, title: undefined };
    const root = useWidgetStyle('Modal', withoutTitle);
    const dialog = root.part('dialog'), title = dialog.part('title'), content = dialog.part('content');
    const buttons = dialog.part('buttons');
    const close = () => p.open.set(false);
    const hasTitle = p.title != null;
    useOverlay(ref, { close });
    useLayoutEffect(() => {
        const node = ref.current;
        if (node && !node.contains(node.getOwner()?.focused))
            (collectFocusable(node)[0] ?? node).focus();
    }, []);
    return (
        <Box {...pickAccessibilityProps(withoutTitle)} ref={ref} id={p.id} layer="modal" style={root.style}
             {...mergeProps(mergeProps(p.tuiBox, { ...pickWidgetEvents(p) }), {
                 // Clicks outside the dialog hit the layer itself. A click counts if the mouse was
                 // pressed there too, unlike one that ends a drag from inside the dialog.
                 onPointerDownCapture: (e: WidgetMouseEvent & HostEvent) => {
                     isPressOnBackdrop.current = e.target === e.currentTarget;
                 },
             }, {
                 onClick: (e: WidgetMouseEvent & HostEvent) => {
                     if (p.closeOnBackdropClick && isPressOnBackdrop.current && e.target === e.currentTarget)
                         close();
                 },
             })} tabIndex={p.tuiBox?.tabIndex ?? -1}>
            <Box role="dialog" aria-modal aria-labelledby={hasTitle ? titleId : undefined} style={dialog.style}>
                {hasTitle && <Text id={titleId} style={title.style}>{title.provideToText(p.title)}</Text>}
                <Box style={content.style}>{content.provideToBox(p.children)}</Box>
                {!!p.buttons?.length &&
                    <Box style={buttons.style}>
                        {buttons.provideToBox(p.buttons.map(({ label, onClick, ...button }, i) =>
                            <m.Button key={i} {...button} onClick={() => {
                                if (onClick?.() !== false)
                                    close();
                            }}>
                                {label}
                            </m.Button>))}
                    </Box>}
            </Box>
        </Box>
    );
}
