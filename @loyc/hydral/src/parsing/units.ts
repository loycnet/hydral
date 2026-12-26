import type { Holder } from '../holders/holders.js';
import { formatNumber, roundToDecimals } from './numbers.js';

export interface UnitOptions {
    /** Text shown before numbers, e.g. `'$'`. */
    prefix?: string;
    /** Added after multiplying by the factor: `display = base * factor + offset`. */
    offset?: number;
    /** Digits after the decimal point that displayed numbers are rounded to. It can be
     *  fractional or negative: it is rounded when applied, and `over()` and `times()` adjust it
     *  so that derived units show a similar precision. */
    decimals?: number;
    /** A name for the unit; the default is its prefix and suffix. */
    name?: string;
}

/** A unit of measure that converts linearly from a base unit:
 *  `new Unit('bbl', 6.28981, { decimals: 1 })` shows cubic meters as barrels. */
export class Unit {
    readonly prefix: string;
    readonly offset: number;
    readonly decimals?: number;
    readonly name: string;

    constructor(
        /** Text shown after numbers, e.g. `'m³'`. */
        readonly suffix: string,
        /** Display units per base unit. */
        readonly factor = 1,
        options: UnitOptions = {}) {
        this.prefix = options.prefix ?? '';
        this.offset = options.offset ?? 0;
        this.decimals = options.decimals;
        this.name = options.name ?? this.prefix + this.suffix;
    }

    /** Converts a number in the base unit to this unit, rounded to `decimals`. */
    toDisplay(base: number, noRounding?: boolean): number {
        const display = base * this.factor + this.offset;
        return noRounding ? display : this.roundForDisplay(display);
    }

    /** Converts a number in this unit to the base unit. */
    toBase(display: number): number {
        return (display - this.offset) / this.factor;
    }

    /** Rounds a number that is already in this unit to the precision the unit displays. */
    roundForDisplay(display: number): number {
        return this.decimals === undefined ? display : roundToDecimals(display, this.decimals);
    }

    /** Converts a number in the base unit to text, with the prefix and suffix unless `bare`. */
    format(base: number, bare = false, locale?: string): string {
        const text = formatNumber(this.toDisplay(base), { decimals: this.decimals, grouping: true, locale });
        return bare ? text : this.addUnitTo(text);
    }

    /** Adds the prefix and suffix around a number's text: "12" => "$12 CAD". */
    addUnitTo(text: string): string {
        const space = this.suffix && !/^[/%°]/.test(this.suffix) ? ' ' : '';
        return this.prefix + text + space + this.suffix;
    }

    /** Makes a ratio unit, such as `bbl.over(day)`. Throws if either unit has a non-zero offset. */
    over(denominator: Unit, decimals?: number): Unit {
        assertZeroOffset('over', this, denominator);
        const suffix = this.suffix + '/' + denominator.prefix + denominator.suffix;
        decimals ??= adjustDecimals(this.decimals, 1 / denominator.factor);
        return new Unit(suffix, this.factor / denominator.factor, { prefix: this.prefix, decimals });
    }

    /** Makes a product unit, such as `kW.times(hour)`. Throws if either unit has a non-zero offset. */
    times(other: Unit, decimals?: number): Unit {
        assertZeroOffset('times', this, other);
        const suffix = this.suffix && other.suffix ? this.suffix + '·' + other.suffix : this.suffix || other.suffix;
        return new Unit(suffix, this.factor * other.factor,
                        { prefix: this.prefix, decimals: decimals ?? adjustDecimals(this.decimals, other.factor) });
    }
}

/** Wraps a holder of a number in a base unit, to get and set the number in `unit`.
 *  Null and undefined pass through unchanged. */
export function holdWithUnit<T extends number | null | undefined>(
    holder: Holder<number | T>, unit: Unit,
): Holder<number | T> {
    return {
        $name: holder.$name,
        get() {
            const base = holder.get();
            return base == null ? base : unit.toDisplay(base, true);
        },
        set: display => holder.set(display == null ? display : unit.toBase(display)),
    };
}

function assertZeroOffset(op: string, a: Unit, b: Unit): void {
    if (a.offset !== 0 || b.offset !== 0)
        throw new Error(`Unit.${op} requires units without an offset`);
}

function adjustDecimals(decimals: number | undefined, factor: number): number | undefined {
    return decimals === undefined ? undefined : Math.max(0, decimals - Math.log10(factor));
}
