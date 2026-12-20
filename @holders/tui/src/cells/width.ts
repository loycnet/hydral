import { eastAsianWidth } from 'get-east-asian-width';

// How many cells text takes in a terminal. A grapheme (what a user sees as one character, such as
// "é" written as e plus a combining accent, or a family emoji) takes 0, 1 or 2 cells: CJK characters
// and emoji take two. Characters of ambiguous East Asian width (box drawing, ●, ⓘ) count as one,
// as nearly every terminal program assumes.

const segmenter = new Intl.Segmenter();
const plainAscii = /^[\x20-\x7e]*$/;
const emojiPresentation = /\p{Emoji_Presentation}/u;
const markOrControl = /^\p{Mn}+$|^\p{Cc}$/u;
/** Variation selector 16, which asks for an emoji's colorful (two-cell) form. */
const emojiSelector = String.fromCharCode(0xfe0f);

/** Splits text into graphemes. */
export function splitGraphemes(text: string): string[] {
    if (plainAscii.test(text))
        return text.split('');
    return Array.from(segmenter.segment(text), s => s.segment);
}

/** Gets how many cells a grapheme takes: 0, 1 or 2. */
export function getGraphemeWidth(grapheme: string): number {
    const point = grapheme.codePointAt(0) ?? 0;
    if (grapheme.length === 1 && point >= 0x20 && point < 0x7f)
        return 1;
    if (isZeroWidth(point) || markOrControl.test(grapheme))
        return 0;
    if (emojiPresentation.test(grapheme) || grapheme.includes(emojiSelector))
        return 2;
    return eastAsianWidth(point);
}

/** Gets how many cells text takes. */
export function getTextWidth(text: string): number {
    if (plainAscii.test(text))
        return text.length;
    let width = 0;
    for (const grapheme of splitGraphemes(text))
        width += getGraphemeWidth(grapheme);
    return width;
}

/** Whether a code point is a zero-width space, joiner, direction mark or byte order mark. */
function isZeroWidth(point: number): boolean {
    return (point >= 0x200b && point <= 0x200f) || (point >= 0x2028 && point <= 0x202e)
        || (point >= 0x2060 && point <= 0x2064) || point === 0xfeff;
}
