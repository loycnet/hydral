export interface Size {
    width: number;
    height: number;
}
interface Place {
    x: number;
    y: number;
}

/** The numbers of windows in each row, for the ways to arrange five, the best-looking first. */
const arrangements = [[3, 2], [2, 3], [5], [2, 1, 2], [2, 2, 1], [1, 1, 1, 1, 1]];
/** The most room between two windows, so that they stay together in a big area. */
const maxGap = 40;

/** Places the windows in the arrangement in which they cover each other the least, and if several
 *  are as good, in the best-looking one: three over two. */
export function placeWindows(area: Size, sizes: readonly Size[]): Place[] {
    const width = Math.max(...sizes.map(size => size.width));
    const layouts = sizes.length === 5 ? arrangements.map(arrange) : [];
    return layouts.sort((a, b) => getOverlap(a) - getOverlap(b))[0] ?? [];

    /** Puts the windows in rows. If the rows fit in the area, they are close together, each centered
     *  below the widest one; otherwise the windows spread out over the whole area. */
    function arrange(rows: number[]): Place[] {
        const widest = Math.max(...rows);
        let first = 0;
        const windows = rows.map(count => sizes.slice(first, first += count));
        const heights = windows.map(row => Math.max(...row.map(size => size.height)));
        const gapX = getGap(area.width, widest * width, widest), gapY = getGap(area.height, sum(heights), rows.length);
        const fits = gapX >= 0 && gapY >= 0;
        return windows.flatMap((row, r) => row.map(({ height }, i) => ({
            x: fits && widest > 1 ? (i + (widest - row.length) / 2) * (width + gapX)
                : spread(area.width - width, i, row.length),
            y: fits && rows.length > 1 ? sum(heights.slice(0, r)) + r * gapY
                : spread(area.height - height, r, rows.length),
        })));
    }

    function getOverlap(places: Place[]) {
        let overlap = 0;
        places.forEach((a, i) => places.slice(0, i).forEach((b, j) => {
            const width = Math.min(a.x + sizes[i].width, b.x + sizes[j].width) - Math.max(a.x, b.x);
            const height = Math.min(a.y + sizes[i].height, b.y + sizes[j].height) - Math.max(a.y, b.y);
            overlap += Math.max(0, width) * Math.max(0, height);
        }));
        return overlap;
    }
}

/** Gets the room to leave between `count` windows (or rows) that take up `used` pixels of
 *  `available`, which is negative if they do not fit. */
function getGap(available: number, used: number, count: number): number {
    return Math.min(maxGap, (available - used) / Math.max(1, count - 1));
}

/** Gets where the window (or row) at `index` of `count` starts, if they spread out evenly so that the
 *  last starts at `free`. A single one is in the middle. */
function spread(free: number, index: number, count: number): number {
    return Math.max(0, count > 1 ? free * index / (count - 1) : free / 2);
}

function sum(numbers: number[]): number {
    return numbers.reduce((total, n) => total + n, 0);
}
