import { createContext, useContext, type ReactNode } from 'react';

import { getMostSevere, type Message, type ValidationIssues } from '../../all-purpose/validation.js';
import type { LabelPlacement, TooltipMode } from '../contracts/contracts.js';

/** Makes the editors inside it read-only (buttons are not affected). Editors' `readOnly` prop
 *  overrides it. */
export const ReadOnlyContext = createContext(false);

/** How widgets inside it show their `tooltip`. Widgets' `tooltipMode` prop overrides it. */
export const TooltipModeContext = createContext<TooltipMode>('infotip');

/** Where fields inside it place their labels. Undefined means the head's default. Editors'
 *  `labelPlacement` prop overrides it. */
export const LabelPlacementContext = createContext<LabelPlacement | undefined>(undefined);

/** Validation messages for the editors inside it, keyed by holder name (see `IssueScope`). */
export const IssuesContext = createContext<ValidationIssues | undefined>(undefined);

const IssuePrefixContext = createContext('');

/** Adds a prefix to the names that editors inside it look up in `IssuesContext`. For example,
 *  inside `<IssueScope prefix="hydraulics.">`, an editor of a holder named `pumpSize` shows the
 *  messages for `hydraulics.pumpSize`. Nested scopes join their prefixes. */
export function IssueScope(p: { prefix: string; children?: ReactNode }) {
    const outer = useContext(IssuePrefixContext);
    return <IssuePrefixContext.Provider value={outer + p.prefix}>{p.children}</IssuePrefixContext.Provider>;
}

/** Gets the messages that `IssuesContext` has for a holder name, within the current `IssueScope`. */
export function useIssueMessages(name: string | undefined): readonly Message[] {
    const issues = useContext(IssuesContext), prefix = useContext(IssuePrefixContext);
    return (name !== undefined && issues?.get(prefix + name)) || noMessages;
}

/** Picks the message an editor shows: its own error (from parsing or from `set`) if any,
 *  otherwise the most severe of its `messages` prop and the messages in `IssuesContext`. */
export function useFieldMessage(name: string | undefined, ownError: Message | undefined,
                                extra: readonly Message[] | undefined): Message | undefined {
    const found = useIssueMessages(name);
    return ownError ?? getMostSevere(extra?.length ? [...extra, ...found] : found);
}

const noMessages: readonly Message[] = [];
