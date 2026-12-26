/** Lists the names of the states that are true, e.g. `['pressed']` for `{ pressed: true }`. */
export function getStates(states: Record<string, boolean | undefined>): string[] {
    return Object.keys(states).filter(name => states[name]);
}
