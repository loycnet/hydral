import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

import styles from './HydraDrawing.module.css';
import { maxHeads, type HydraState, type Mood } from './hydraState';
import { drawRibbon, getEdges, sampleBezier, sampleSpline, toPath, type Point } from './ribbons';

const shoulder: Point = { x: 320, y: 425 };
const bulbColors = ['#ffd34d', '#ff5d5d', '#5fd38a', '#62b6ff', '#ff9de2'];

/** Draws the hydra of the homepage's form, as on a Greek vase: a figure in one color with incised
 *  lines. Its heads look at the pointer. In the Christmas variant they wear hats and lights. */
export function HydraDrawing({ name, heads, mood, fire }: HydraState): ReactNode {
    const svg = useRef<SVGSVGElement>(null);
    const count = Math.max(1, Math.min(maxHeads, Math.round(heads)));
    useLookAtPointer(svg, mood !== 'Sleepy');
    const label = `${name || 'A hydra'} with ${count} head${count === 1 ? '' : 's'}, ${mood.toLowerCase()}`
        + (fire ? ' and breathing fire' : '');
    // From the outside in, so that the middle necks cover the others
    const order = Array.from({ length: count }, (_, i) => i)
        .sort((a, b) => Math.abs(getTurn(b, count)) - Math.abs(getTurn(a, count)));
    return (
        <svg ref={svg} className={styles.drawing} viewBox="0 34 640 566" role="img" aria-label={label}
             data-mood={mood} data-fire={fire}>
            <Tail/>
            {order.map(i => <Neck key={i} index={i} count={count} mood={mood}/>)}
            <Body/>
        </svg>
    );
}

/** One head, for the top edge of a window. */
export function PerchedHead({ isMirrored }: { isMirrored?: boolean }): ReactNode {
    const points = sampleBezier({ x: 26, y: 78 }, { x: 8, y: 52 }, { x: 44, y: 50 }, { x: 34, y: 30 }, 12);
    return (
        <svg className={styles.perched} viewBox="0 0 96 70" aria-hidden
             style={isMirrored ? { transform: 'scaleX(-1)' } : undefined}>
            <path className={styles.figure} d={drawRibbon(points, t => 13 - 3 * t)}/>
            <g transform="translate(34 30)"><Head/></g>
        </svg>
    );
}

/** Where head `i` leans: -1 is far left and 1 is far right. */
function getTurn(i: number, count: number): number {
    return count === 1 ? 0.12 : -1 + 2 * i / (count - 1);
}

function Neck({ index, count, mood }: { index: number; count: number; mood: Mood }): ReactNode {
    const turn = getTurn(index, count);
    const angle = turn * (count < 4 ? 0.65 : 1.22), side = turn < 0 ? -1 : 1;
    // Alternate necks are shorter, so that many heads have room
    const length = (index % 2 ? 268 : 322) - 26 * Math.abs(turn) - (mood === 'Sleepy' ? 40 : 0);
    const end = { x: shoulder.x + Math.sin(angle) * length * 0.86, y: shoulder.y - Math.cos(angle) * length };
    const start = { x: shoulder.x + turn * 34, y: shoulder.y + 34 };
    const points = sampleBezier(start,
        { x: start.x + side * 64 * (0.4 + Math.abs(turn)), y: start.y - length * 0.42 },
        { x: end.x - side * 78, y: end.y + length * 0.3 },
        end, 28);
    const getHalfWidth = (t: number) => 23 - 11 * t;
    const { left, right } = getEdges(points, getHalfWidth);
    // The belly is on the outside of the S, below the jaw
    const belly = getEdges(points, t => getHalfWidth(t) * 0.35)[side < 0 ? 'left' : 'right'];
    const bellyEdge = side < 0 ? left : right;
    const scales = belly.slice(3, -3).map((point, i) => toPath([point, bellyEdge[i + 3]])).join('');
    return (
        <g className={styles.neck} style={{ '--sway': `${5 + index * 0.9}s`, '--delay': `${-index * 1.7}s` } as CSSProperties}>
            <AnimatedPath className={styles.figure} d={drawRibbon(points, getHalfWidth)}/>
            <AnimatedPath className={styles.incised} d={toPath(belly.slice(2, -1)) + scales}/>
            <Lights points={points} getHalfWidth={getHalfWidth} first={index}/>
            <g className={styles.place} style={{ transform: `translate(${end.x}px, ${end.y}px)` }}>
                <g transform={side < 0 ? 'scale(-1 1)' : undefined}>
                    <g className={styles.gaze} data-gaze={side}><Head/></g>
                </g>
            </g>
        </g>
    );
}

/** A path whose shape moves to its new one where the browser can animate `d`. */
function AnimatedPath({ d, className }: { d: string; className: string }): ReactNode {
    return <path d={d} className={`${className} ${styles.moving}`} style={{ d: `path("${d}")` } as CSSProperties}/>;
}

/** A head that faces right, with the end of its neck at the origin. */
function Head(): ReactNode {
    return (
        <>
            <g className={styles.flames}>
                <path className={styles.flame} d="M50 4C70-16 88 0 108-14C102 0 122 0 136 4C120 8 124 18 106 18C92 28 72 18 50 6Z"/>
                <path className={styles.flameCore} d="M52 4C68-4 78 4 94-2C92 4 100 6 106 6C94 10 84 14 72 11C64 10 58 8 52 5Z"/>
            </g>
            <path className={styles.crest} d="M-6-14L-28-28L-15-8L-34-9L-17 4L-32 11L-12 13Z"/>
            <g className={styles.jaw}>
                <path className={styles.tongue} d="M20 5C34 6 42 3 52 8M46 5.5C52 4 55 1 58-1"/>
                <path className={styles.figure} d="M2 0L20 5C30 8 38 7 45 9C46 13 42 16 36 16C24 20 8 18-6 13Z"/>
                <path className={styles.tooth} d="M37 8.5L39.5 3L42 9Z"/>
            </g>
            <path className={styles.figure} d="M-13 12C-20 0-14-16 2-20C8-26 16-25 20-19C32-17 40-15 46-14C52-17 57-13 55-7C55-3 52 0 47 0L22 2C14 6 6 14-13 12Z"/>
            <path className={styles.tooth} d="M41 0L43.5 6L46 0ZM32 1L34 5.5L36.5 .6Z"/>
            <path className={styles.eye} d="M6-9C10-15 18-15 22-9C17-5 10-5 6-9Z"/>
            <circle className={styles.pupil} cx="15" cy="-9.6" r="2.6"/>
            <path className={styles.closedEye} d="M6-10C10-5 18-5 22-10"/>
            <path className={styles.incisedHead} d="M22 2C16 2 12-1 10-4M49-9.5h.1M-8 4C-4 2-3-3-5-7"/>
            <g className={styles.hat}>
                <path className={styles.hatCloth} d="M-13-17C-11-38 0-50 17-52C12-46 12-40 15-34C18-30 19-26 19-21C8-25-4-23-13-17Z"/>
                <path className={styles.hatFur} d="M-18-15C-8-24 8-28 21-24C25-23 25-16 21-16C8-19-4-16-13-9C-18-8-21-12-18-15Z"/>
                <circle className={styles.hatFur} cx="19" cy="-52" r="6.5"/>
            </g>
        </>
    );
}

/** A string of lights that winds around a neck. */
function Lights({ points, getHalfWidth, first }: {
    points: Point[]; getHalfWidth(t: number): number; first: number;
}): ReactNode {
    const { left, right } = getEdges(points, t => getHalfWidth(t) * 0.92);
    const turns = Array.from({ length: 7 }, (_, i) => 5 + 3 * i);
    const bulbs = turns.map((at, i) => (i % 2 ? left : right)[at]);
    return (
        <g className={styles.lights}>
            <path d={toPath(sampleSpline(bulbs, 5))}/>
            {bulbs.map(({ x, y }, i) => (
                <circle key={i} cx={x} cy={y} r="5" fill={bulbColors[(i + first) % bulbColors.length]}
                        style={{ animationDelay: `${-((i * 7 + first * 3) % 10) * 0.32}s` }}/>
            ))}
        </g>
    );
}

const tail = sampleSpline([
    { x: 300, y: 500 }, { x: 420, y: 566 }, { x: 520, y: 520 }, { x: 556, y: 440 }, { x: 610, y: 420 },
    { x: 618, y: 474 }, { x: 582, y: 482 },
], 12);
const tailShape = drawRibbon(tail, t => 46 * (1 - t) ** 1.2 + 2);
const tailBands = (() => {
    const { left, right } = getEdges(tail, t => 46 * (1 - t) ** 1.2 + 2);
    return left.map((point, i) => i > 12 && i % 3 === 0 && i < 62 ? toPath([point, right[i]]) : '').join('');
})();

function Tail(): ReactNode {
    return <><path className={styles.figure} d={tailShape}/><path className={styles.incised} d={tailBands}/></>;
}

/** The body and the feet, whose details are incised. */
function Body(): ReactNode {
    return (
        <>
            <path className={styles.figure} d="M176 588C170 578 180 570 194 571L236 556L262 572C262 584 252 590 236 590Z"/>
            <path className={styles.figure} d="M356 588C350 578 360 570 374 571L416 556L442 572C442 584 432 590 416 590Z"/>
            <path className={styles.figure} d="M244 470C246 428 286 410 322 412C366 412 398 436 402 476C410 520 424 540 424 560C400 588 366 590 318 590C268 590 216 586 214 552C214 526 240 512 244 470Z"/>
            <path className={styles.incised} d="M282 458C268 496 262 536 274 588M358 458C376 496 382 536 370 588M272 490H372M266 514H377M264 538H379M266 562H376M424 560C410 542 398 540 384 542M214 552C228 540 244 540 258 546M190 588v-9M206 589v-10M222 590v-10M370 588v-9M386 589v-10M402 590v-10"/>
            <path className={styles.scarf} d="M248 452C290 474 356 474 398 452L402 478C356 500 290 500 243 478ZM300 484L326 488L318 556L286 550Z"/>
            <path className={styles.scarfLines} d="M262 460v25M288 468v24M356 468v24M382 460v25M298 508l25 4M294 530l26 4"/>
        </>
    );
}

/** Turns each head toward the pointer, by at most 20 degrees. */
function useLookAtPointer(svg: { current: SVGSVGElement | null }, isAwake: boolean) {
    useEffect(() => {
        let frame = 0;
        if (isAwake && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            addEventListener('pointermove', onMove, { passive: true });
            return () => {
                cancelAnimationFrame(frame);
                removeEventListener('pointermove', onMove);
                forEachHead(head => head.style.rotate = '');
            };
        }

        function onMove({ clientX, clientY }: PointerEvent) {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                // Measures all of the heads before turning any, so the browser lays out once
                const turns: [SVGGElement, number][] = [];
                forEachHead(head => {
                    const box = head.parentElement!.getBoundingClientRect();
                    const across = (clientX - box.left - box.width / 2) * Number(head.dataset.gaze);
                    const angle = Math.atan2(clientY - box.top - box.height / 2, Math.max(across, 120)) * 180 / Math.PI;
                    turns.push([head, Math.max(-20, Math.min(20, angle * 0.6))]);
                });
                for (const [head, turn] of turns)
                    head.style.rotate = `${turn}deg`;
            });
        }

        function forEachHead(action: (head: SVGGElement) => void) {
            svg.current?.querySelectorAll<SVGGElement>('[data-gaze]').forEach(action);
        }
    }, [svg, isAwake]);
}
