/** @jsxImportSource @loyc/hydral/jsx */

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

function HtmlTagTable() {
    return (
        <table columns="1fr 1fr" style={style}>
            <thead>
                <tr>
                    <th>The component renders</th>
                    <th>Hydral makes</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(([tags, widgets]) => (
                    <tr key={tags}>
                        <td><code>{tags}</code></td>
                        <td>{widgets}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
