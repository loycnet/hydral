// Ranks options by how well they match the text typed in a search box (as in a searchable
// Select), so that options starting with that text come first. Adapted from Barreleye's
// FilterAlgorithm.

/** Scores how well `text` matches a search query: negative if it does not match, otherwise
 *  higher for better matches. From best to worst: the text starts with the query, matching case
 *  (2001) or not (2000); a word in the text starts with the query, matching case (1001) or not
 *  (1000); the text contains the query, matching case (1) or not (0); each word of the query
 *  appears in the text, in order, ignoring case (2 for each word at the start of the text, 1 for
 *  each at the start of another word, 0 for each elsewhere). */
export function scoreMatch(query: string, text: string): number {
    const upperText = text.toUpperCase(), upperQuery = query.toUpperCase();
    const score = Math.max(scoreSubstring(text, query) * 1000 + 1, scoreSubstring(upperText, upperQuery) * 1000);
    if (score >= 0)
        return score;
    const words = upperQuery.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
        let total = 0, from = 0;
        for (const word of words) {
            const at = upperText.indexOf(word, from);
            if (at < 0)
                return -1;
            total += scoreAt(upperText, at);
            from = at + word.length;
        }
        return total;
    }
    return -1;
}

/** Finds the items whose text matches a search query, best first (see `scoreMatch`); matches that
 *  score the same keep their order. A blank query matches every item. */
export function findMatches<T>(query: string, items: readonly T[], getText: (item: T) => string): T[] {
    const trimmed = query.trim();
    if (!trimmed)
        return [...items];
    return items.map(item => ({ item, score: scoreMatch(trimmed, getText(item)) }))
        .filter(match => match.score >= 0)
        .sort((a, b) => b.score - a.score) // Array.sort is stable
        .map(match => match.item);
}

/** Scores the best place in `text` where `query` appears: 2 at the start of the text, 1 at the
 *  start of a word, 0 elsewhere, and -1 if it does not appear. */
function scoreSubstring(text: string, query: string): number {
    let best = -1;
    for (let at = text.indexOf(query); at >= 0 && best < 1; at = text.indexOf(query, at + 1))
        best = Math.max(best, scoreAt(text, at));
    return best;
}

function scoreAt(text: string, at: number): number {
    return at === 0 ? 2 : /[\p{L}\p{N}]/u.test(text[at - 1]) ? 0 : 1;
}
