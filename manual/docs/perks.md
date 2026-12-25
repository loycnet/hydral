# Perks

## Test a screen as text

Render a component in memory with the terminal head. A test, a developer or a coding agent can
read the entire screen as a string, search it, and send keys or clicks. No terminal window,
browser or screenshot is needed. Use Node.js 22.12+ with React 19.3 and `@loyc/hydral-tui`.

```tsx
import { holdValue } from '@loyc/hydral';
import { e, initUi } from '@loyc/hydral/react';
import { renderForTest, tuiHead } from '@loyc/hydral-tui';
import assert from 'node:assert/strict';

initUi({ heads: tuiHead });
const name = holdValue('');
const page = await renderForTest(<e.TextBox label="Name" value={name} autoFocus/>,
                                 { columns: 40, rows: 5 });
try {
    await page.type('Ada');
    console.log(page.screen());
    assert.ok(page.screen().includes('Ada'));
    assert.equal(name.get(), 'Ada');
} finally {
    page.app.exit();
}
```

Use `page.lines()` for individual rows, `await page.press('Tab', 'Enter')` for keys,
`await page.paste(text)` for pasted input and `await page.click(column, row)` for a cell.
Coordinates start at zero. After changes outside those actions, call `await page.settle()`.

This tests the real terminal rendering of your shared components. Keep browser and device
tests for platform layout, accessibility and gestures. Run heads in separate test modules
with isolated registries when testing the same component in several heads.

## Choose the size of your bundle

[Partial heads](bundle-size.mdx#partial-heads) include the dependencies of the widgets you
select. Compare their measured sizes with the full HTML head and manually selected widgets.

## Share the model and its validation

[Bind a nested form](guides/holders.md#validating-a-nested-form) once and try it in every head.
The same validation message follows a property from a desktop form to a terminal session.
