import type { CSSProperties, ReactNode } from 'react';

import styles from './home.module.css';

/** A strip of ornament: a Greek key, or a knitted pattern in the Christmas variant. */
export function Band(): ReactNode {
    return <div className={styles.band} style={{ '--key': key, '--knit': knit } as CSSProperties} aria-hidden/>;
}

const key = makeImage(32, 32, `<path fill="none" stroke="#000" stroke-width="3"
    d="M0 1.5H32M0 30.5H32M0 25H26V7H6V19H20V13H12M26 25H32"/>`);

const knit = makeKnitting([
    '#...#...#...#...#...#...',
    '........................',
    '.....#...........#......',
    '..#..#..#.......###.....',
    '...#.#.#.......#####....',
    '....###..........#......',
    '..#######.......###.....',
    '....###........#####....',
    '...#.#.#......#######...',
    '..#..#..#........#......',
    '.....#...........#......',
    '........................',
    '..#...#...#...#...#...#.',
]);

/** Draws each # of `rows` as a V-shaped stitch. */
function makeKnitting(rows: string[]): string {
    const stitches = rows.flatMap((row, y) => [...row].map((pixel, x) =>
        pixel === '#' ? `M${x * 6} ${y * 5}l3 3l3-3v4l-3 3l-3-3z` : ''));
    return makeImage(rows[0].length * 6, rows.length * 5 + 2, `<path d="${stitches.join('')}"/>`);
}

function makeImage(width: number, height: number, content: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' '))}")`;
}
