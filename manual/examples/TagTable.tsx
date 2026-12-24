import { c, e, m, useHeldState } from '@loyc/hydral/react';

const rows = [
    ['<div>, <p>', 'c.Div'],
    ['<span>, <b>, <strong>, <i>, <em>, <u>, <s>, <code>, <small>, <mark>', 'm.Span'],
    ['<h1> to <h6>', 'm.Heading'],
    ['<br>', 'A line break'],
    ['<table>, <tr>, <td>, <th>', 'c.Grid, c.GridRow, c.Div'],
    ['<thead>, <tbody>, <tfoot>', 'Nothing: they only group rows'],
    ['<a>, <img>, <progress>', 'm.Link, m.Image, m.ProgressBar'],
];

const style = { columnGap: 20, '& GridRow': { borderBottom: '1px solid var(--h-line, #afb8c1)' } };

function TagTable() {
    return (
        <c.Grid columns="1fr 1fr" style={style}>
            <c.GridRow>
                <c.Div class="th">The component renders</c.Div>
                <c.Div class="th">Hydral makes</c.Div>
            </c.GridRow>
            {rows.map(([tags, widgets]) => (
                <c.GridRow key={tags}>
                    <c.Div><m.Span class="code">{tags}</m.Span></c.Div>
                    <c.Div>{widgets}</c.Div>
                </c.GridRow>
            ))}
        </c.Grid>
    );
}
