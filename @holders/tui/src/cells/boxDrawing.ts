// Box-drawing characters as "arms": each character is up to four line segments from the middle of
// its cell to the middle of an edge (up, down, left, right), each light, heavy or double. Drawing a
// line over another merges their arms, so that └ drawn over ┌ becomes ├, as borders join in a
// table. Arms are packed in a number, two bits per direction.

export const enum Weight {
    None = 0,
    Light = 1,
    Heavy = 2,
    Double = 3,
}

export const up = 0, down = 2, left = 4, right = 6;

/** Packs the weights of four arms. */
export function packArms(u: Weight, d: Weight, l: Weight, r: Weight): number {
    return u << up | d << down | l << left | r << right;
}

/** Gets the weight of one arm (`up`, `down`, `left` or `right`). */
export function getArm(arms: number, direction: number): Weight {
    return (arms >> direction) & 3;
}

/** Merges two sets of arms, keeping the heavier weight of each arm (double beats heavy). */
export function mergeArms(a: number, b: number): number {
    let merged = 0;
    for (const direction of [up, down, left, right])
        merged |= Math.max(getArm(a, direction), getArm(b, direction)) << direction;
    return merged;
}

// The characters U+2500 to U+257F that are made of arms, as four digits each (up, down, left,
// right), in code point order; '----' marks dashed lines and diagonals, which are not junctions.
const table = (
    '0011 0022 1100 2200 ---- ---- ---- ---- ---- ---- ---- ---- 0101 0102 0201 0202 ' +
    '0110 0120 0210 0220 1001 1002 2001 2002 1010 1020 2010 2020 1101 1102 2101 1201 ' +
    '2201 2102 1202 2202 1110 1120 2110 1210 2210 2120 1220 2220 0111 0121 0112 0122 ' +
    '0211 0221 0212 0222 1011 1021 1012 1022 2011 2021 2012 2022 1111 1121 1112 1122 ' +
    '2111 1211 2211 2121 2112 1221 1212 2122 1222 2221 2212 2222 ---- ---- ---- ---- ' +
    '0033 3300 0103 0301 0303 0130 0310 0330 1003 3001 3003 1030 3010 3030 1103 3301 ' +
    '3303 1130 3310 3330 0133 0311 0333 1033 3011 3033 1133 3311 3333 0101 0110 1010 ' +
    '1001 ---- ---- ---- 0010 1000 0001 0100 0020 2000 0002 0200 0012 1200 0021 2100'
).split(' ');

const glyphs = new Map<number, string>();
table.forEach((digits, i) => {
    if (digits !== '----' && !(i >= 0x6d && i <= 0x70)) {
        const [u, d, l, r] = digits.split('').map(Number);
        glyphs.set(packArms(u, d, l, r), String.fromCharCode(0x2500 + i));
    }
});
/** Rounded corners, used when both arms are light and the box has rounded corners. */
const roundedCorners = new Map([[packArms(0, 1, 0, 1), '╭'], [packArms(0, 1, 1, 0), '╮'],
                                [packArms(1, 0, 1, 0), '╯'], [packArms(1, 0, 0, 1), '╰']]);
/** Dashed straight lines, by [weight, horizontal]. */
const dashedLines: Record<string, Record<string, string>> = {
    dashed: { '1h': '╌', '2h': '╍', '1v': '╎', '2v': '╏' },
    dotted: { '1h': '┈', '2h': '┉', '1v': '┊', '2v': '┋' },
};

/** Gets the character for a set of arms. Combinations that Unicode lacks (such as heavy with
 *  double) fall back to lighter weights. `rounded` asks for ╭╮╯╰ at corners, and `dash` for a dashed
 *  or dotted straight line. */
export function getBoxGlyph(arms: number, rounded = false, dash?: 'dashed' | 'dotted'): string {
    if (rounded && roundedCorners.has(arms))
        return roundedCorners.get(arms)!;
    if (dash) {
        const u = getArm(arms, up), d = getArm(arms, down), l = getArm(arms, left), r = getArm(arms, right);
        const dashed = u === 0 && d === 0 && l === r && l && l < 3 ? dashedLines[dash][`${l}h`]
            : l === 0 && r === 0 && u === d && u && u < 3 ? dashedLines[dash][`${u}v`] : undefined;
        if (dashed)
            return dashed;
    }
    return glyphs.get(arms) ?? glyphs.get(downgradeArms(arms, Weight.Double))
        ?? glyphs.get(downgradeArms(arms, Weight.Heavy)) ?? glyphs.get(downgradeArms(arms, 4)) ?? ' ';
}

/** Turns every arm of `weight` (or, with 4, every arm) into a light one. */
function downgradeArms(arms: number, weight: number): number {
    let result = 0;
    for (const direction of [up, down, left, right]) {
        const w = getArm(arms, direction);
        result |= (w && (w === weight || weight === 4) ? Weight.Light : w) << direction;
    }
    return result;
}
