// Node's setImmediate runs a callback once the current event's work is done; browsers lack it, so
// elsewhere a zero-delay timeout stands in.

/** Runs `callback` soon, after the current event's work; returns a function that cancels it. */
export function scheduleSoon(callback: () => void): () => void {
    if (typeof setImmediate === 'function') {
        const immediate = setImmediate(callback);
        return () => clearImmediate(immediate);
    }
    const timeout = setTimeout(callback, 0);
    return () => clearTimeout(timeout);
}
