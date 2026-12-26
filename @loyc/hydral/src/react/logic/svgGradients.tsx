import { cloneElement, createElement, Fragment, isValidElement, useId, type ReactNode } from 'react';

import { s } from '../framework/registry.js';
import type { SvgGradient, SvgPaint } from '../contracts/svg.js';

type Colors = [string, string, ...string[]];

/** Creates a left-to-right gradient with evenly spaced colors for an SVG fill or stroke. */
export function linearGradient(...colors: Colors): SvgGradient {
    return new Gradient('LinearGradient', colors);
}

/** Creates a gradient from the center outwards with evenly spaced colors. */
export function radialGradient(...colors: Colors): SvgGradient {
    return new Gradient('RadialGradient', colors);
}

/** A reusable paint. Each drawing assigns its own ID when it renders the gradient. */
class Gradient implements SvgGradient {
    constructor(readonly type: 'LinearGradient' | 'RadialGradient', readonly colors: Readonly<Colors>) {}

    // A renderer coercing this value to an attribute would silently paint the wrong color.
    toString(): never {
        throw new Error('Wrap the shapes returned by your component in <SvgGradients> to use inline gradients.');
    }
}
type Painted = { fill?: SvgPaint; stroke?: SvgPaint; children?: ReactNode };

/** Defines gradients for shapes returned by a custom component. The surrounding `m.Svg`
 *  can only see `fill` and `stroke` in the JSX passed to it. */
export function SvgGradients({ children }: { children: ReactNode }) {
    return useSvgPaint({ children }).children;
}

/** Resolves inline paints for a head's SVG surface without wrapping individual shapes. */
export function useSvgPaint(p: Painted) {
    const prefix = useId();
    const gradients = new Map<SvgGradient, string>();
    const fill = resolve(p.fill), stroke = resolve(p.stroke);
    const content = visit(p.children);
    const children = content !== p.children && Array.isArray(content)
        ? createElement(Fragment, null, ...content) : content;
    const defs = gradients.size > 0 && <s.Defs>{Array.from(gradients, ([paint, id]) => {
        const Gradient = s[paint.type];
        return <Gradient key={id} id={id}>
            {paint.colors.map((color, i) =>
                <s.Stop key={i} offset={i / (paint.colors.length - 1)} stopColor={color}/>)}
        </Gradient>;
    })}</s.Defs>;
    // Keep children in the same slot when the last gradient disappears so shapes stay mounted.
    return { fill, stroke, children: <>{defs}{children}</> };

    function resolve(paint?: SvgPaint): string | undefined {
        if (typeof paint !== 'object')
            return paint;
        let id = gradients.get(paint);
        if (!id) {
            id = `gradient-${prefix}-${gradients.size}`;
            gradients.set(paint, id);
        }
        return `url(#${id})`;
    }

    // Clone only the branches containing gradients. Preserve keys, refs and unrelated props.
    function visit(node: ReactNode): ReactNode {
        if (Array.isArray(node)) {
            let result: ReactNode[] | undefined;
            node.forEach((child, i) => {
                const next = visit(child);
                if (next !== child)
                    (result ??= node.slice())[i] = next;
            });
            return result ?? node;
        }
        if (isValidElement<Painted>(node)) {
            const { fill, stroke, children } = node.props;
            const next = visit(children);
            if (typeof fill === 'object' || typeof stroke === 'object' || next !== children) {
                const paint = {
                    ...typeof fill === 'object' && { fill: resolve(fill) },
                    ...typeof stroke === 'object' && { stroke: resolve(stroke) },
                };
                if (next === children)
                    return cloneElement(node, paint);
                // Pass siblings separately so React still recognizes static JSX without keys.
                if (Array.isArray(next) && next.length > 1)
                    return cloneElement(node, paint, ...next);
                return cloneElement(node, paint, next);
            }
        }
        return node;
    }
}
