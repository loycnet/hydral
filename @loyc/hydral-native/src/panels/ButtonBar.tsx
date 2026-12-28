import { reactive, type ButtonBarProps } from '@loyc/hydral/react';

import { View } from '../basics/animatable.js';
import { givePositionStates, useWidgetStyle } from '../css/styling.js';
import { mergeProps, useWidgetEvents } from '../hooks/events.js';

/** A row (or, if `vertical`, a column) of joined command buttons: a View with the role `group`
 *  and, if `vertical`, the state `vertical`. Its children have the states `first-child`,
 *  `last-child` and `only-child` (see `givePositionStates`), by which the style sheet rounds only
 *  the outer corners. */
export const ButtonBar = reactive(function ButtonBar(p: ButtonBarProps) {
    const root = useWidgetStyle('ButtonBar', p, p.vertical ? ['vertical'] : undefined);
    const events = useWidgetEvents(p);
    return (
        <View role="group" {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}>
            {root.provideToView(givePositionStates(root, p.children))}
        </View>
    );
});
