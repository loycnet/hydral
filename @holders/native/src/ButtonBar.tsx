import { reactive, type FullButtonBarProps } from '@holders/core/react';
import { View } from 'react-native';

import { givePositionStates, useWidgetStyle } from './styling.js';

/** A row (or, if `vertical`, a column) of joined command buttons: a View with the role `group`
 *  and, if `vertical`, the state `vertical`. Its children have the states `first-child`,
 *  `last-child` and `only-child` (see `givePositionStates`), by which the style sheet rounds only
 *  the outer corners. */
export const ButtonBar = reactive(function ButtonBar(p: FullButtonBarProps) {
    const root = useWidgetStyle('ButtonBar', p, p.vertical ? ['vertical'] : undefined);
    return (
        <View role="group" {...p.nativeView} nativeID={p.id} style={root.view}>
            {root.provideToView(givePositionStates(root, p.children))}
        </View>
    );
});
