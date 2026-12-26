// General TypeScript utility types used by Hydral implementations.

/** Either missing value (`null | undefined`). */
export type nully = null | undefined;

/** Makes the properties in `K` optional on `T` while leaving all other properties unchanged. */
export type Optionalize<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
