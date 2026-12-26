import type { IconData } from '@loyc/hydral/react';

/** An icon in the files that scripts/writeIconData.mts writes. */
export interface IconEntry {
    /** Its module, such as `CheckCircle` in `@loyc/hydral-icons/CheckCircle`. */
    moduleName: string;
    /** Its name as lowercase words: 'check circle'. */
    name: string;
    /** How well `icon.terminalText` depicts it, from 1 to 4. */
    quality: number;
    /** Synonyms and related words, from Google's search tags. */
    searchWords: string;
    icon: IconData;
}

/** Finds the icons that match every word of a query, in any order: best matches first, and icons
 *  that match equally well in their given order (by popularity). Unlike `findMatches`, it
 *  prefers whole words, since "car" begins many of the tags, such as "card" and "care". */
export function findIcons(icons: readonly IconEntry[], query: string): readonly IconEntry[] {
    // Splits CheckCircle and check_circle too
    const words = query.replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const name = words.join(' ');
    return !words.length ? icons
        : icons.map(icon => ({ icon, score: scoreIcon(icon) }))
            .filter(match => match.score > 0)
            .sort((a, b) => b.score - a.score) // Array.sort is stable
            .map(match => match.icon);

    /** Scores the icon by its worst match with a word of the query: 0 if one does not match. */
    function scoreIcon(icon: IconEntry): number {
        return icon.name === name ? 4 : Math.min(...words.map(word => scoreWord(icon, word)));
    }
}

/** Scores a word: 3 if it is a word of the icon's name or one of its search words, 2 if the name or
 *  a word of it starts with the word, 1 if a search word does, and otherwise 0. Name words score no
 *  higher than search words, or else "gear" would find dozens of icons like MailGear before Settings. */
function scoreWord({ name, searchWords }: IconEntry, word: string): number {
    const nameText = ` ${name} `, searchText = ` ${searchWords} `;
    return nameText.includes(` ${word} `) || searchText.includes(` ${word} `) ? 3
        : nameText.includes(` ${word}`) || name.replaceAll(' ', '').startsWith(word) ? 2
        : searchText.includes(` ${word}`) ? 1 : 0;
}
