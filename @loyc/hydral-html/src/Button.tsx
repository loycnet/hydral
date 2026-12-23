import {
    addHeadingClass, getButtonStyle, getSpanTag, m, reactive, reactiveWithRef, TooltipModeContext,
    type FullButtonProps, type FullDivProps, type FullFlexProps, type FullHeadingProps, type FullHtmlProps,
    type FullSpanProps,
} from '@loyc/hydral/react';
import { useContext, type MouseEvent, type Ref } from 'react';

import { buttonCss, divCss, flexCss, headingCss, spanCss } from './css.js';
import { type HeadCss, installCss, mergeProps, useWidgetStyle } from './styling.js';

/** A push button, colored by its `color` set (see `getButtonStyle`). A `primary` button has the
 *  state `primary`. Its tooltip is an InfoTip after the button, or its `title`. */
export const Button = reactiveWithRef(function Button(p: ButtonPropsWithRef) {
    installCss(buttonCss);
    const tooltipModeContext = useContext(TooltipModeContext);
    const tooltipMode = p.tooltipMode ?? tooltipModeContext;
    const states = [...p.primary ? ['primary'] : [], ...p.disabled ? ['disabled'] : []];
    const root = mergeProps(p.htmlButton, useWidgetStyle('Button', { ...p, style: getButtonStyle(p) }, states),
                            p.focusable === false ? unfocusable : undefined);
    const tooltipIsTitle = tooltipMode === 'title' && typeof p.tooltip === 'string';
    const button =
        // React only stores the element in its ref, which may be a ref to a supertype (Measurable)
        <button type="button" {...root} ref={(p.forwardedRef ?? root.ref) as Ref<HTMLButtonElement>} id={p.id}
                disabled={p.disabled} autoFocus={p.autoFocus}
                title={tooltipIsTitle ? String(p.tooltip) : root.title}>
            {p.children}
        </button>;
    return p.tooltip === undefined || tooltipIsTitle ? button : <>{button}<m.InfoTip>{p.tooltip}</m.InfoTip></>;
});

/** The props of a Button in a head, which gets its ref from `reactiveWithRef`. */
export type ButtonPropsWithRef = FullButtonProps & { forwardedRef?: FullButtonProps['ref'] };

/** The attributes of a button that is not focusable (see `ButtonProps.focusable`). */
export const unfocusable = { tabIndex: -1, onMouseDown: (e: MouseEvent) => e.preventDefault() };

/** Arranges its children in a row. */
export const FlexRow = reactive(function FlexRow(p: FullFlexProps) {
    return renderFlex('FlexRow', p, flexCss);
});

/** A container whose inline children flow in paragraphs, as in an HTML `<div>` (`display: block`). */
export const Div = reactive(function Div(p: FullDivProps) {
    return renderFlex('Div', p, divCss);
});

/** Arranges its children in a column. */
export const FlexCol = reactive(function FlexCol(p: FullFlexProps) {
    return renderFlex('FlexCol', p, flexCss);
});

/** A run of text, as a `<span>`, or as the HTML text element that its class names, such as `<b>`
 *  for `<m.Span class="b">` (see `getSpanTag`). */
export const Span = reactive(function Span(p: FullSpanProps) {
    installCss(spanCss);
    const Tag = getSpanTag(p) ?? 'span';
    return <Tag {...p.htmlSpan} {...useWidgetStyle('Span', p)} id={p.id}>{p.children}</Tag>;
});

/** The heading of a section, as an `<h1>`...`<h6>` element. */
export const Heading = reactive(function Heading(p: FullHeadingProps) {
    installCss(headingCss);
    const Tag = `h${p.level}` as const;
    return <Tag {...p.htmlHeading} {...useWidgetStyle('Heading', addHeadingClass(p))} id={p.id}>{p.children}</Tag>;
});

/** The escape hatch to HTML: renders its children, which may hold HTML elements. */
export function Html(p: FullHtmlProps) {
    return p.children;
}

// Called unconditionally by FlexRow and FlexCol, so it may use hooks
function renderFlex(type: string, p: FullFlexProps, css: HeadCss) {
    installCss(css);
    const root = useWidgetStyle(type, p);
    const gap = typeof p.gap === 'number' ? `${p.gap}px` : p.gap;
    return (
        <div {...mergeProps(p.htmlDiv, root)} id={p.id} style={gap === undefined ? root.style : { ...root.style, gap }}>
            {p.children}
        </div>
    );
}
