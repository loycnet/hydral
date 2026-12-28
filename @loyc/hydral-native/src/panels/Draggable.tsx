import { type DraggableProps, reactive } from '@loyc/hydral/react';
import { useDragging } from '@loyc/hydral/impl';

import { View } from '../basics/animatable.js';
import { useWidgetStyle } from '../css/styling.js';
import { mergeProps, useWidgetEvents } from '../hooks/events.js';
import { getStepActions, useDragResponder } from '../hooks/touch.js';

/** A View that a finger drags to change `xValue` and `yValue`. It follows the touch that started
 *  the drag, and other views cannot take the touch over, except native ones such as a ScrollView,
 *  whose taking it over cancels the drag, restoring the values. Its states are `dragging` during a
 *  drag, and `horizontal` or `vertical` if it has only an `xValue` or only a `yValue`. With
 *  `keyStep`, it is an adjustable control (role `slider`) whose screen-reader actions `increment`
 *  and `decrement` move it right or left (down or up if it has only a `yValue`). `nativeView`
 *  passes props to the View; its handlers, including responder handlers, run before the Draggable's. */
export const Draggable = reactive(function Draggable(p: DraggableProps) {
    const dragging = useDragging(p);
    const root = useWidgetStyle('Draggable', p, dragging.states);
    const responder = useDragResponder(dragging, true);
    const [back, forward] = p.xValue ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const adjustable = p.keyStep !== undefined
        && { role: 'slider' as const, ...getStepActions(steps => dragging.onKey(steps > 0 ? forward : back)) };
    const view = p.nativeView;
    const events = useWidgetEvents(p, ['onClick']);
    return (
        <View {...adjustable} {...mergeProps(view, events, responder)} nativeID={p.id}
              style={[root.view, view?.style]}>
            {root.provideToView(p.children)}
        </View>
    );
});
