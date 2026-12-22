export interface Size {
    width: number;
    height: number;
}

/** The numbers of windows in each row, for the ways to arrange five. */
const arrangements = [[5], [3, 2], [2, 3], [2, 1, 2], [2, 2, 1], [1, 1, 1, 1, 1]];

/** Finds the arrangement in which the windows cover each other the least. */
export function placeWindows(area: Size, sizes: readonly Size[]): { x: number; y: number }[] {
    const layouts = sizes.length === 5 ? arrangements.map(arrange) : [];
    return layouts.sort((a, b) => getOverlap(a) - getOverlap(b))[0] ?? [];

    function arrange(rows: number[]) {
        let first = 0;
        return rows.flatMap((count, row) => {
            const windows = sizes.slice(first, first += count);
            const freeWidth = area.width - Math.max(...windows.map(({ width }) => width));
            return windows.map(({ height }, i) => ({
                x: Math.max(0, count > 1 ? freeWidth * i / (count - 1) : freeWidth / 2),
                y: Math.max(0, rows.length > 1 ? (area.height - height) * row / (rows.length - 1) : (area.height - height) / 2),
            }));
        });
    }

    function getOverlap(places: { x: number; y: number }[]) {
        let overlap = 0;
        places.forEach((a, i) => places.slice(0, i).forEach((b, j) => {
            const width = Math.min(a.x + sizes[i].width, b.x + sizes[j].width) - Math.max(a.x, b.x);
            const height = Math.min(a.y + sizes[i].height, b.y + sizes[j].height) - Math.max(a.y, b.y);
            overlap += Math.max(0, width) * Math.max(0, height);
        }));
        return overlap;
    }
}
