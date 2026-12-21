/** Makes an editor's `value` and `preview` props, which log their calls in `log` in order:
 *  `['set', value]` for `value.set`, and `[value, isBeingSet]` for `preview`. */
export function logEdits<T>(initial: T) {
    const log: unknown[][] = [];
    let current = initial;
    return {
        log,
        value: {
            get: () => current,
            set(value: T) {
                log.push(['set', value]);
                current = value;
            },
        },
        preview(value: T, isBeingSet: boolean) {
            log.push([value, isBeingSet]);
        },
    };
}
