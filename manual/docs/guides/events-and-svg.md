# Events, SVG Drawings, and Icons

## Head-neutral widget events

Every widget accepts DOM-style input handlers on its root (`ElementProps`), and SVG shapes inside
`m.Svg` accept the pointer handlers. Their names and fields match a portable subset of DOM events:
HTML heads pass browser events directly, while `@loyc/hydral-native` and `@loyc/hydral-tui` construct
matching events from their platform input.

Supported event groups:

- **Pointer events (`ElementPointerEvent`):** bubbling events (`onPointerDown`, `onPointerMove`,
  `onPointerUp`, `onPointerCancel`, `onPointerOver`, `onPointerOut`) with capture-phase variants
  (`onPointerDownCapture`, etc.), plus non-bubbling `onPointerEnter` and `onPointerLeave` (which
  have no capture variants). Includes `pointerId`, `pointerType` (`'mouse' | 'pen' | 'touch'`),
  `isPrimary`, `clientX`/`clientY`, `pageX`/`pageY`, `button`, `buttons`, and modifier keys
  (`shiftKey`, `ctrlKey`, `altKey`, `metaKey`).
- **Pointer capture:** `event.currentTarget` exposes `setPointerCapture(pointerId)`,
  `releasePointerCapture(pointerId)`, and `hasPointerCapture(pointerId)` across every head, so drag
  gestures keep receiving move and up events even after the pointer leaves the element.
- **Click, context menu, and wheel:** `onClick`, `onContextMenu` (right-click on desktop, long
  press on touch screens), and `onWheel` (`ElementWheelEvent` with `deltaX`, `deltaY`, `deltaMode`).
- **Keyboard and focus:** `onKeyDown`, `onKeyUp` (`ElementKeyEvent` with `key`, `code`, `repeat`,
  and modifiers), `onFocus`, and `onBlur`.
- **Multi-touch (`ElementTouchEvent`):** `onTouchStart`, `onTouchMove`, `onTouchEnd`,
  `onTouchCancel` with `touches`, `targetTouches`, and `changedTouches` for multi-finger gestures
  such as pinch-to-zoom.

Every event provides `stopPropagation()`, `preventDefault()`, and `defaultPrevented`. Heads that
cannot deliver a particular event (for example, `onTouchStart` in a terminal) simply never call its
handler.

```tsx
import { c, type ElementPointerEvent } from '@loyc/hydral/react';

function DragSurface() {
  const onDown = (ev: ElementPointerEvent) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const onMove = (ev: ElementPointerEvent) => {
    if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
      // Track ev.clientX, ev.clientY in layout pixels
    }
  };
  return <c.Div onPointerDown={onDown} onPointerMove={onMove} style={{ height: 120 }}/>;
}
```

## SVG drawings (`m.Svg` and the `s` registry)

Use `<m.Svg>` as the drawing surface and elements from the `s` registry (`s.G`, `s.Path`,
`s.Circle`, `s.Rect`, `s.Ellipse`, `s.Line`, `s.Polyline`, `s.Polygon`, `s.Text`, `s.TSpan`,
`s.TextPath`, `s.Image`, `s.Defs`, `s.Symbol`, `s.Use`, `s.ClipPath`, `s.Mask`, `s.Pattern`,
`s.LinearGradient`, `s.RadialGradient`, `s.Stop`) inside it. Using `s.*` instead of raw `<svg>` /
`<path>` tags makes drawings portable across HTML, MUI, React Native (`react-native-svg`),
and terminals.

In a terminal (`@loyc/hydral-tui`), a drawing becomes the line, block and braille characters that look
most like it, at 10 by 20 layout pixels per character. Terminals with the kitty graphics protocol (such as kitty,
Ghostty and WezTerm) show it as an image instead, behind its text; the option `backend` of `renderTui` chooses
one or the other, and `imagePixelsPerCell` the resolution. For the terminals without images:

- Make drawings large, with thick lines. If a drawing is too small to be readable, give `<m.Svg>` a
  `fallback` such as `▁▃▅▇`, which terminals show instead. For icons, use `<m.Icon>`, which shows
  its `terminalText` or `terminalEmoji`.
- Choose the size and `viewBox` of a small drawing so that its main edges fall on the borders of characters,
  or halfway between them. For example, a door 4 units wide is sharp if a character is 4 units wide and the
  door starts where a character does, but blurs into its neighbors if it covers parts of two characters.
- `s.Text` and `s.TSpan` become ordinary characters, whatever their font size and rotation. They
  always show on top of the drawing's shapes, and clips do not cut them. `s.TextPath` shows nothing.
- Clicks and other pointer events reach shapes, but only as precisely as a character's cell.
- The renderer, [resvg](https://github.com/yisibl/resvg-js) in WebAssembly (2.5 MB), loads when the first
  drawing appears, so that drawing shows a moment later than the rest.

### Styling SVG parts from the style sheet

Give any `s.*` shape or group a `part` name (and optional `partStates` such as `['pressed']`) and
paint it with `fill="currentColor"` or `stroke="currentColor"`. The active style sheet or the
surface's `style` prop then supplies its color — including CSS custom properties like
`var(--h-accent)`:

```tsx
import { m, s } from '@loyc/hydral/react';

function StatusBadge({ active }: { active: boolean }) {
  return (
    <m.Svg viewBox="0 0 24 24" style={{
      width: 24,
      height: 24,
      '& dot': { color: '#888' },
      '& dot:active': { color: 'var(--h-accent)' },
    }}>
      <s.Circle cx={12} cy={12} r={8} part="dot" partStates={active ? ['active'] : undefined}
                fill="currentColor"/>
    </m.Svg>
  );
}
```

### Inline gradients

Pass `linearGradient(...colors)` or `radialGradient(...colors)` directly to `fill` or `stroke`
instead of manually managing `<s.Defs>` IDs. `m.Svg` generates unique gradient IDs for the shapes in
its own JSX, as in the example below. If you write a component that returns shapes with inline gradients,
wrap its output in `<SvgGradients>`:

```tsx
import { linearGradient, m, s } from '@loyc/hydral/react';

const tankFill = linearGradient('#38bdf8', '#0284c7');

<m.Svg viewBox="0 0 100 40" style={{ width: 100, height: 40 }}>
  <s.Rect x={2} y={2} width={96} height={36} rx={6} fill={tankFill}/>
</m.Svg>
```

### ViewBox hit testing (`DrawingHandle`)

Attach a `ref` (`Ref<DrawingHandle>`) to `<m.Svg>` to query shapes in `viewBox` coordinates
independently of DOM hit testing:

- `drawing.hitTest(x, y, options?)` returns the frontmost `DrawingHit` (`{ type, id? }`).
- `drawing.hitTestAll(x, y, options?)` returns all hits from front to back.
- `drawing.contains(id, x, y)` tests a named shape even when another shape covers it.
- `drawing.getScreenCTM()` converts between `viewBox` and pointer client coordinates:
  `drawing.getScreenCTM()?.inverse().transformPoint({ x: ev.clientX, y: ev.clientY })`.

```tsx
import { useRef } from 'react';
import { m, s, type DrawingHandle, type ElementPointerEvent } from '@loyc/hydral/react';

function InteractiveDiagram() {
  const drawing = useRef<DrawingHandle>(null);
  const onPointerDown = (ev: ElementPointerEvent) => {
    const pt = drawing.current?.getScreenCTM()?.inverse().transformPoint({ x: ev.clientX, y: ev.clientY });
    if (pt) {
      const hit = drawing.current?.hitTest(pt.x, pt.y);
      if (hit?.id)
        console.log('Hit shape:', hit.id);
    }
  };
  return (
    <m.Svg ref={drawing} viewBox="0 0 100 100" onPointerDown={onPointerDown} style={{ width: 100, height: 100 }}>
      <s.Circle id="valve" cx={50} cy={50} r={30} fill="#0a66c2"/>
    </m.Svg>
  );
}
```

## Icons (`m.Icon` and `@loyc/hydral-icons`)

`<m.Icon icon={...}/>` draws an `IconData` object in the color of surrounding text (`currentColor`)
on HTML, MUI, and React Native, and renders its `terminalText` (or `terminalEmoji`) in `@loyc/hydral-tui`:

```tsx
import CheckCircle from '@loyc/hydral-icons/CheckCircle';
import { m } from '@loyc/hydral/react';

<m.Icon icon={CheckCircle}/>                           // hidden from screen readers
<m.Icon icon={CheckCircle} aria-label="Done" size={24}/>
```

`@loyc/hydral-icons` holds the 1,000 most popular Material Icons and Material Symbols (one module
per icon so bundlers such as Metro only include icons you import); `@loyc/hydral-icons-more` holds
the remaining 3,233 icons with the same naming convention. [Search both packages](../icons.mdx) by name or meaning.

## Further reading

See [docs/design/widgets.md](https://github.com/loycnet/hydral/blob/master/docs/design/widgets.md) for per-head event delivery details, SVG rendering
notes, and icon styling rules.
