---
title: Introduction
slug: /introduction
---

# Hydra

Hydra is a React UI toolkit in which you write a component once, and a **head** renders it: as HTML,
as Material UI, with a 3D backdrop, in React Native, or in a text terminal.

The examples in this manual are live. Pick a tab to see one in another head, or edit its code.

```tsx demo code-below
const name = useHeldState('Tank 7');
const alarms = useHeldState(true);
return (
    <c.FlexCol gap={10}>
        <e.TextBox label="Name" value={name}/>
        <e.CheckBox label="Alarms" value={alarms}/>
        <m.Span>{`${name.get()}: alarms ${alarms.get() ? 'on' : 'off'}`}</m.Span>
    </c.FlexCol>
);
```

The widgets are in three registries: editors (`e`), containers (`c`) and miscellaneous widgets
(`m`). Next, [get started](getting-started.md), look up a widget in the
[API reference](api/index.md), or try something bigger in the [playground](/playground).
You can also use [React components that were not made for Hydra](third-party-components.md), in every head.
