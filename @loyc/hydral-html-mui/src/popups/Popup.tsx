import { m, type ModalProps, type PopupProps, reactive } from '@loyc/hydral/react';
import { mergeRefs } from '@loyc/hydral/impl';
import { closeLastOverlay, hasPopoverApi, joinClasses, mergeProps, useOverlay, usePopup } from '@loyc/hydral-html';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import { useId, useRef, type Ref } from 'react';

import { useMuiStyle } from '../css/styling.js';

/** Content shown next to its anchor while `open` holds true: a MUI `Paper` shown as the HTML head's
 *  Popup is (see `usePopup`), in the browser's top layer if it has the Popover API. Its content is
 *  mounted only while it is open. */
export const Popup = reactive(function Popup(p: PopupProps) {
    return p.open.get() ? <OpenPopup {...p}/> : null;
});

function OpenPopup(p: PopupProps) {
    const ref = useRef<HTMLDivElement>(null);
    const root = useMuiStyle('Popup', p);
    const isShown = usePopup(p, ref);
    return (
        <Paper elevation={8} {...mergeProps(p.htmlDiv, root)} id={p.id} ref={mergeRefs(ref, p.htmlDiv?.ref)}
               popover={hasPopoverApi() ? 'manual' : undefined} sx={popupSx}>
            {isShown && p.children}
        </Paper>
    );
}

/** A modal dialog: a MUI `Dialog` whose paper is the root (class `h-MuiModal`), with a
 *  `DialogTitle`, `DialogContent` and `DialogActions` holding an `m.Button` for each of the
 *  `buttons`. Escape closes the popup or modal opened last, as in the HTML head (`useOverlay`),
 *  unless a widget used the key. It is mounted only while it is open, so it does not fade out. */
export const Modal = reactive(function Modal(p: ModalProps) {
    return p.open.get() ? <OpenModal {...p}/> : null;
});

function OpenModal(p: ModalProps) {
    const paper = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const root = useMuiStyle('Modal', { ...p, title: undefined });
    const close = () => p.open.set(false);
    useOverlay(paper, { show() {}, hide() {}, close });
    const hasTitle = p.title != null;
    return (
        <Dialog open aria-labelledby={hasTitle ? titleId : undefined}
                onClose={(event, reason) => {
                    // The Dialog keeps Escape from reaching the overlays' listener, even when a
                    // widget used it (as a TextBox does to revert its text) or a popup is open
                    if (reason === 'escapeKeyDown' && !('defaultPrevented' in event && event.defaultPrevented))
                        closeLastOverlay();
                    else if (reason === 'backdropClick' && p.closeOnBackdropClick)
                        close();
                }}
                {...p.muiDialog}
                slotProps={{
                    ...p.muiDialog?.slotProps,
                    paper: ownerState => {
                        const extra = p.muiDialog?.slotProps?.paper;
                        const app = typeof extra === 'function' ? extra(ownerState) : extra;
                        return {
                            ...mergeProps(app, root), id: p.id,
                            className: joinClasses(root.className, app?.className),
                            style: { ...app?.style, ...root.style },
                            // MUI also types refs for replacement components; this slot forwards to a div.
                            ref: mergeRefs(paper, app?.ref as Ref<HTMLDivElement> | undefined),
                        };
                    },
                }}>
            {hasTitle && <DialogTitle id={titleId} className="h-title">{p.title}</DialogTitle>}
            <DialogContent className="h-content">{p.children}</DialogContent>
            {!!p.buttons?.length &&
                <DialogActions className="h-buttons">
                    {p.buttons.map(({ label, onClick, ...button }, i) =>
                        <m.Button key={i} {...button} onClick={() => {
                            if (onClick?.() !== false)
                                close();
                        }}>
                            {label}
                        </m.Button>)}
                </DialogActions>}
        </Dialog>
    );
}

// `inset` and `margin` undo the browser's centering of popovers; placePopover sets `left` and `top`
const popupSx = {
    position: 'fixed', inset: 'auto', margin: 0, zIndex: 'modal', overflow: 'auto', border: 'none', padding: 0,
    // A drop-down (see the HTML head's `DropDown` style) shrinks its ListBox to fit its `maxHeight`,
    // and the list scrolls
    '&.h-DropDown': { gap: 1, p: 1 },
    '&.h-DropDown > .h-MuiListBox': { minHeight: 0, flex: '0 1 auto' },
    '&.h-DropDown > .h-MuiListBox > .h-control': { minHeight: 0, flex: '0 1 auto', alignItems: 'stretch' },
    '&.h-DropDown .h-list': { maxHeight: 'none', border: 'none' },
} as const;
