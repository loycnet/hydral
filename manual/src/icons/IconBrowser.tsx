import SearchIcon from '@loyc/hydral-icons/Search';
import type { Holder } from '@loyc/hydral';
import {
    c, e, m, reactive, ScrollerContext, type SpanProps, useClipboard, useHeldState,
} from '@loyc/hydral/react';
import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { findIcons, type IconEntry } from './findIcons';
import type { IconState } from './iconState';

/** The least size of an icon's cell in the grid, in pixels: whole characters of a terminal, which
 *  are 10 by 20. */
const minCellWidth = 100, cellHeight = 80;
/** How many rows to render above and below the visible ones. */
const extraRows = 3;

/** 1pt smaller than text of the usual 12pt (16px). Not in pt, which StyleEngine lacks. */
const terminalInfoStyle = { fontSize: `${11 / 12}em` };

const noIcons: readonly IconEntry[] = [];

/** Shows the icons of the packages @loyc/hydral-icons and @loyc/hydral-icons-more: a search box, the
 *  details of the selected icon, and a grid of the icons found. Before a search, the grid has
 *  just the popular ones. */
export const IconBrowser = reactive(function IconBrowser({ state }: {
    state: { [K in keyof IconState]: Holder<IconState[K]> };
}) {
    const search = state.search.get(), includeMore = state.includeMore.get(), selected = state.selected.get();
    const popularIcons = state.popularIcons.get(), moreIcons = state.moreIcons.get();
    const icons = useMemo(() => {
        const popular = popularIcons ?? noIcons;
        return findIcons(includeMore && search.trim() ? [...popular, ...moreIcons ?? noIcons] : popular, search);
    }, [popularIcons, moreIcons, includeMore, search]);
    const isSelected = (icon: IconEntry) => icon.moduleName === selected;
    const popularIcon = popularIcons?.find(isSelected), selectedIcon = popularIcon ?? moreIcons?.find(isSelected);
    const isLoading = !popularIcons || includeMore && !moreIcons && !!search.trim();
    const scrollTop = useHeldState(0);
    useEffect(() => scrollTop.set(0), [icons]);
    return (
        <c.FlexCol gap={10}>
            <c.FlexRow gap={10} style={{ flex: 'none', flexWrap: 'wrap', alignItems: 'center' }}>
                <e.TextBox label="Search icons" labelPlacement="none" value={state.search}
                           placeholder="Search icons, e.g. trash or check circle"
                           atStart={<m.Icon icon={SearchIcon}/>} style={{ flex: 1, minWidth: 250 }}/>
                <e.CheckBox label="Include @loyc/hydral-icons-more" labelAfter labelPlacement="top"
                            value={state.includeMore} style={{ flex: 'none' }}
                            tooltip={'Whether to include the extended icon package with over 3,000 additional '
                                + 'icons. If this checkbox is cleared, only the top 1000 icons in @loyc/hydral-icons '
                                + 'are shown. When it’s enabled, extended-package icons are only shown when you '
                                + 'start searching.'}/>
            </c.FlexRow>
            {selectedIcon &&
                <IconDetails entry={selectedIcon}
                             packageName={popularIcon ? '@loyc/hydral-icons' : '@loyc/hydral-icons-more'}/>}
            <m.Span role="status">
                {isLoading ? 'Loading icons…'
                    : `${icons.length.toLocaleString('en')} ${icons.length === 1 ? 'icon' : 'icons'}`}
            </m.Span>
            <c.Scroller direction="vertical" scrollY={scrollTop}
                        style={{ height: 400, flex: 'none' /* or its height would come from the column's */ }}>
                <IconGrid icons={icons} top={scrollTop.get()} selected={selected} select={state.selected.set!}/>
            </c.Scroller>
        </c.FlexCol>
    );
});

/** Shows an icon in several sizes, its import and its stand-ins in terminals. */
const IconDetails = reactive(function IconDetails({ entry, packageName }: { entry: IconEntry; packageName: string }) {
    const { moduleName, quality, icon } = entry;
    const importLine = `import ${moduleName} from '${packageName}/${moduleName}';`;
    return (
        <c.GroupBox title={<IconName {...entry}/>} style={{ flex: 'none' }}>
            <c.FlexCol gap={10}>
                <c.FlexRow gap={20} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    {[20, 40, 60].map(size => <m.Icon key={size} icon={icon} size={size}/>)}
                    <c.FlexCol gap={0}>
                        <m.Span style={terminalInfoStyle}>Terminal text: {icon.terminalText}</m.Span>
                        <c.FlexRow gap={5} style={{ alignItems: 'center' }}>
                            <m.Span style={terminalInfoStyle}>Terminal quality: {quality}</m.Span>
                            <m.InfoTip>
                                How well the terminal text depicts the icon. 4: it is the usual symbol, or looks the
                                same. 3: its meaning is clear. 2: it hints at the meaning. 1: it is only initials or a
                                vague resemblance, so show a label too.
                            </m.InfoTip>
                        </c.FlexRow>
                        {icon.terminalEmoji &&
                            <m.Span style={terminalInfoStyle}>Terminal emoji: {icon.terminalEmoji}</m.Span>}
                    </c.FlexCol>
                </c.FlexRow>
                <c.FlexRow gap={10} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <m.Span class="code" style={{ flex: '0 1 auto', minWidth: 0 }}>{importLine}</m.Span>
                    <CopyButton key={importLine} text={importLine}/>
                </c.FlexRow>
            </c.FlexCol>
        </c.GroupBox>
    );
});

/** An icon's name, whose tooltip has the synonyms that a search finds it by. */
function IconName({ moduleName, searchWords, style }:
                  Pick<IconEntry, 'moduleName' | 'searchWords'> & Pick<SpanProps, 'style'>): ReactNode {
    const title = `${moduleName}\nSynonyms: ${searchWords.replaceAll(' ', ', ') || 'none'}`;
    return <m.Span style={style} title={title}>{moduleName}</m.Span>;
}

function CopyButton({ text }: { text: string }): ReactNode {
    const clipboard = useClipboard(), [isCopied, setIsCopied] = useState(false);
    return (
        <m.Button onClick={() => {
            clipboard.writeText(text);
            setIsCopied(true);
        }}>{isCopied ? 'Copied' : 'Copy import'}</m.Button>
    );
}

/** A grid of buttons that select icons, in a Scroller scrolled down by `top` pixels. It renders only
 *  the rows near the visible ones, since heads take a while to render thousands of widgets. */
function IconGrid({ icons, top, selected, select }: {
    icons: readonly IconEntry[]; top: number; selected: string; select(moduleName: string): void;
}): ReactNode {
    const scroller = useContext(ScrollerContext);
    // The sizes are 0 until the Scroller is measured
    const width = scroller?.x.viewSize || 600, height = scroller?.y.viewSize || 400;
    const columns = Math.max(1, Math.floor(width / minCellWidth));
    const cellWidth = Math.floor(width / columns / 10) * 10;
    const start = Math.max(0, Math.floor(top / cellHeight) - extraRows) * columns;
    const end = (Math.ceil((top + height) / cellHeight) + extraRows) * columns;
    // Most scrolling leaves the same rows
    return useMemo(() => (
        <c.Div style={{ position: 'relative', height: Math.ceil(icons.length / columns) * cellHeight }}>
            {icons.slice(start, end).map(({ moduleName, searchWords, icon }, i) => (
                <m.Button key={moduleName} aria-label={moduleName} aria-pressed={moduleName === selected}
                          color={moduleName === selected ? 'primary' : undefined} onClick={() => select(moduleName)}
                          style={{
                              position: 'absolute', left: (start + i) % columns * cellWidth,
                              top: Math.floor((start + i) / columns) * cellHeight, width: cellWidth, height: cellHeight,
                              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                              gap: 5, overflow: 'hidden', textTransform: 'none',
                          }}>
                    <m.Icon icon={icon} size={32}/>
                    <IconName moduleName={moduleName} searchWords={searchWords} style={{
                        fontSize: 11, maxWidth: '100%', overflow: 'hidden', whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis',
                    }}/>
                </m.Button>
            ))}
        </c.Div>
    ), [icons, start, end, columns, cellWidth, selected, select]);
}
