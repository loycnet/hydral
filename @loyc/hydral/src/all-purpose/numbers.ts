/** Formats a number for display, rounded to `decimals` digits after the decimal point. */
export function formatNumber(n: number, options: { decimals?: number; grouping?: boolean; locale?: string } = {})
    : string {
    const decimals = options.decimals === undefined ? undefined : Math.round(options.decimals);
    const rounded = decimals === undefined ? n : roundToDecimals(n, decimals);
    return new Intl.NumberFormat(options.locale, {
        useGrouping: options.grouping ?? false,
        maximumFractionDigits: decimals === undefined ? 20 : Math.min(20, Math.max(0, decimals)),
    }).format(rounded);
}

/** Rounds to a number of digits after the decimal point, which may be negative. */
export function roundToDecimals(n: number, decimals: number): number {
    const scale = 10 ** Math.round(decimals);
    return Math.round(n * scale) / scale;
}
