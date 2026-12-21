import { defaultColor } from '../ansi/colors.js';
import { Attr, type CellBuffer } from '../cells/buffer.js';
import { getTextWidth, splitGraphemes } from '../cells/width.js';

// The copy aid (docs/design/tui-head.md, S6.5): where the terminal ignores OSC 52, text that the
// app copies is shown on the whole screen, with the mouse not reported, so that the user can select
// it with the terminal's own selection and copy it with the terminal's copy key.

export const copyAidHeading = "Select with the mouse and copy with your terminal's copy key; Esc closes";

/** The full-screen view of copied text that `TuiSession` shows. */
export class CopyAid {
    /** The first line shown. */
    private top = 0;
    /** How many lines the text took, and how many fit, when it was last painted. */
    private lineCount = 0;
    private pageSize = 1;

    constructor(readonly text: string) {}

    /** Paints the heading at the top and the text below it, both wrapped at the screen's width. */
    paint(buffer: CellBuffer): void {
        const screen = { x: 0, y: 0, width: buffer.width, height: buffer.height };
        const lines = wrapText(this.text, buffer.width);
        let heading = wrapText(copyAidHeading, buffer.width);
        if (lines.length > buffer.height - heading.length)
            heading = wrapText(copyAidHeading + '; arrows scroll', buffer.width);
        this.lineCount = lines.length;
        this.pageSize = Math.max(1, buffer.height - heading.length);
        this.scrollBy(0);
        buffer.fill(screen, defaultColor, screen);
        heading.forEach((line, i) =>
            buffer.writeText(0, i, line.padEnd(buffer.width), { fg: defaultColor, attrs: Attr.Inverse }, screen));
        lines.slice(this.top, this.top + this.pageSize).forEach((line, i) =>
            buffer.writeText(0, heading.length + i, line, { fg: defaultColor, attrs: 0 }, screen));
    }

    /** Scrolls for a key (arrows, PageUp, PageDown, Home, End); returns whether it did. */
    scrollForKey(name: string): boolean {
        const steps: Record<string, number> = {
            ArrowUp: -1, ArrowDown: 1, PageUp: -this.pageSize, PageDown: this.pageSize, Home: -Infinity, End: Infinity,
        };
        if (!(name in steps))
            return false;
        this.scrollBy(steps[name]);
        return true;
    }

    private scrollBy(lines: number): void {
        this.top = Math.max(0, Math.min(this.lineCount - this.pageSize, this.top + lines));
    }
}

/** Splits text into lines no wider than `width` cells, at a space where a line has one (which a
 *  line ending there leaves out), else between graphemes. */
function wrapText(text: string, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.replace(/\t/g, '    ').split(/\r?\n/)) {
        let line = '';
        for (const grapheme of splitGraphemes(paragraph)) {
            if (getTextWidth(line + grapheme) > width) {
                const end = grapheme === ' ' ? line.length : line.lastIndexOf(' ') + 1 || line.length;
                lines.push(line.slice(0, end));
                line = line.slice(end);
                if (grapheme === ' ')
                    continue;
            }
            line += grapheme;
        }
        lines.push(line);
    }
    return lines;
}
