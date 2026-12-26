/** Joins class names, skipping empty ones. */
export function joinClasses(...names: Array<string | false | null | undefined>): string {
    return names.filter(Boolean).join(' ');
}
