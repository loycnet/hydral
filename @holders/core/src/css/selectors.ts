import type { StyledNode } from './types.js';

/** One step of a selector, such as `TextBox:hover` or `&.big`, which a single node must match. */
export interface CompoundSelector {
    /** Whether the step is `&`, which matches only the node whose own style contains the rule. */
    readonly isScope: boolean;
    readonly type?: string;
    readonly part?: string;
    /** Class names with a leading dot, such as `'.big'`. */
    readonly classNames: readonly string[];
    readonly states: readonly string[];
    /** States inside `:not()`. */
    readonly absentStates: readonly string[];
}

/** How two steps of a selector relate: `'descendant'` (a space) or `'child'` (`>`). */
export type Combinator = 'descendant' | 'child';

/** A parsed selector such as `TextBox:hover > adornment`. */
export interface Selector {
    readonly text: string;
    /** Steps from left to right. `combinators[i]` joins `compounds[i]` and `compounds[i + 1]`. */
    readonly compounds: readonly CompoundSelector[];
    readonly combinators: readonly Combinator[];
    /** The number of `&`s, types, parts, classes and states. When two rules in the same layer set
     *  a property of a node, the rule with the higher specificity wins. */
    readonly specificity: number;
}

/** Gets the names that a node matches: its type, and its classes with a leading dot. The style
 *  engine adds the classes and types that those names extend. */
export type NamesOf = (node: StyledNode) => ReadonlySet<string>;

const compoundPattern = /(&|\*|[A-Za-z][\w-]*)?((?:\.[\w-]+|:not\(:[a-z][\w-]*\)|:[a-z][\w-]*)*)/y;
const modifierPattern = /\.([\w-]+)|:not\(:([a-z][\w-]*)\)|:([a-z][\w-]*)/g;
const combinatorPattern = /\s*(>)\s*|\s+/y;

/** Parses a selector made of `&`, `*`, types (`TextBox`), parts (`icon`), classes (`.big`) and states
 *  (`:hover`, `:not(:disabled)`), joined by spaces or `>`. Throws a SyntaxError for anything else,
 *  including commas, which separate selectors only in the keys of style objects. */
export function parseSelector(text: string): Selector {
    const trimmed = text.trim();
    const compounds: CompoundSelector[] = [], combinators: Combinator[] = [];
    if (trimmed === '')
        throw new SyntaxError('A selector is empty');
    for (let position = 0; position < trimmed.length;) {
        compoundPattern.lastIndex = position;
        const compound = compoundPattern.exec(trimmed);
        if (!compound?.[0])
            throw syntaxError(text, position);
        compounds.push(makeCompound(compound[1], compound[2]));
        position = compoundPattern.lastIndex;
        if (position < trimmed.length) {
            combinatorPattern.lastIndex = position;
            const combinator = combinatorPattern.exec(trimmed);
            if (!combinator || combinatorPattern.lastIndex === trimmed.length)
                throw syntaxError(text, position);
            combinators.push(combinator[1] ? 'child' : 'descendant');
            position = combinatorPattern.lastIndex;
        }
    }
    const specificity = compounds.reduce((sum, c) => sum + Number(c.isScope) + Number(c.type !== undefined)
        + Number(c.part !== undefined) + c.classNames.length + c.states.length + c.absentStates.length, 0);
    return { text, compounds, combinators, specificity };
}

/** Tells whether a selector matches a node. `scope` is the node that `&` refers to. */
export function matchesSelector(selector: Selector, node: StyledNode, scope?: StyledNode,
                                namesOf: NamesOf = getDirectNames): boolean {
    return matchesFrom(selector.compounds.length - 1, node);

    function matchesFrom(index: number, candidate: StyledNode): boolean {
        return matchesCompound(selector.compounds[index], candidate, scope, namesOf)
            && (index === 0 || matchesAncestor(index - 1, candidate.parent));
    }

    function matchesAncestor(index: number, ancestor: StyledNode | undefined): boolean {
        if (selector.combinators[index] === 'child')
            return ancestor !== undefined && matchesFrom(index, ancestor);
        for (let a = ancestor; a; a = a.parent) {
            if (matchesFrom(index, a))
                return true;
        }
        return false;
    }
}

function matchesCompound(c: CompoundSelector, node: StyledNode, scope: StyledNode | undefined,
                         namesOf: NamesOf): boolean {
    const names = c.type !== undefined || c.classNames.length ? namesOf(node) : undefined;
    return (!c.isScope || node === scope) && (c.part === undefined || node.part === c.part)
        && (c.type === undefined || names!.has(c.type)) && c.classNames.every(name => names!.has(name))
        && c.states.every(state => node.states?.has(state)) && !c.absentStates.some(state => node.states?.has(state));
}

function makeCompound(head: string | undefined, modifiers: string): CompoundSelector {
    const classNames: string[] = [], states: string[] = [], absentStates: string[] = [];
    for (const [, className, absentState, state] of modifiers.matchAll(modifierPattern)) {
        if (className !== undefined)
            classNames.push('.' + className);
        else
            (absentState !== undefined ? absentStates : states).push(absentState ?? state);
    }
    const isName = head !== undefined && head !== '&' && head !== '*';
    return {
        isScope: head === '&',
        type: isName && /^[A-Z]/.test(head) ? head : undefined,
        part: isName && /^[a-z]/.test(head) ? head : undefined,
        classNames, states, absentStates,
    };
}

function getDirectNames(node: StyledNode): ReadonlySet<string> {
    return new Set([...(node.type ? [node.type] : []), ...(node.classes ?? []).map(name => '.' + name)]);
}

function syntaxError(text: string, position: number): SyntaxError {
    return new SyntaxError(`Invalid selector ${JSON.stringify(text)} at position ${position}`);
}
