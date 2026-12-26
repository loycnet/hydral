import { type ButtonBarProps, reactive } from '@loyc/hydral/react';
import { mergeProps, pickAccessibilityProps } from '@loyc/hydral/impl';

import { Box } from '../../host/components.js';
import { givePositionStates, pickEvents, useWidgetStyle } from '../css/styling.js';

/** A row (or, if `vertical`, a column) of joined command buttons: a Box with the role `group` and,
 *  if `vertical`, the state `vertical`. Its children have the states `first-child`, `last-child`
 *  and `only-child` (see `givePositionStates`), by which the style sheet draws a line between
 *  buttons in a row. */
export const ButtonBar = reactive(function ButtonBar(p: ButtonBarProps) {
    const root = useWidgetStyle('ButtonBar', p, p.vertical ? ['vertical'] : undefined);
    return (
        <Box role="group" {...pickAccessibilityProps(p)} id={p.id} style={root.style}
             {...mergeProps(p.tuiBox, { ...pickEvents(p) })}>
            {root.provideToBox(givePositionStates(root, p.children))}
        </Box>
    );
});
