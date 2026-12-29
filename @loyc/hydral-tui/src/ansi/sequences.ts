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

/** Asks whether the terminal shows images sent in the kitty graphics protocol, by offering it one of a
 *  single pixel; terminals that do answer ESC _ G i=1;OK ESC \\ */
export const imageQuery = '\x1b_Gi=1,s=1,v=1,a=q,t=d,f=24;AAAA\x1b\\';

/** Asks for the size of a cell in pixels; the answer is CSI 6 ; height ; width t. */
export const cellSizeQuery = '\x1b[16t';

/** Where an image goes: `columns` by `rows` cells, from the cursor. */
export interface ImagePlace {
    id: number;
    columns: number;
    rows: number;
}

export interface SentImage extends ImagePlace {
    /** The size in pixels. */
    width: number;
    height: number;
    /** Whether the pixels are compressed with zlib. */
    isCompressed: boolean;
}

/** Sends RGBA pixels as an image, replacing the one with the same id, and shows it. */
export function sendImage(pixels: Uint8Array, image: SentImage): string {
    const data = encodeBase64(pixels), size = 4096; // the longest that the protocol allows
    let out = '';
    for (let i = 0; i < data.length; i += size) {
        const keys = i ? 'q=2' : `a=T,f=32${image.isCompressed ? ',o=z' : ''},s=${image.width},v=${image.height},`
            + getPlaceKeys(image);
        out += `\x1b_G${keys},m=${i + size < data.length ? 1 : 0};${data.slice(i, i + size)}\x1b\\`;
    }
    return out;
}

/** Shows an image that the terminal has. */
export function placeImage(place: ImagePlace): string {
    return `\x1b_Ga=p,${getPlaceKeys(place)}\x1b\\`;
}

/** Removes an image from the screen and from the terminal's memory. */
export function deleteImage(id: number): string {
    return `\x1b_Ga=d,d=I,q=2,i=${id}\x1b\\`;
}

/** Makes the terminal fit the image in its cells (kitty keeps the aspect ratio) and draw it behind the text (z=-1), leave the
 *  cursor where it is (C=1), and not reply (q=2). It replaces the last placement with the same p. */
function getPlaceKeys({ id, columns, rows }: ImagePlace): string {
    return `q=2,i=${id},p=1,c=${columns},r=${rows},C=1,z=-1`;
}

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
    return `\x1b]52;c;${encodeBase64(new TextEncoder().encode(text))}\x1b\\`;
}

function encodeBase64(bytes: Uint8Array): string {
    let text = '';
    for (const byte of bytes)
        text += String.fromCharCode(byte);
    return btoa(text);
}
