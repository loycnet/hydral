import type { DragLogic } from '@loyc/hydral/impl';
import { useRef } from 'react';
import type { GestureResponderEvent, ViewProps } from 'react-native';

// How the layout widgets and the Slider handle touches, through React Native's responder system,
// and the screen reader's increment and decrement actions.

/** Props for a View that feed a touch's positions (in window coordinates) to `dragging`: the drag
 *  starts when the View becomes the responder, follows that touch (ignoring other fingers), stops
 *  when it lifts, and is cancelled, restoring the values, if the responder is terminated, as when
 *  a native ScrollView takes the gesture over. JavaScript parents cannot take it over. `start`
 *  replaces the call to `dragging.start`, e.g. to jump to the touch first. */
export function useDragResponder(dragging: DragLogic, enabled: boolean, start?: (e: GestureResponderEvent) => void)
    : ViewProps {
    const touchId = useRef<number | undefined>(undefined);
    return {
        onStartShouldSetResponder: () => enabled,
        onResponderTerminationRequest: () => false,
        onResponderGrant: e => {
            touchId.current = e.nativeEvent.identifier;
            if (start)
                start(e);
            else
                dragging.start(e.nativeEvent.pageX, e.nativeEvent.pageY);
        },
        onResponderMove: e => {
            const touch = e.nativeEvent.touches.find(t => t.identifier === touchId.current);
            if (touch)
                dragging.move(touch.pageX, touch.pageY);
        },
        onResponderRelease: () => dragging.stop(),
        onResponderTerminate: () => dragging.onKey('Escape'),
    };
}

const stepActions = [{ name: 'increment' }, { name: 'decrement' }];

/** Props for an adjustable View (role `slider` or `scrollbar`) that turn the screen reader's
 *  increment and decrement actions (swiping up or down on iOS) into `step(1)` and `step(-1)`. */
export function getStepActions(step: (steps: 1 | -1) => void): ViewProps {
    return {
        accessibilityActions: stepActions,
        onAccessibilityAction: e => {
            const name = e.nativeEvent.actionName;
            if (name === 'increment' || name === 'decrement')
                step(name === 'increment' ? 1 : -1);
        },
    };
}
