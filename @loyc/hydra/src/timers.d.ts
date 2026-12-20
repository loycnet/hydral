// Timer functions that browsers, Node and React Native all provide. The core's tsconfig omits the
// "dom" library (so that it cannot use browser APIs by accident), which also declares these.
declare function setTimeout(handler: () => void, timeout?: number): unknown;
declare function clearTimeout(id: unknown): void;
