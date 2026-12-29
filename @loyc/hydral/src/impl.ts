// Implementation toolkit for Hydral heads and low-level custom components: head-neutral widget
// logic hooks (`*Logic`), layout/virtualization helpers, styling engine integration, and internal
// utility types. App code should import from `@loyc/hydral` and `@loyc/hydral/react` instead.

export type * from './all-purpose/types.js';
export * from './all-purpose/keys.js';
export * from './all-purpose/states.js';
export { getButtonColorProperties, getButtonStyle, getRaisedStyle } from './css/buttonColors.js';
export { joinClasses } from './css/classNames.js';
export { getStyleExtending } from './css/extending.js';
export { blockTagSheet, headingSheet, iconSheet, SpanTags, spanTagSheet } from './css/sharedSheets.js';
export {
    getAdornmentStyle, isOnTopOrBottom, layOutAdornments, type AdornmentBox, type AdornmentLayout,
    type AdornmentPosition, type AdornmentStyle,
} from './geometry/adornments.js';
export { getViewBoxMatrix, makeMatrix, toLocal, type Bounds, type Point } from './geometry/matrices.js';
export { computeOverlapSplit, type OverlapSplit, type PaneIndex } from './geometry/overlapSplit.js';
export * from './geometry/placing.js';
export * from './geometry/rows.js';
export * from './geometry/rowTree.js';
export * from './geometry/sizes.js';
export { computeScrollBarLength, computeScrollThumb, getRevealDelta, type ScrollThumb } from './geometry/scrollBars.js';
export { isSameColor } from './holders/codecs.js';
export type { ControlAria, UntypedEditorProps, UntypedHolder } from './react/contracts/contracts.js';
export { makeGenericEditors } from './react/framework/genericEditors.js';
export type { AnyComponent } from './react/all-purpose/reactivity.js';
export type { SvgImplementations } from './react/contracts/svg.js';
export { useSvgPaint } from './react/logic/svgGradients.js';
export { makeSvgDrawing, makeWebSvgDrawing, type SvgHitNode, type SvgHitSurface } from './react/logic/svgHitTesting.js';
export { ElementEventNames, LongPressMs, mergeProps, pickElementEvents, TapSlop } from './react/all-purpose/events.js';
export * from './react/logic/editing.js';
export * from './react/logic/lists.js';
export * from './react/logic/fieldPopups.js';
export * from './react/logic/navigation.js';
export * from './react/logic/menus.js';
export * from './react/logic/dragging.js';
export * from './react/all-purpose/repeating.js';
export { StepperDrawing, StepperShapes } from './react/widgets/stepper.js';
export * from './react/logic/clearing.js';
export * from './react/logic/password.js';
export { getIconAccessibility } from './react/widgets/icon.js';
export {
    getCssColor, useColorBar, useColorEditing, type ColorBarLogic, type ColorEditLogic,
} from './react/logic/colorEditing.js';
export * from './react/logic/progress.js';
export {
    arePlatformScrollBarsHidden, getScrollerAdornments, getScrollerStates, storeScrollPosition, useScrollBar,
    useScrollBarCount, type ScrollBarLogic,
} from './react/logic/scrolling.js';
export * from './react/logic/splitting.js';
export * from './react/all-purpose/useRowPlan.js';
export * from './react/all-purpose/text.js';
export * from './react/logic/grid.js';
export * from './react/logic/gridLayout.js';
export * from './react/all-purpose/refs.js';
export * from './react/all-purpose/useFocused.js';
export * from './react/all-purpose/useSizes.js';
export {
    addHeadingClass, getClassNames, getSpanTag, pickAccessibilityProps, splitAccessibilityProps,
    useGapStyle,
} from './react/framework/styling.js';
export * from './react/framework/engineStyling.js';
