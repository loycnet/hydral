import { m, type ModalProps, reactive } from '@loyc/hydral/react';
import { mergeRefs } from '@loyc/hydral/impl';
import { useId, useRef, type MouseEvent, type SyntheticEvent } from 'react';

import { modalCss } from '../css/defaultCss.js';
import { useOverlay } from '../hooks/overlays.js';
import { installCss, mergeProps, partClass, useWidgetStyle } from '../css/styling.js';

/** A modal dialog: a `<dialog>` shown with `showModal()`, which keeps the focus inside it and
 *  makes the rest of the page inert (where `showModal` is missing, as in jsdom, it is merely
 *  opened). Its parts are `title`, `content` and `buttons`, which holds an `m.Button` for each
 *  of the `buttons`. Its content is mounted only while it is open. */
export const Modal = reactive(function Modal(p: ModalProps) {
    return p.open.get() ? <OpenModal {...p}/> : null;
});

function OpenModal(p: ModalProps) {
    installCss(modalCss);
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const isPressOnBackdrop = useRef(false);
    const root = {
        ...useWidgetStyle('Modal', { ...p, title: undefined }),
        // Backdrop bookkeeping must run even when a user's capture handler prevents the press.
        onMouseDownCapture: (e: MouseEvent) => {
            isPressOnBackdrop.current = e.target === e.currentTarget;
        },
    };
    const close = () => p.open.set(false);
    const isShown = useOverlay(ref, { show: showModal, hide: closeDialog, close });
    const hasTitle = p.title != null;
    return (
        // The dialog's padding is in its parts, so a click whose target is the dialog itself is on
        // the backdrop. It counts if the mouse was pressed there too, unlike one that ends a text
        // selection.
        <dialog {...mergeProps(p.htmlDialog, root, {
                    onCancel: (e: SyntheticEvent) => {
                        close();
                        e.preventDefault();
                    },
                    onClick: (e: MouseEvent) => {
                        if (p.closeOnBackdropClick && isPressOnBackdrop.current && e.target === e.currentTarget)
                            close();
                    },
                })} id={p.id} ref={mergeRefs(ref, p.htmlDialog?.ref)} aria-labelledby={hasTitle ? titleId : undefined}>
            {isShown && <>
                {hasTitle && <div className={partClass('title')} id={titleId}>{p.title}</div>}
                <div className={partClass('content')}>{p.children}</div>
                {!!p.buttons?.length &&
                    <div className={partClass('buttons')}>
                        {p.buttons.map(({ label, onClick, ...button }, i) =>
                            <m.Button key={i} {...button} onClick={() => {
                                if (onClick?.() !== false)
                                    close();
                            }}>
                                {label}
                            </m.Button>)}
                    </div>}
            </>}
        </dialog>
    );
}

function showModal(dialog: HTMLElement): void {
    if (dialog instanceof HTMLDialogElement && typeof dialog.showModal === 'function')
        dialog.showModal();
    else
        dialog.setAttribute('open', '');
}

function closeDialog(dialog: HTMLElement): void {
    if (dialog instanceof HTMLDialogElement && typeof dialog.close === 'function')
        dialog.close();
    else
        dialog.removeAttribute('open');
}
