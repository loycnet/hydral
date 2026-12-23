import { reactive, type FullButtonBarProps } from '@loyc/hydral/react';

import { buttonBarCss } from './css.js';
import { installCss, mergeProps, useWidgetStyle } from './styling.js';

/** A row (or, if `vertical`, a column) of joined command buttons: an element with the role
 *  `group`, the class `h-ButtonBar` and, if `vertical`, the state `vertical`. */
export const ButtonBar = reactive(function ButtonBar(p: FullButtonBarProps) {
    installCss(buttonBarCss);
    const root = useWidgetStyle('ButtonBar', p, p.vertical ? ['vertical'] : undefined);
    return (
        <div role="group" {...mergeProps(p.htmlDiv, root)} id={p.id}>
            {p.children}
        </div>
    );
});
