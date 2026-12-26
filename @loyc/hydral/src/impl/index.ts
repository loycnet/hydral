// Implementation toolkit for Hydral heads and low-level custom components: head-neutral widget
// logic hooks (`*Logic`), layout/virtualization helpers, styling engine integration, and internal
// utility types. App code should import from `@loyc/hydral` and `@loyc/hydral/react` instead.

export type * from './types.js';
export type { ControlAria, UntypedEditorProps, UntypedHolder } from '../react/contracts.js';
export { makeGenericEditors } from '../react/genericEditors.js';
export type { AnyComponent } from '../react/reactivity.js';
export type { SvgImplementations } from '../react/svg.js';
export { useSvgPaint } from '../react/svgGradients.js';
export {
    getViewBoxMatrix, makeSvgDrawing, makeWebSvgDrawing, type SvgHitNode, type SvgHitSurface,
} from '../react/svgHitTesting.js';
export { ElementEventNames, LongPressMs, mergeProps, pickElementEvents, TapSlop } from '../react/events.js';
export * from '../react/editing.js';
export * from '../react/lists.js';
export * from '../react/fieldPopups.js';
export * from '../react/navigation.js';
export * from '../react/dragging.js';
export * from '../react/repeating.js';
export { StepperDrawing, StepperShapes } from '../react/stepper.js';
export * from '../react/clearing.js';
export * from '../react/password.js';
export { getIconAccessibility, iconSheet } from '../react/icon.js';
export {
    getCssColor, isSameColor, useColorBar, useColorEditing, type ColorBarLogic, type ColorEditLogic,
} from '../react/colorEditing.js';
export * from '../react/progress.js';
export { getButtonColorProperties, getButtonStyle, getRaisedStyle } from '../react/buttonColors.js';
export {
    arePlatformScrollBarsHidden, computeScrollBarLength, computeScrollThumb, getRevealDelta, getScrollerAdornments,
    getScrollerStates, isOnTopOrBottom, layOutAdornments, storeScrollPosition, useScrollBar, useScrollBarCount,
    type AdornmentBox, type AdornmentLayout, type AdornmentPosition, type ScrollBarLogic, type ScrollThumb,
} from '../react/scrolling.js';
export * from '../react/splitting.js';
export * from '../react/rows.js';
export * from '../react/rowTree.js';
export * from '../react/text.js';
export * from '../react/placing.js';
export * from '../react/grid.js';
export * from '../react/gridLayout.js';
export * from '../react/refs.js';
export {
    addHeadingClass, blockTagSheet, getClassNames, getSpanTag, headingSheet, pickAccessibilityProps, SpanTags,
    spanTagSheet, splitAccessibilityProps,
} from '../react/styling.js';
export * from '../react/engineStyling.js';
