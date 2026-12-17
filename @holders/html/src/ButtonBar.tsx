import { reactive, type FullButtonBarProps } from '@holders/core/react';

import { useWidgetStyle } from './styling.js';

/** A row (or, if `vertical`, a column) of joined command buttons: an element with the role
 *  `group`, the class `h-ButtonBar` and, if `vertical`, the state `vertical`. */
export const ButtonBar = reactive(function ButtonBar(p: FullButtonBarProps) {
    const root = useWidgetStyle('ButtonBar', p, p.vertical ? ['vertical'] : undefined);
    return (
        <div role="group" {...p.htmlDiv} {...root} id={p.id}>
            {p.children}
        </div>
    );
});
