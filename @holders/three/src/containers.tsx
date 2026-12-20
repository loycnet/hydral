import {
    reactive, type FullDivProps, type FullFlexProps, type FullGroupBoxProps,
} from '@holders/core/react';
import {
    assignRef, Div as HtmlDiv, FlexCol as HtmlFlexCol, FlexRow as HtmlFlexRow, joinClasses, partClass,
    useWidgetStyle,
} from '@holders/html';
import { useRef, type CSSProperties } from 'react';

import { installThreeDefaultsOnce } from './defaults.js';
import { useThreeStage } from './stage.js';
import { useThreeSurface } from './surface.js';

/** 3D-aware GroupBox for `@holders/three`: attaches a subtle lit backdrop inside `<ThreeStage>`
 *  while preserving the `<fieldset>`/`<legend>` semantics of `@holders/html`'s `GroupBox`. */
export const GroupBox = reactive(function GroupBox(p: FullGroupBoxProps) {
    installThreeDefaultsOnce();
    const stage = useThreeStage();
    const rootRef = useRef<HTMLFieldSetElement>(null);
    const surface = !stage ? false
        : p.threeSurface !== undefined ? p.threeSurface : stage.containerDefaults.groupBox;
    useThreeSurface(rootRef, surface);
    const hasSurface = Boolean(stage && surface);
    const root = useWidgetStyle('GroupBox', p);
    const style: CSSProperties | undefined = hasSurface || p.gap !== undefined
        ? { ...hasSurface ? { backgroundColor: 'transparent' } : undefined, ...root.style,
            ...p.gap !== undefined ? { gap: p.gap } : undefined }
        : root.style;
    return (
        <fieldset ref={rootRef} {...root}
                  className={joinClasses(root.className, hasSurface && 'h-three-surface')}
                  id={p.id} style={style}>
            {p.title !== undefined && <legend className={partClass('title')}>{p.title}</legend>}
            {p.children}
        </fieldset>
    );
});

/** 3D-aware FlexRow that accepts an opt-in `threeSurface` prop inside `<ThreeStage>`. */
export const FlexRow = reactive(function FlexRow(p: FullFlexProps) {
    const surfaceProps = useThreeDivSurfaceProps(p);
    return surfaceProps ? <HtmlFlexRow {...p} {...surfaceProps}/> : <HtmlFlexRow {...p}/>;
});

/** 3D-aware FlexCol that accepts an opt-in `threeSurface` prop inside `<ThreeStage>`. */
export const FlexCol = reactive(function FlexCol(p: FullFlexProps) {
    const surfaceProps = useThreeDivSurfaceProps(p);
    return surfaceProps ? <HtmlFlexCol {...p} {...surfaceProps}/> : <HtmlFlexCol {...p}/>;
});

/** 3D-aware Div that accepts an opt-in `threeSurface` prop inside `<ThreeStage>`. */
export const Div = reactive(function Div(p: FullDivProps) {
    const surfaceProps = useThreeDivSurfaceProps(p);
    return surfaceProps ? <HtmlDiv {...p} {...surfaceProps}/> : <HtmlDiv {...p}/>;
});

function useThreeDivSurfaceProps(p: FullFlexProps | FullDivProps) {
    installThreeDefaultsOnce();
    const stage = useThreeStage();
    const divRef = useRef<HTMLDivElement | null>(null);
    const surface = stage ? p.threeSurface : false;
    useThreeSurface(divRef, surface);
    if (!stage || !surface) {
        return undefined;
    }
    const userDiv = p.htmlDiv;
    return {
        className: joinClasses(p.className, 'h-three-surface'),
        style: { backgroundColor: 'transparent', ...p.style },
        htmlDiv: {
            ...userDiv,
            ref: (el: HTMLDivElement | null) => {
                divRef.current = el;
                assignRef(userDiv?.ref, el);
            },
        },
    };
}
