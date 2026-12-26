import type { HeadName } from '../heads';

/** A part of the homepage that is slow to load: the panel's first head, the 3D scene, or the form in
 *  one of the heads. */
export type HomePart = 'panel' | 'hydra' | HeadName;

/** How long a part can keep the others waiting. */
const maxMilliseconds = 10_000;

/** Lets the homepage's parts load one at a time, the most important first, since they would slow
 *  each other down: they keep the processor busy for longer than the network. */
export class LoadQueue {
    /** The parts that others may have to wait for. A part is `expected` until it asks for its turn or
     *  is skipped. */
    private readonly parts = new Map<HomePart, 'expected' | 'skipped' | 'waiting' | 'loading'>();
    private readonly starts = new Map<HomePart, () => void>();
    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor(order: readonly HomePart[]) {
        for (const part of order)
            this.parts.set(part, 'expected');
    }

    /** Waits until no other part is loading and the parts before this one have loaded or been skipped.
     *  Then the caller loads the part and calls `finish`. A part that had its turn does not wait. */
    waitForTurn(part: HomePart): Promise<void> {
        const state = this.parts.get(part);
        if (state === undefined || state === 'loading')
            return Promise.resolve();
        return new Promise(resolve => {
            this.parts.set(part, 'waiting');
            this.starts.set(part, resolve);
            this.startNext();
        });
    }

    /** Says that a part is out of view, so that others need not wait for it. It can still ask for a
     *  turn later. */
    skip(part: HomePart): void {
        if (this.parts.get(part) === 'expected') {
            this.parts.set(part, 'skipped');
            this.startNext();
        }
    }

    /** Says that a part has loaded, or failed to, or that others need not wait for it any longer. */
    finish(part: HomePart): void {
        const wasLoading = this.parts.get(part) === 'loading';
        if (this.parts.delete(part)) {
            if (wasLoading)
                clearTimeout(this.timer);
            this.starts.get(part)?.(); // in case it still waits
            // Let the browser paint the part before the next one keeps it busy
            requestAnimationFrame(() => setTimeout(() => this.startNext()));
        }
    }

    /** Whether no part is loading or about to. */
    isIdle(): boolean {
        return [...this.parts.values()].every(state => state === 'skipped');
    }

    private startNext(): void {
        const states = [...this.parts];
        if (!states.some(([, state]) => state === 'loading')) {
            const next = states.find(([, state]) => state !== 'skipped');
            if (next?.[1] === 'waiting') {
                const [part] = next;
                this.parts.set(part, 'loading');
                this.timer = setTimeout(() => this.finish(part), maxMilliseconds);
                this.starts.get(part)?.();
            }
        }
    }
}
