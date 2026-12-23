import {
    reactive, useHeldStateIfNotHolder, type FullExpanderProps, type FullGroupBoxProps, type FullSeparatorProps,
} from '@loyc/hydral/react';
import { useId, type CSSProperties } from 'react';

import { expanderCss, groupBoxCss, separatorCss } from './css.js';
import { installCss, partClass, useWidgetStyle } from './styling.js';

/** A `<fieldset>` around its children, which form a column, with its title in a `<legend>`
 *  (part `title`) in the top border. */
export const GroupBox = reactive(function GroupBox(p: FullGroupBoxProps) {
    // The title is a heading, not a tooltip (`WidgetProps.title`)
    installCss(groupBoxCss);
    const root = useWidgetStyle('GroupBox', { ...p, title: undefined });
    return (
        <fieldset {...root} id={p.id} style={addGap(root.style, p.gap)}>
            {p.title !== undefined && <legend className={partClass('title')}>{p.title}</legend>}
            {p.children}
        </fieldset>
    );
});

/** A header (part `header`, a `<button>` holding the parts `icon` and `title`) that shows or hides
 *  the children, which form a column in the part `content`. The root has the state `open` while
 *  the children are shown; they are not rendered otherwise. */
export const Expander = reactive(function Expander(p: FullExpanderProps) {
    const contentId = useId();
    const open = useHeldStateIfNotHolder(p.open ?? false);
    const isOpen = open.get();
    installCss(expanderCss);
    const root = useWidgetStyle('Expander', { ...p, title: undefined }, isOpen ? ['open'] : undefined);
    return (
        <div {...root} id={p.id}>
            <button type="button" className={partClass('header')} aria-expanded={isOpen}
                    aria-controls={isOpen ? contentId : undefined} onClick={() => open.set(!isOpen)}>
                <span className={partClass('icon')}>{chevronIcon}</span>
                <span className={partClass('title')}>{p.title}</span>
            </button>
            {isOpen && <div id={contentId} className={partClass('content')} style={addGap(undefined, p.gap)}>
                {p.children}
            </div>}
        </div>
    );
});

/** A line across a column, or down a row, between widgets. */
export const Separator = reactive(function Separator(p: FullSeparatorProps) {
    installCss(separatorCss);
    const root = useWidgetStyle('Separator', p);
    return <div role="separator" {...root} id={p.id}/>;
});

function addGap(style: CSSProperties | undefined, gap: number | string | undefined): CSSProperties | undefined {
    return gap === undefined ? style : { ...style, gap };
}

/** The "Chevron right" icon of Material Design; the style sheet turns it down while open. */
const chevronIcon = (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
        <path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
    </svg>
);
