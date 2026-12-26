import { formatColorCode, parseColorCode } from '../all-purpose/colors.js';
import type { Codec } from './holders.js';

/** The codec of a color editor without a `codec`: it reads a # code (see `parseColorCode`) or a
 *  number (0xTTRRGGBB), and writes the type that it read, or a # code if the holder held neither
 *  (as when it held `noneValue`). */
export const colorCodec: Codec<unknown, number> = {
    decode: value => typeof value === 'number' ? value >>> 0
        : typeof value === 'string' ? parseColorCode(value) : undefined,
    encode: (color, oldValue) => typeof oldValue === 'number' ? color : formatColorCode(color),
};

/** Reports whether two values are equal colors: equal, or # codes or numbers of the same color,
 *  such as "#F80" and 0xFF8800. */
export function isSameColor(a: unknown, b: unknown): boolean {
    const color = colorCodec.decode(a);
    return a === b || color !== undefined && color === colorCodec.decode(b);
}

/** The codec of a DateBox without a `codec`: it reads a `Date` (at midnight UTC) or a "YYYY-MM-DD"
 *  string, and writes the type that it read, or a `Date` if the holder held neither. */
export const dateCodec: Codec<unknown, Date> = {
    // An ISO date without a time is read as midnight UTC
    decode: value => value instanceof Date ? value : typeof value === 'string' && value ? new Date(value) : undefined,
    encode: (date, oldValue) => typeof oldValue === 'string' ? date.toISOString().slice(0, 10) : date,
};

/** The codec of a TimeBox without a `codec`: a time of day is a number of milliseconds. */
export const timeCodec: Codec<unknown, number> = {
    decode: value => typeof value === 'number' ? value : undefined,
    encode: time => time,
};

/** The codec of a DateTimeBox without a `codec`: an instant is a `Date`. */
export const instantCodec: Codec<unknown, Date> = {
    decode: value => value instanceof Date ? value : undefined,
    encode: instant => instant,
};
