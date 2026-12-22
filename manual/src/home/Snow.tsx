import { useEffect, useRef, type ReactNode } from 'react';

import styles from './home.module.css';

/** Snow that falls in front of its parent, which must be positioned. Readers who prefer reduced
 *  motion see none. */
export function Snow(): ReactNode {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const { current } = canvas, pen = current?.getContext('2d');
        if (current && pen && !matchMedia('(prefers-reduced-motion: reduce)').matches)
            return animateSnow(current, pen);
    }, []);
    return <canvas ref={canvas} className={styles.snow} aria-hidden/>;
}

interface Flake {
    /** From 0 to 1, across and down the canvas. */
    x: number;
    y: number;
    /** Its radius in pixels; larger flakes are nearer, and so faster. */
    size: number;
    phase: number;
}

/** Draws falling flakes while the canvas is on screen; returns a function that stops. */
function animateSnow(canvas: HTMLCanvasElement, pen: CanvasRenderingContext2D): () => void {
    const flakes: Flake[] = Array.from({ length: Math.min(160, Math.round(canvas.clientWidth / 9)) }, () => ({
        x: Math.random(), y: Math.random(), size: 0.8 + 2.4 * Math.random() ** 2, phase: 7 * Math.random(),
    }));
    let frame = 0, last = 0;
    const visibility = new IntersectionObserver(([{ isIntersecting }]) => {
        cancelAnimationFrame(frame);
        if (isIntersecting) {
            last = performance.now();
            frame = requestAnimationFrame(draw);
        }
    });
    const size = new ResizeObserver(() => {
        canvas.width = canvas.clientWidth * devicePixelRatio;
        canvas.height = canvas.clientHeight * devicePixelRatio;
    });
    visibility.observe(canvas);
    size.observe(canvas);
    return () => {
        cancelAnimationFrame(frame);
        visibility.disconnect();
        size.disconnect();
    };

    function draw(now: number) {
        // A tab in the background gets no frames, so its first step would be long
        const seconds = Math.min(0.1, (now - last) / 1000), { width, height } = canvas;
        last = now;
        pen.clearRect(0, 0, width, height);
        pen.fillStyle = '#ffffff';
        pen.globalAlpha = 0.8;
        pen.beginPath();
        for (const flake of flakes) {
            flake.y += seconds * (14 + 16 * flake.size) / canvas.clientHeight;
            if (flake.y > 1.01) {
                flake.y = -0.01;
                flake.x = Math.random();
            }
            const x = flake.x * width + Math.sin(now / 1700 + flake.phase) * 9 * flake.size * devicePixelRatio;
            const y = flake.y * height;
            pen.moveTo(x, y);
            pen.arc(x, y, flake.size * devicePixelRatio, 0, 7);
        }
        pen.fill();
        frame = requestAnimationFrame(draw);
    }
}
