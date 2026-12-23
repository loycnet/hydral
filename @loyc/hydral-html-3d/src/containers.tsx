import {
    reactive, type FullDivProps, type FullFlexProps, type FullGroupBoxProps,
} from '@loyc/hydral/react';
import {
    assignRef, Div as HtmlDiv, FlexCol as HtmlFlexCol, FlexRow as HtmlFlexRow, groupBoxCss, installCss, joinClasses,
    partClass, useWidgetStyle,
} from '@loyc/hydral-html';
import { useRef, type CSSProperties } from 'react';

import { installHtml3dDefaultsOnce } from './defaults.js';
import { useStage3d } from './stage.js';
import { useSurface3d } from './surface.js';

/** 3D-aware GroupBox for `@loyc/hydral-html-3d`: attaches a subtle lit backdrop inside `<Stage3d>`
 *  while preserving the `<fieldset>`/`<legend>` semantics of `@loyc/hydral-html`'s `GroupBox`. */
export const GroupBox = reactive(function GroupBox(p: FullGroupBoxProps) {
    installHtml3dDefaultsOnce();
    const stage = useStage3d();
    const rootRef = useRef<HTMLFieldSetElement>(null);
    const surface = !stage ? false
        : p.surface3d !== undefined ? p.surface3d : stage.containerDefaults.groupBox;
    useSurface3d(rootRef, surface);
    const hasSurface = Boolean(stage && surface);
    // The title is a heading, not a tooltip (`WidgetProps.title`)
    installCss(groupBoxCss);
    const root = useWidgetStyle('GroupBox', { ...p, title: undefined });
    const style: CSSProperties | undefined = hasSurface || p.gap !== undefined
        ? { ...hasSurface ? { backgroundColor: 'transparent' } : undefined, ...root.style,
            ...p.gap !== undefined ? { gap: p.gap } : undefined }
        : root.style;
    return (
        <fieldset ref={rootRef} {...root}
                  className={joinClasses(root.className, hasSurface && 'h-3d-surface')}
                  id={p.id} style={style}>
            {p.title !== undefined && <legend className={partClass('title')}>{p.title}</legend>}
            {p.children}
        </fieldset>
    );
});

/** 3D-aware FlexRow that accepts an opt-in `surface3d` prop inside `<Stage3d>`. */
export const FlexRow = reactive(function FlexRow(p: FullFlexProps) {
    const surfaceProps = useDivSurface3dProps(p);
    return surfaceProps ? <HtmlFlexRow {...p} {...surfaceProps}/> : <HtmlFlexRow {...p}/>;
});

/** 3D-aware FlexCol that accepts an opt-in `surface3d` prop inside `<Stage3d>`. */
export const FlexCol = reactive(function FlexCol(p: FullFlexProps) {
    const surfaceProps = useDivSurface3dProps(p);
    return surfaceProps ? <HtmlFlexCol {...p} {...surfaceProps}/> : <HtmlFlexCol {...p}/>;
});

/** 3D-aware Div that accepts an opt-in `surface3d` prop inside `<Stage3d>`. */
export const Div = reactive(function Div(p: FullDivProps) {
    const surfaceProps = useDivSurface3dProps(p);
    return surfaceProps ? <HtmlDiv {...p} {...surfaceProps}/> : <HtmlDiv {...p}/>;
});

function useDivSurface3dProps(p: FullFlexProps | FullDivProps) {
    installHtml3dDefaultsOnce();
    const stage = useStage3d();
    const divRef = useRef<HTMLDivElement | null>(null);
    const surface = stage ? p.surface3d : false;
    useSurface3d(divRef, surface);
    if (!stage || !surface) {
        return undefined;
    }
    const userDiv = p.htmlDiv;
    return {
        className: joinClasses(p.className, 'h-3d-surface'),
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
