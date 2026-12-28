import { getTransitionsEnd, getTransitionValues, startTransitions, type RunningTransition } from '@loyc/hydral/css';

import type { HostNode, HostStyle } from './nodes.js';
import { refreshStyle } from './styles.js';

/** The time between frames, in milliseconds. It is long, since a frame may cross a network (SSH). */
const frameTime = 60;

/** Runs the transitions of the host nodes of one terminal, by changing the styles that the nodes
 *  show (`HostNode.style`), without React. */
export class TransitionRunner {
    private readonly nodes = new Map<HostNode, readonly RunningTransition[]>();
    private timer: ReturnType<typeof setTimeout> | undefined;

    /** `onFrame` is called after nodes' styles change, to lay out and paint them. */
    constructor(private readonly onFrame: () => void) {}

    /** Starts the transitions that a change of a node's style from `oldStyle` calls for. */
    onStyleChanged(node: HostNode, oldStyle: HostStyle): void {
        const now = Date.now();
        this.show(node, startTransitions(oldStyle, node.props.style ?? {}, this.nodes.get(node) ?? [], now), now);
        if (this.nodes.size)
            this.timer ??= setTimeout(this.onTick, frameTime);
    }

    /** Ends all transitions, for when the session exits. */
    stop(): void {
        clearTimeout(this.timer);
        this.nodes.clear();
    }

    private readonly onTick = () => {
        const now = Date.now();
        for (const [node, running] of this.nodes) {
            if (node.getOwner()) {
                this.show(node, now < getTransitionsEnd(running) ? running : [], now);
                refreshStyle(node);
            } else {
                this.nodes.delete(node);
            }
        }
        this.timer = this.nodes.size ? setTimeout(this.onTick, frameTime) : undefined;
        this.onFrame();
    };

    private show(node: HostNode, running: readonly RunningTransition[], now: number): void {
        if (running.length) {
            this.nodes.set(node, running);
            node.transitionStyle = { ...node.props.style, ...getTransitionValues(running, now) };
        } else {
            this.nodes.delete(node);
            node.transitionStyle = undefined;
        }
    }
}
