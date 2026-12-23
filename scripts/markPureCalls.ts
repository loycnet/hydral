/** Marks the calls in a module of JavaScript or TypeScript that define widgets and contexts as free
 *  of side effects, so that bundlers can drop those that an app does not use. Without the marks,
 *  using one widget of a module would bundle all of its widgets, and whatever those use. */
export function markPureCalls(code: string): string {
    return code.replace(/ = (?=(reactive|reactiveWithRef|createContext)[(<])/g, ' = /* @__PURE__ */ ');
}
