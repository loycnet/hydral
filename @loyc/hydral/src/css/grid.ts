import { parseLength, parseNumber, splitTopLevel, type LengthContext } from './values.js';

// Grid columns (`gridTemplateColumns`), for heads that lay out grids themselves, and for heads
// that compile to CSS. The syntax is a subset of CSS's, chosen to keep what makes tables easy and
// drop what tends to go wrong: lengths (px, em, rem, %...), `Nfr`, `auto`, `minmax(min, max)` and
// `repeat(count, columns)`, but no named lines, `auto-fill` or `auto-fit`. Unlike in CSS, `1fr`
// means `minmax(0, 1fr)`: in CSS, an fr column cannot get narrower than its longest word, so one
// long URL can make a grid wider than its container.

/** One end of a column's size range: pixels, a percentage of the grid's width, a share of the
 *  space left over (`fr`, only as a maximum), or `auto`, the width of the column's content. */
export type GridTrackSize = { readonly px: number } | { readonly percent: number } | { readonly fr: number } | 'auto';

/** A column's size range, as in `minmax(min, max)`. A length L is `minmax(L, L)`, `Nfr` is
 *  `minmax(0, Nfr)` and `auto` is `minmax(auto, auto)`. */
export interface GridTrack {
    readonly min: Exclude<GridTrackSize, { readonly fr: number }>;
    readonly max: GridTrackSize;
}

/** Parses `gridTemplateColumns`, e.g. `'120px repeat(2, 1fr) auto'`, resolving em, rem and
 *  viewport units. Returns undefined for `none` or for a value outside the supported syntax. */
export function parseGridColumns(text: string, context: LengthContext): GridTrack[] | undefined {
    const tracks: GridTrack[] = [];
    for (const token of splitTopLevel(text.trim(), ' ')) {
        const repeat = /^repeat\((.*)\)$/i.exec(token), minmax = /^minmax\((.*)\)$/i.exec(token);
        if (repeat) {
            const [countText, columns, extra] = splitTopLevel(repeat[1], ',');
            const count = parseNumber(countText), repeated = parseGridColumns(columns ?? '', context);
            if (count === undefined || !Number.isInteger(count) || count < 1 || !repeated || extra !== undefined)
                return undefined;
            for (let i = 0; i < count; i++)
                tracks.push(...repeated);
        } else if (minmax) {
            const args = splitTopLevel(minmax[1], ',');
            const [min, max] = args.map(parseSize);
            if (args.length !== 2 || !min || !max || isFr(min))
                return undefined;
            tracks.push({ min, max });
        } else {
            const size = parseSize(token);
            if (!size)
                return undefined;
            tracks.push(isFr(size) ? { min: { px: 0 }, max: size } : { min: size, max: size });
        }
    }
    return tracks.length ? tracks : undefined;

    function parseSize(text: string): GridTrackSize | undefined {
        const lower = text.trim().toLowerCase(), fr = /^(.*)fr$/.exec(lower);
        const length = fr || lower === 'auto' ? undefined : parseLength(lower, context);
        const frCount = fr ? parseNumber(fr[1]) : undefined;
        return lower === 'auto' ? 'auto'
            : frCount !== undefined ? (frCount >= 0 ? { fr: frCount } : undefined)
            : typeof length === 'number' ? (length >= 0 ? { px: length } : undefined)
            : typeof length === 'string' && parseFloat(length) >= 0 ? { percent: parseFloat(length) } : undefined;
    }
}

/** Converts `gridTemplateColumns` to CSS, in which `1fr` must be written `minmax(0, 1fr)`. */
export function toCssGridColumns(text: string): string {
    return splitTopLevel(text.trim(), ' ').map(token => {
        const repeat = /^repeat\((.*)\)$/i.exec(token);
        if (repeat) {
            const [count, columns] = splitTopLevel(repeat[1], ',');
            return `repeat(${count}, ${toCssGridColumns(columns ?? '')})`;
        }
        return /fr$/i.test(token) && (parseNumber(token.slice(0, -2)) ?? -1) >= 0 ? `minmax(0, ${token})` : token;
    }).join(' ');
}

/** Gets the number of columns that a cell's `gridColumn` (`'span 2'`) says it spans: 1 unless it
 *  is a span of a positive whole number. */
export function getGridSpan(gridColumn: unknown): number {
    const span = typeof gridColumn === 'string' ? /^\s*span\s+(\d+)\s*$/i.exec(gridColumn) : null;
    return span && Number(span[1]) > 0 ? Number(span[1]) : 1;
}

/** The measured width of a cell's content, and the columns it occupies. */
export interface MeasuredGridCell {
    readonly column: number;
    readonly span: number;
    readonly width: number;
}

/** Gets the width of each column's content, for `computeGridColumns`, from measured cells, as
 *  CSS grids do: cells that span one column first, then each wider cell (narrowest first) adds
 *  what the columns it spans lack, beyond their minimums, in equal shares to those of them that
 *  have `auto` in their size. As in CSS, a cell that spans an `fr` column adds nothing, since the
 *  `fr` column takes the space it needs. `width` is the grid's, for percentages. */
export function getGridContentWidths(cells: readonly MeasuredGridCell[], tracks: readonly GridTrack[],
                                     width: number, gap: number): number[] {
    const widths = tracks.map(track => track.min === 'auto' ? 0 : resolveTrackSize(track.min, width));
    for (const cell of [...cells].sort((a, b) => a.span - b.span)) {
        const columns = widths.map((_, i) => i).slice(cell.column, cell.column + cell.span);
        if (cell.span > 1 && columns.some(i => isFr(tracks[i].max)))
            continue;
        const lack = cell.width - gap * (columns.length - 1) - columns.reduce((sum, i) => sum + widths[i], 0);
        const growing = columns.filter(i => tracks[i].min === 'auto' || tracks[i].max === 'auto');
        for (const i of growing)
            widths[i] += Math.max(0, lack) / growing.length;
    }
    return widths;
}

/** Computes the widths of a grid's columns, much as a browser sizes CSS grid columns:
 *
 *  1. Each column starts at its minimum (0 for `auto`), and those without an `fr` grow equally,
 *     each up to its maximum (for `auto`, `contentWidths[i]`, the width of its widest content),
 *     while space is left. So when space is short, narrow columns keep their content's width and
 *     wide ones share the rest, wrapping their text.
 *  2. `fr` columns share the space still left in proportion to their `fr`, without shrinking
 *     below their minimums. If the `fr`s add up to less than 1, part of the space stays empty.
 *  3. `auto` columns share any space still left equally, including space that fractional `fr`
 *     columns leave unused.
 *
 *  Unlike in a browser, an `auto` minimum is 0 rather than the width of the longest word.
 *  `width` is the width of the grid's content, from which percentages are taken; `gap` goes
 *  between columns. Columns whose minimums add up to more than the width overflow it. */
export function computeGridColumns(tracks: readonly GridTrack[], width: number, gap: number,
                                   contentWidths: readonly number[] = []): number[] {
    const space = width - gap * Math.max(0, tracks.length - 1);
    const sizes = tracks.map(track => track.min === 'auto' ? 0 : resolve(track.min));
    const limits = tracks.map((track, i) => track.max === 'auto' ? Math.max(sizes[i], contentWidths[i] ?? 0)
        : isFr(track.max) ? Infinity : Math.max(sizes[i], resolve(track.max)));
    const flexible = tracks.flatMap((track, i) => isFr(track.max) ? [i] : []);
    growEqually(tracks.map((_, i) => i).filter(i => !flexible.includes(i)));
    if (flexible.length)
        sizeFlexibleColumns();
    limits.fill(Infinity);
    growEqually(tracks.flatMap((track, i) => track.max === 'auto' ? [i] : []));
    return sizes;

    function resolve(size: { readonly px: number } | { readonly percent: number }): number {
        return resolveTrackSize(size, width);
    }
    function getFreeSpace() {
        return space - sizes.reduce((sum, size) => sum + size, 0);
    }
    // Grows the columns numbered in `columns` by equal amounts, each up to its limit
    function growEqually(columns: readonly number[]) {
        let free = getFreeSpace(), growing = columns.filter(i => sizes[i] < limits[i]);
        while (free > 1e-6 && growing.length) {
            const step = Math.min(free / growing.length, ...growing.map(i => limits[i] - sizes[i]));
            for (const i of growing)
                sizes[i] += step;
            free -= step * growing.length;
            growing = growing.filter(i => sizes[i] < limits[i] - 1e-6);
        }
    }
    // Finds the size of 1fr as CSS does: columns whose minimum exceeds their share keep their
    // minimum, and the others share what remains
    function sizeFlexibleColumns() {
        let shared = flexible;
        for (;;) {
            const others = sizes.reduce((sum, size, i) => sum + (shared.includes(i) ? 0 : size), 0);
            const frTotal = shared.reduce((sum, i) => sum + getFr(i), 0);
            const frSize = Math.max(0, space - others) / Math.max(1, frTotal);
            const tooSmall = shared.filter(i => getFr(i) * frSize < sizes[i]);
            if (!tooSmall.length) {
                for (const i of shared)
                    sizes[i] = getFr(i) * frSize;
                return;
            }
            shared = shared.filter(i => !tooSmall.includes(i));
        }
    }
    function getFr(i: number): number {
        const max = tracks[i].max;
        return isFr(max) ? max.fr : 0;
    }
}

function resolveTrackSize(size: { readonly px: number } | { readonly percent: number }, width: number): number {
    return 'px' in size ? size.px : size.percent * width / 100;
}

function isFr(size: GridTrackSize): size is { readonly fr: number } {
    return typeof size === 'object' && 'fr' in size;
}
