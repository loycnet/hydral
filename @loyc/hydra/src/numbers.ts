import { t } from './translation.js';

/** Parses a number that a user typed, using the separators of `locale` (the browser's locale
 *  by default). It accepts spaces, apostrophes and underscores between digits, the Unicode minus
 *  sign, and a "." decimal point even where the locale uses ",", unless "." groups digits there.
 *  Group separators must separate groups of three digits, so that ambiguous text such as "1,5" in
 *  English is refused rather than guessed. Returns undefined for blank text, or an Error. */
export function parseTypedNumber(text: string, locale?: string): number | Error | undefined {
    let s = text.trim().replace(/[−﹣－]/g, '-').replace(/[\s'’_]/g, '');
    if (s === '')
        return undefined;
    const { group, decimal } = getSeparators(locale);
    if (group && s.includes(group)) {
        const [integerPart, ...fraction] = s.split(decimal);
        const groups = integerPart.replace(/^[-+]/, '').split(group);
        if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some(digits => !/^\d{3}$/.test(digits))
            || fraction.some(part => part.includes(group)))
            return new Error(t('Use "{decimal}" before decimals, and "{group}" only between groups of three digits',
                                 { decimal, group }));
        s = s.split(group).join('');
    }
    if (decimal !== '.')
        s = s.replace(decimal, '.');
    return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : new Error(t('This is not a number'));
}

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

const separatorCache = new Map<string, { group: string; decimal: string }>();

function getSeparators(locale: string | undefined): { group: string; decimal: string } {
    const key = locale ?? '';
    let separators = separatorCache.get(key);
    if (!separators) {
        const { group, decimal } = readSeparators(new Intl.NumberFormat(locale));
        separators = { group: group.replace(/[\s'’]/g, ''), decimal };
        separatorCache.set(key, separators);
    }
    return separators;
}

/** Reads the group and decimal separators that a number format uses. Hermes (the JavaScript engine
 *  of React Native) may lack `formatToParts`, so then they are read from a formatted number. */
function readSeparators(format: Intl.NumberFormat): { group: string; decimal: string } {
    if (typeof format.formatToParts === 'function') {
        const parts = format.formatToParts(12345.6);
        return { group: parts.find(part => part.type === 'group')?.value ?? '',
                 decimal: parts.find(part => part.type === 'decimal')?.value ?? '.' };
    } else {
        // In "12,345.6", the text between "12" and "345" groups digits, and the text before "6"
        // is the decimal separator; a locale that does not group digits gives "12345.6"
        const formatted = format.format(12345.6).replace(/\p{Decimal_Number}/gu, '0');
        const [, group = '', decimal = '.'] = /^\D*\d+?(\D*)\d{3}(\D+)\d/.exec(formatted) ?? [];
        return { group, decimal };
    }
}
