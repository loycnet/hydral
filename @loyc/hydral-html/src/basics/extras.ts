import type { ComponentPropsWithRef, CSSProperties } from 'react';

// Props that only the HTML head supports. Their names start with `html`, so that other heads
// ignore them and cannot collide with them (docs/design/widgets.md). These declarations are types
// only: `import type { HtmlInputProps } from '@loyc/hydral-html'` makes them available to code that
// does not otherwise depend on this head, without bundling it.

/** Attributes for an `<input>`, such as `autoComplete`, and a `ref` to it. */
export type HtmlInputProps = ComponentPropsWithRef<'input'>;
export type HtmlTextAreaProps = ComponentPropsWithRef<'textarea'>;
export type HtmlSelectProps = ComponentPropsWithRef<'select'>;
export type HtmlButtonProps = ComponentPropsWithRef<'button'>;
export type HtmlDivProps = ComponentPropsWithRef<'div'>;
export type HtmlSpanProps = ComponentPropsWithRef<'span'>;
/** Props passed to an HTML heading element, including its ref. */
export type HtmlHeadingProps = ComponentPropsWithRef<'h1'>;
/** Props passed to an HTML link element, including its ref. */
export type HtmlAnchorProps = ComponentPropsWithRef<'a'>;
/** Props passed to an HTML image element, including its ref. */
export type HtmlImgProps = ComponentPropsWithRef<'img'>;
/** Attributes for a `<dialog>` and a ref to it. */
export type HtmlDialogProps = ComponentPropsWithRef<'dialog'>;

declare module '@loyc/hydral/css' {
    /** In the HTML head, style objects accept every CSS property that React knows. */
    interface StyleExtras extends CssPropertiesWithColorNumbers {}
}

declare module '@loyc/hydral/react' {
    namespace ComponentExtras {
        interface TextBox { htmlInput?: HtmlInputProps }
        interface TextArea { htmlTextArea?: HtmlTextAreaProps }
        interface NumberBox { htmlInput?: HtmlInputProps }
        interface Slider { htmlInput?: HtmlInputProps }
        interface CheckBox { htmlInput?: HtmlInputProps }
        interface Switch { htmlButton?: HtmlButtonProps }
        interface Select {
            htmlSelect?: HtmlSelectProps;
            /** True makes a Select a native `<select>` even if it is searchable; false makes it a
             *  `DropDownSelect` even if it is not. */
            htmlNative?: boolean;
        }
        interface Button { htmlButton?: HtmlButtonProps }
        interface Flex { htmlDiv?: HtmlDivProps }
        interface Div { htmlDiv?: HtmlDivProps }
        interface Grid { htmlDiv?: HtmlDivProps }
        interface GridRow { htmlDiv?: HtmlDivProps }
        interface Span { htmlSpan?: HtmlSpanProps }
        interface Heading { htmlHeading?: HtmlHeadingProps }
        interface ProgressBar { htmlDiv?: HtmlDivProps }
        interface Image { htmlImg?: HtmlImgProps }
        interface Link { htmlAnchor?: HtmlAnchorProps }
        interface Popup { htmlDiv?: HtmlDivProps }
        interface MenuButton { htmlButton?: HtmlButtonProps }
        interface ContextMenu { htmlDiv?: HtmlDivProps }
        interface Modal { htmlDialog?: HtmlDialogProps }
        interface Tabs { htmlDiv?: HtmlDivProps }
        interface ButtonBar { htmlDiv?: HtmlDivProps }
        interface Draggable { htmlDiv?: HtmlDivProps }
        /** Attributes for the element that scrolls, such as `aria-label`, and a `ref` to it. */
        interface Scroller { htmlViewport?: HtmlDivProps }
        interface ListBox { htmlList?: HtmlDivProps }
        interface ComboBox { htmlInput?: HtmlInputProps }
    }
}

/** React's CSS properties, except that colors can also be numbers (see `formatIfColor`), but not
 *  in `scrollbarColor`, which takes two colors. */
type CssPropertiesWithColorNumbers = {
    [P in keyof CSSProperties]: CSSProperties[P]
        | (P extends 'scrollbarColor' ? never : P extends 'color' | `${string}Color` ? number : never)
};
