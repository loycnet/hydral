import { packColor } from '@loyc/hydral';
import type { DrawingHandle, DrawingHit, HitTestOptions } from '@loyc/hydral/react';
import { getViewBoxMatrix } from '@loyc/hydral/impl';

import { toColor } from '../ansi/colors.js';
import type { Picture, PixelSize } from '../cells/displayList.js';
import { isRasterizerLoaded, loadRasterizer, rasterize } from '../cells/rasterizer.js';
import { CellHeight, CellWidth, type HostNode } from './nodes.js';
import { layOutLabels, type Label } from './svgLabels.js';
import {
    definePaints, escapeXml, formatAttributes, listShapes, serializeForHits, serializeShapes, type Bounds, type Point,
    type Shape,
} from './svgMarkup.js';

// Draws an `m.Svg` (docs/design/tui-head.md, S4.7), whose shapes are host nodes without layout:
//
// - The *picture*, which the collector puts in the display list, is drawn again only if the shapes or
//   the size changed.
// - The *hit picture* tells which shape is at a point: each shape has a color of its own, and edges are
//   not smoothed. It is drawn when something asks, such as a mouse move over a drawing whose shapes
//   have pointer handlers.
// - `hitTestAll` and `contains` also need the shapes that others cover, so they draw a picture of one
//   pixel per shape, which shows that shape at the point.
// - *Labels* (svgLabels.ts) are the text, which is in none of the pictures.

/** The pixels of a cell in the hit picture, each 2 by 2 layout pixels. */
const HitPixels: PixelSize = { width: 5, height: 10 };
const HitPixelSize = CellWidth / HitPixels.width;

/** Draws the shapes in a host node made by `Surface`, and answers queries about them. */
export class Drawing implements DrawingHandle {
    /** The size of the content box in cells. The fields after it are computed from it and the shapes. */
    private size: PixelSize = { width: 0, height: 0 };
    private content: string | undefined;
    private labels: Label[] | undefined;
    private shapes: Shape[] | undefined;
    private hits: HitPicture | undefined;
    /** The last picture and what it shows (it has no picture if the rasterizer failed). */
    private last: { content: string; width: number; height: number; picture: Picture | undefined } | undefined;
    private isLoading = false;

    constructor(private readonly surface: HostNode) {}

    /** Forgets what depends on the shapes, after one of them (or the surface) changed. */
    invalidate(): void {
        this.content = this.labels = this.shapes = this.hits = undefined;
    }

    /** Gets the drawing without its text, or undefined if there is none (yet). */
    getPicture(pixelsPerCell: PixelSize): Picture | undefined {
        if (!this.updateSize())
            return undefined;
        const content = this.content ??= serializeShapes(this.surface, this.getVisiblePoint()), { last } = this;
        const width = this.size.width * pixelsPerCell.width, height = this.size.height * pixelsPerCell.height;
        if (last?.content === content && last.width === width && last.height === height)
            return last.picture;
        const pixels = content ? this.rasterize(this.wrap(content), { width, height }) : undefined;
        const picture = pixels && { width, height, pixels };
        this.last = !content || isRasterizerLoaded() ? { content, width, height, picture } : undefined;
        return picture;
    }

    getLabels(): readonly Label[] {
        if (!this.updateSize())
            return [];
        return this.labels ??= layOutLabels(this.surface, this.makeToBox(), this.getViewSize(),
                                            paint => this.findColor(paint));
    }

    // ---- For the pointer ---------------------------------------------------------------------------

    /** Finds the shape for a pointer at a cell of the screen: the one at the cell's center if it (or a
     *  group around it) takes pointer events, else the nearest one in the cell that does, since a thin
     *  line rarely crosses a cell's center. */
    findShape(x: number, y: number): HostNode | undefined {
        const box = this.surface.getContentBox(), cx = x - box.x, cy = y - box.y;
        if (!hasPointerTarget(this.surface) || cx < 0 || cy < 0 || cx >= box.width || cy >= box.height)
            return undefined;
        const label = this.getLabels().filter(l => !l.isIntangible && l.y === cy && cx >= l.x && cx < l.x + l.width).pop();
        const hits = label ? undefined : this.getHits();
        const nodes = hits ? pixelsByDistance.map(([px, py]) =>
            hits.getShape(cx * HitPixels.width + px, cy * HitPixels.height + py)?.node) : [];
        return label?.node ?? nodes.find(isPointerTarget) ?? nodes[0];
    }

    /** Gets the area on the screen, in layout pixels, where a shape, group or text shows, or undefined
     *  if it does not. */
    getArea(node: HostNode): Bounds | undefined {
        const labels = this.getLabels().filter(label => node.contains(label.node)), hits = this.getHits();
        const areas = labels.map(label => ({ x: label.x * CellWidth, y: label.y * CellHeight,
                                             width: label.width * CellWidth, height: CellHeight }));
        for (const [i, area] of hits?.areas.entries() ?? []) {
            if (area && node.contains(hits!.shapes[i].node))
                areas.push(area);
        }
        const box = this.surface.getContentBox();
        const x = Math.min(...areas.map(a => a.x)), y = Math.min(...areas.map(a => a.y));
        return areas.length ? {
            x: box.x * CellWidth + x, y: box.y * CellHeight + y,
            width: Math.max(...areas.map(a => a.x + a.width)) - x,
            height: Math.max(...areas.map(a => a.y + a.height)) - y,
        } : undefined;
    }

    /** Gets the point where a shape shows that is nearest to the center of its area (the center of an arc
     *  is not on the arc), in layout pixels on the screen. */
    getCenter(node: HostNode): Point | undefined {
        const area = this.getArea(node), hits = this.getHits(), box = this.surface.getContentBox();
        if (!area)
            return undefined;
        const left = box.x * CellWidth, top = box.y * CellHeight;
        const center = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
        let best = center, bestDistance = Infinity;
        for (let y = Math.floor((area.y - top) / HitPixelSize); y * HitPixelSize < area.y - top + area.height; y++) {
            for (let x = Math.floor((area.x - left) / HitPixelSize); x * HitPixelSize < area.x - left + area.width; x++) {
                const point = { x: left + (x + 0.5) * HitPixelSize, y: top + (y + 0.5) * HitPixelSize };
                const distance = Math.hypot(point.x - center.x, point.y - center.y);
                if (distance < bestDistance && node.contains(hits?.getShape(x, y)?.node))
                    [best, bestDistance] = [point, distance];
            }
        }
        return best;
    }

    // ---- DrawingHandle -----------------------------------------------------------------------------

    hitTest(x: number, y: number, options?: HitTestOptions): DrawingHit | undefined {
        const point = this.toBox(x, y);
        const [text] = point ? this.findTexts(point, options) : [];
        const shape = point && this.getHits()?.getShape(Math.floor(point.x / HitPixelSize),
                                                        Math.floor(point.y / HitPixelSize));
        // The shape in front may hide one that matches
        return text ?? (!shape ? undefined : matches(shape, options) ? toHit(shape) : this.hitTestAll(x, y, options)[0]);
    }

    hitTestAll(x: number, y: number, options?: HitTestOptions): DrawingHit[] {
        const point = this.toBox(x, y);
        return point ? [...this.findTexts(point, options),
                        ...this.findShapes({ x, y }, shape => matches(shape, options)).map(toHit)] : [];
    }

    contains(id: string, x: number, y: number): boolean {
        const point = id ? this.toBox(x, y) : undefined;
        return !!point && (this.findTexts(point).some(hit => hit.id === id)
                           || this.findShapes({ x, y }, shape => !!shape.type && shape.id === id).length > 0);
    }

    getScreenCTM() {
        const { x, y, width, height } = this.surface.getContentBox(), { viewBox, preserveAspectRatio } = this.attributes;
        const area = { x: x * CellWidth, y: y * CellHeight, width: width * CellWidth, height: height * CellHeight };
        return width > 0 && height > 0 ? getViewBoxMatrix(area, viewBox?.toString(), preserveAspectRatio?.toString())
            : null;
    }

    /** Converts a point of the viewBox to layout pixels in the content box. */
    private toBox(x: number, y: number): Point | undefined {
        return Number.isFinite(x) && Number.isFinite(y) && this.updateSize() ? this.makeToBox()({ x, y }) : undefined;
    }

    /** Lists the texts at a point of the content box, front to back. */
    private findTexts({ x, y }: Point, options?: HitTestOptions): DrawingHit[] {
        const labels = this.getLabels().filter(label => !label.isIntangible && Math.floor(y / CellHeight) === label.y
            && x >= label.x * CellWidth && x < (label.x + label.width) * CellWidth);
        return [...new Set(labels.map(label => getText(label.node)))].reverse()
            .map(({ props }) => ({ type: 'Text' as const, id: props.id })).filter(text => matches(text, options)).map(toHit);
    }

    /** Lists the shapes that match, front to back, whose geometry is at a point of the viewBox. */
    private findShapes(point: Point, isMatch: (shape: Shape) => boolean): Shape[] {
        // A picture of one pixel per shape shows the tiny square of the shape around the point. (Its area is
        // as big as the viewBox, for lengths in percent.)
        const view = this.getViewSize(), size = view.width * QueriedPart, { x, y } = point;
        const transform = `scale(${view.width / size} ${view.height / size}) translate(${size / 2 - x} ${size / 2 - y})`;
        return this.getShapes().filter(shape => {
            const pixel = isMatch(shape) ? this.rasterize(
                `<g transform="${transform}">${this.paintShapes(node => node === shape.node ? 1 : undefined, point)}</g>`,
                { width: 1, height: 1 }, view, true) : undefined;
            return !!pixel && pixel[3] > 0;
        }).reverse();
    }

    // ---- Pictures ----------------------------------------------------------------------------------

    private get attributes() {
        return this.surface.props.svg!.attributes;
    }

    /** Takes note of the size of the content box; returns false if it is empty. */
    private updateSize(): boolean {
        const { width, height } = this.surface.getContentBox();
        if (width !== this.size.width || height !== this.size.height) {
            this.invalidate();
            this.size = { width, height };
        }
        return width > 0 && height > 0;
    }

    /** The size of the content box in layout pixels. */
    private get boxSize(): PixelSize {
        return { width: this.size.width * CellWidth, height: this.size.height * CellHeight };
    }

    /** Gets the size of the viewBox. */
    private getViewSize(): PixelSize {
        const [, , width, height] = this.attributes.viewBox?.toString().trim().split(/[\s,]+/).map(Number) ?? [];
        return width > 0 && height > 0 ? { width, height } : this.boxSize;
    }

    /** Makes the function that converts points of the viewBox to layout pixels in the content box, which
     *  must not be empty. */
    private makeToBox(): (point: Point) => Point {
        const matrix = this.getScreenCTM()!, box = this.surface.getContentBox();
        return point => {
            const { x, y } = matrix.transformPoint(point);
            return { x: x - box.x * CellWidth, y: y - box.y * CellHeight };
        };
    }

    private getShapes(): readonly Shape[] {
        return this.shapes ??= listShapes(this.surface);
    }

    /** Gets SVG text that draws shapes in the colors that `getColor` gives. */
    private paintShapes(getColor: (shape: HostNode) => number | undefined, visible = this.getVisiblePoint()): string {
        const { a, d } = this.getScreenCTM()!;
        return serializeForHits(this.surface, visible, Math.sqrt(a * d), getColor);
    }

    /** Gets the point of the viewBox at the center of the content box, which must not be empty. */
    private getVisiblePoint(): Point {
        const { x, y } = this.surface.getContentBox(), { width, height } = this.boxSize;
        return this.getScreenCTM()!.inverse()
            .transformPoint({ x: x * CellWidth + width / 2, y: y * CellHeight + height / 2 });
    }

    private getHits(): HitPicture | undefined {
        if (!this.hits && this.updateSize()) {
            const shapes = this.getShapes(), width = this.size.width * HitPixels.width;
            const colors = new Map(shapes.map(({ node }, i) => [node, i + 1]));
            const pixels = shapes.length ? this.rasterize(this.wrap(this.paintShapes(node => colors.get(node))),
                { width, height: this.size.height * HitPixels.height }, this.boxSize, true) : undefined;
            this.hits = pixels && new HitPicture(shapes, pixels, width);
        }
        return this.hits;
    }

    /** Puts elements with the coordinates of the viewBox in the content box. */
    private wrap(elements: string): string {
        const { viewBox, preserveAspectRatio } = this.attributes;
        // `overflow` spares resvg a layer, which would crash it if nothing in it were in the picture
        const attributes = { ...this.boxSize, viewBox, preserveAspectRatio, overflow: 'visible' };
        return `<svg${formatAttributes(attributes)}>${elements}</svg>`;
    }

    /** Draws elements in an area of `area` (by default, the content box), `pixels` big. If the rasterizer
     *  is not loaded, loads it, returns undefined, and paints again later. */
    private rasterize(elements: string, pixels: PixelSize, area = this.boxSize, isCrisp = false): Uint8Array | undefined {
        if (!isRasterizerLoaded() && !this.isLoading) {
            this.isLoading = true;
            void loadRasterizer().then(() => {
                this.invalidate();
                this.surface.getOwner()?.scheduleFrame();
            });
        }
        return rasterize(`<svg xmlns="http://www.w3.org/2000/svg" width="${pixels.width}" height="${pixels.height}" `
            + `viewBox="0 0 ${area.width} ${area.height}" preserveAspectRatio="none"`
            + `${isCrisp ? ' shape-rendering="crispEdges"' : ''}>${elements}</svg>`);
    }

    /** Finds the color of a paint. The rasterizer knows those that the head cannot parse: names of
     *  colors, and gradients, of which this gets the color in the middle. */
    private findColor(paint: string): number | undefined {
        const color = toColor(paint);
        if (color !== undefined)
            return color;
        const size = { width: 1, height: 1 };
        const pixel = this.rasterize(
            `${definePaints(this.surface)}<rect width="1" height="1" fill="${escapeXml(paint)}"/>`, size, size);
        const opacity = (pixel?.[3] ?? 0) / 255;
        return pixel && opacity > 0 ? packColor(pixel[0] / opacity, pixel[1] / opacity, pixel[2] / opacity, opacity)
            : undefined;
    }
}

/** The size of the square around a point that `findShapes` magnifies, as a part of the drawing's width. */
const QueriedPart = 1 / 5000;

/** The column and row of each pixel of a cell in the hit picture, from the center outward. */
const pixelsByDistance = Array.from({ length: HitPixels.width * HitPixels.height },
                                    (_, i) => [i % HitPixels.width, Math.floor(i / HitPixels.width)] as const)
    .sort((a, b) => getDistanceToCenter(a) - getDistanceToCenter(b));

function getDistanceToCenter([x, y]: readonly [number, number]): number {
    return Math.hypot(x - (HitPixels.width >> 1), y - (HitPixels.height >> 1));
}

/** Which shape shows at each pixel. */
class HitPicture {
    /** The area where each shape shows, in layout pixels in the content box. */
    readonly areas: (Bounds | undefined)[] = [];

    /** The color of `shapes[i]` in `pixels` is i + 1. */
    constructor(readonly shapes: readonly Shape[], private readonly pixels: Uint8Array, private readonly width: number) {
        const height = pixels.length / 4 / width;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = this.getIndex(x, y), left = x * HitPixelSize, top = y * HitPixelSize;
                if (i >= 0) {
                    const area = this.areas[i] ??= { x: left, y: top, width: 0, height: 0 };
                    area.width = Math.max(area.x + area.width, left + HitPixelSize) - Math.min(area.x, left);
                    area.x = Math.min(area.x, left);
                    area.height = top + HitPixelSize - area.y;
                }
            }
        }
    }

    getShape(x: number, y: number): Shape | undefined {
        return x >= 0 && x < this.width ? this.shapes[this.getIndex(x, y)] : undefined;
    }

    private getIndex(x: number, y: number): number {
        const at = (y * this.width + x) * 4, { pixels } = this;
        return (pixels[at] << 16 | pixels[at + 1] << 8 | pixels[at + 2]) - 1;
    }
}

type Candidate = Pick<Shape, 'type' | 'id'>;

function matches({ type, id }: Candidate, options?: HitTestOptions): boolean {
    return !!type && (!!id || options?.includeUnnamed !== false);
}

function toHit({ type, id }: Candidate): DrawingHit {
    return id === undefined ? { type: type! } : { type: type!, id };
}

/** Gets the `s.Text` around an `s.TSpan`, or the node itself. */
function getText(node: HostNode): HostNode {
    return node.props.svg!.tag === 'tspan' ? getText(node.parent!) : node;
}

/** Whether a shape, or a group that it is in, takes pointer events. */
function isPointerTarget(node: HostNode | undefined): boolean {
    return node?.type === 'shape' && (!!node.props.pointerTarget || isPointerTarget(node.parent));
}

/** Whether any shape in a node takes pointer events. */
function hasPointerTarget(node: HostNode): boolean {
    return node.children.some(child => child.props.pointerTarget || hasPointerTarget(child));
}
