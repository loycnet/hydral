import { type DraggableProps, type ElementKeyEvent, type ElementPointerEvent, reactive } from '@loyc/hydral/react';
import { mergeProps, pickAccessibilityProps, useDragging } from '@loyc/hydral/impl';

import { Box } from '../../host/components.js';
import { getStates, pickEvents, useFocused, useWidgetStyle } from '../css/styling.js';

/** A Box that the mouse drags to change `xValue` and `yValue`, capturing the mouse while its
 *  button is down. Its states are `dragging` during a drag, `horizontal` or `vertical` if it has
 *  only an `xValue` or only a `yValue`, and `focus`. With `keyStep`, it is in the Tab order and
 *  arrow keys move it; while it has the focus, Escape cancels a drag, restoring the values.
 *  `tuiBox` passes props to the Box (its style goes over the widget's). */
export const Draggable = reactive(function Draggable(p: DraggableProps) {
    const dragging = useDragging(p);
    const [focused, focusEvents] = useFocused();
    const root = useWidgetStyle('Draggable', p, [...dragging.states, ...getStates({ focus: focused })]);
    const box = p.tuiBox;
    return (
        <Box {...mergeProps(box, { ...pickEvents(p, ['onClick'], p.keyStep === undefined) }, {
                 ...focusEvents,
                 onPointerDown: (e: ElementPointerEvent) => {
                     if (e.button === 0) {
                         e.currentTarget.setPointerCapture(e.pointerId);
                         dragging.start(e.clientX, e.clientY);
                     }
                 },
                 // Does nothing unless the button went down on the Draggable
                 onPointerMove: (e: ElementPointerEvent) => dragging.move(e.clientX, e.clientY),
                 onPointerUp: () => dragging.stop(),
                 onPointerCancel: () => dragging.onKey('Escape'),
                 onKeyDown: (e: ElementKeyEvent) => {
                     if (dragging.onKey(e.key))
                         e.preventDefault();
                 },
             })} {...pickAccessibilityProps(p)} id={p.id} tabIndex={p.keyStep === undefined ? -1 : 0}
             style={box?.style ? { ...root.style, ...box.style } : root.style}>
            {root.provideToBox(p.children)}
        </Box>
    );
});
