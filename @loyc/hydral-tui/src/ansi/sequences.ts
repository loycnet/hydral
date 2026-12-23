// Escape sequences that the terminal head writes. ESC [ is the Control Sequence Introducer (CSI);
// ESC ] starts an Operating System Command (OSC), ended here by ESC \ (the String Terminator).

export const csi = '\x1b[';

export const alternateScreenOn = '\x1b[?1049h', alternateScreenOff = '\x1b[?1049l';
export const cursorHide = '\x1b[?25l', cursorShow = '\x1b[?25h';
/** Reports presses and releases (1000), movement with a button held (1002), any movement (1003,
 *  which gives hover), in the SGR encoding with exact coordinates (1006). */
export const mouseOn = '\x1b[?1000h\x1b[?1002h\x1b[?1003h\x1b[?1006h';
export const mouseOff = '\x1b[?1006l\x1b[?1003l\x1b[?1002l\x1b[?1000l';
/** Bracketed paste: pasted text arrives between ESC [200~ and ESC [201~. */
export const pasteOn = '\x1b[?2004h', pasteOff = '\x1b[?2004l';
/** Synchronized output: terminals that support it show nothing of a frame until it ends. */
export const syncStart = '\x1b[?2026h', syncEnd = '\x1b[?2026l';
export const resetStyle = '\x1b[0m';
/** Erases from the cursor to the end of the screen. */
export const eraseBelow = '\x1b[J';
export const autoWrapOff = '\x1b[?7l', autoWrapOn = '\x1b[?7h';

/** Asks for the background color; terminals that support it answer with OSC 11 ; rgb:... */
export const backgroundQuery = '\x1b]11;?\x1b\\';
/** Asks for the flags of the kitty keyboard protocol; terminals that support it answer CSI ? flags u. */
export const kittyQuery = '\x1b[?u';
/** Asks for the secondary device attributes, which say what the terminal is: VTE (GNOME Terminal
 *  and others) answers CSI > 65 ; version ; 1 c, PuTTY CSI > 0 ; 136 ; 0 c. */
export const secondaryDeviceAttributesQuery = '\x1b[>c';
/** Asks for the clipboard's text (OSC 52); the few terminals that allow it answer OSC 52 ; c ;
 *  base64. */
export const clipboardQuery = '\x1b]52;c;?\x1b\\';
/** Asks for the primary device attributes, which every terminal answers. Sent after the other
 *  queries, its answer means that no other answer is coming. */
export const deviceAttributesQuery = '\x1b[c';
/** Sets a 24-bit background, asks for the current SGR state (DECRQSS), and resets: a terminal that
 *  answers with the same 24-bit color supports it. */
export const truecolorQuery = '\x1b[48;2;1;2;3m\x1bP$qm\x1b\\\x1b[0m';
/** Asks where the cursor is; the answer is CSI row ; column R. */
export const cursorPositionQuery = '\x1b[6n';

/** Pushes kitty keyboard flags: 1 disambiguates keys (Escape, Alt+key, Ctrl+I versus Tab), 2
 *  reports repeats and releases. */
export const kittyPush = '\x1b[>3u', kittyPop = '\x1b[<u';

/** Moves the cursor to a zero-based row and column. */
export function moveTo(row: number, column: number): string {
    return `\x1b[${row + 1};${column + 1}H`;
}

/** Starts a hyperlink to `url` (OSC 8) for the text written after it, or with '', ends one.
 *  Control characters are left out of the URL, so that it cannot end the sequence early. */
export function setHyperlink(url: string): string {
    return `\x1b]8;;${url.replace(/[\x00-\x1f\x7f-\x9f]/g, '')}\x1b\\`;
}

/** Sets the clipboard of the terminal's machine (OSC 52), where the terminal allows it. */
export function setClipboard(text: string): string {
    let bytes = '';
    for (const byte of new TextEncoder().encode(text))
        bytes += String.fromCharCode(byte);
    return `\x1b]52;c;${btoa(bytes)}\x1b\\`;
}
