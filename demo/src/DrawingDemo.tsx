import { c, m, reactive, s } from '@loyc/hydral/react';
import type { ReactNode } from 'react';

import { demo, held } from './demoModel.js';

const line = '1px solid var(--h-line, #afb8c1)';

/** Shows a table made of `c.Grid`, a picture, a link and an SVG drawing that reacts to clicks. */
export const DrawingDemo = reactive(function DrawingDemo() {
    return (
        <c.FlexCol gap={12}>
            <m.Heading level={2}>Tables, pictures and drawings</m.Heading>
            {/* The auto columns fit their content, and the 1fr column takes the rest and wraps */}
            <c.Grid rowsOnly columns="auto auto 1fr" style={{ border: line, '& > GridRow > *': { padding: 6 } }}>
                <TableRow isHeading cells={['Tank', 'Level', 'Notes']}/>
                <TableRow cells={['Tank 7', demo.tank.fillPercent + '%', demo.tank.notes || 'Nothing unusual']}/>
                <TableRow cells={['Tank 12', '9%', 'Inlet valve sticks; check it before the next fill']}/>
                <c.GridRow>
                    <m.Span class="i" style={{ gridColumn: 'span 3' }}>2 tanks, in a cell that spans 3 columns</m.Span>
                </c.GridRow>
            </c.Grid>
            <c.FlexRow>
                <m.Image src={tankPicture} alt="Tank" fit="contain" style={{ width: 60, height: 40 }}/>
                <c.Div style={{ flexShrink: 1 }}>
                    See the <m.Link href="https://loyc.net/" newTab>Loyc site</m.Link> for more tanks. Click a part
                    of this gauge to fill Tank 7 that far:
                </c.Div>
            </c.FlexRow>
            <LevelGauge/>
        </c.FlexCol>
    );
});

function TableRow({ cells, isHeading }: { cells: ReactNode[]; isHeading?: boolean }) {
    return (
        <c.GridRow style={{ borderBottom: line }}>
            {cells.map((cell, i) => <c.Div key={i} class={isHeading ? 'th' : undefined}>{cell}</c.Div>)}
        </c.GridRow>
    );
}

const LevelGauge = reactive(function LevelGauge() {
    const level = held.tank.fillPercent;
    return (
        <m.Svg width="100%" height={48} viewBox="0 0 300 48" aria-label="Tank level">
            <s.Defs>
                <s.LinearGradient id="water" x2="0%" y2="100%">
                    <s.Stop offset="0%" stopColor="#38bdf8"/>
                    <s.Stop offset="100%" stopColor="#0369a1"/>
                </s.LinearGradient>
            </s.Defs>
            {Array.from({ length: 5 }, (_, i) =>
                <s.G key={i} transform={`translate(${i * 60} 2)`} onClick={() => level.set((i + 1) * 20)}>
                    <s.Rect width={56} height={44} rx={6} fill="#e2e8f0"/>
                    <s.Rect width={Math.max(0, Math.min(1, level.get() / 20 - i)) * 56} height={44} rx={6}
                            fill="url(#water)"/>
                </s.G>)}
        </m.Svg>
    );
});

/** A picture of a tank, half full, as a PNG, since React Native cannot show SVG images. */
const tankPicture = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABQBAMAAAB8P++eAAAAJFBMVEUAAAADaaHL1eHk6/EAW6QDaaC9zdwAAP/M1uOq/PwCaqPM'
    + '1uK3JmjdAAAADHRSTlMA/v4ICUL+AUgDop/vPfppAAABLklEQVR42mNgGDDAiGAyG2BKn8UUYjbGapABFhOxqTzL+R3KYoEJcTZN'
    + 'x6JwRwXzWVQTDYIWYLWa7YbBBQYGBgYGJqgAB3Z1DL82MzOgKKzCFSwVbMhWc/6XwhmAcQIFCIXM+h9wh/SDvwirewNwRwkHG5Ib'
    + 'FxjgVvhdC+FGZoP3eGKZj+EC3MQL+JJDQAJy8BAEowpHFY4qHGiFkIKUzYEFp4o/SKUZ+19ePGbZfzgwGuCjCkcVjlSFHxAKf9pM'
    + 'wKfSANHucRA8gFMZ5zMkq81xt48YfkPKL0gT7eRjNpwKe989QJj45zduR0IbT9D2Y/nl4zjUMb9BaWiy/1xYgN0ragdQwvFnQTJW'
    + 'yznNDqA3hh2OOApgqPv/5kDBBOKKeAcszWuEIALoTGAYeAAA5Fk7Emf1AowAAAAASUVORK5CYII=';
