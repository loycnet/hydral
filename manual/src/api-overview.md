# API Reference

## Package & subpath map

| Subpath | Audience | Contents |
|---|---|---|
| `@loyc/hydral` | App & library code (React-free) | `Holder`, `ReadOnlyHolder`, `Codec`, `hold*`, reactivity adapter, `Message` / `ValidationIssues`, `Unit`, `parse*Input` / `format*`, colors, translation (`t`), and generic geometry types (`PointOrRect`, `EdgeRect`, `Insets`, `Size`, `Direction`, `Matrix2D`). |
| `@loyc/hydral/react` | App & library code | Registries (`e`, `c`, `m`, `s`), `initUi`, `installTheme`, `composeHeads`, component `*Props` contracts, `ComponentExtras`, subtree contexts, `useHeldState*`, `reactive`, `MessageBox`, `colorCodec`, and portable SVG/drawing types. |
| `@loyc/hydral/impl` | Head authors & low-level widgets | Head-neutral `*Logic` hooks (`useField`, `useTextEditing`, `useListEditing`, `useSplitPane`, ...), layout and virtualization helpers (`layOutAdornments`, `placePopup`, `ListRowLayout`, `SumTree`), styling-engine integration, and internal utility types (`nully`, `Optionalize`, `CoreStyleProps`, `ControlAria`, `UntypedEditorProps`, `UntypedHolder`, `AnyComponent`). |
| `@loyc/hydral/css` | App, library & head authors | Style language types (`StyleSheet`, `StyleProperties`, `StyleProps`, `StyleExtras`), `addDefaultStyles`, `compileStyleSheets`, and `StyleEngine`. |
| `@loyc/hydral/jsx` | Apps using third-party HTML components | JSX runtime and tag conversion (`convertJsxTagsToWidgets`, `addTagConversions`). |
| `@loyc/hydral/mobx` | Apps using MobX | `mobxReactivityAdapter`. |

## Naming conventions

Hydral uses predictable names so you can tell from a symbol's name where it belongs in the API.

### Interfaces and types

| Role | Pattern | Examples |
|---|---|---|
| Component props | `<Component>Props` (includes `ComponentExtras.<Component>`) | `TextBoxProps`, `ButtonProps`, `FieldEditorFrameProps`, `SplitPaneProps` |
| Shared category / mixin props | `<Category>Props` | `ElementProps`, `ElementEventProps`, `ElementAccessibilityProps`, `EditorProps`, `StringEditorProps`, `NumberEditorProps`, `BooleanEditorProps`, `ChoiceEditorProps`, `TextEntryProps`, `ParsedTextEntryProps`, `NoneOptionProps`, `CodecProps` |
| Head-specific prop extensions | `ComponentExtras.<Component>`, `StyleExtras` | `declare module '@loyc/hydral/react' { namespace ComponentExtras { interface Button { ... } } }` |
| Head-neutral hook return types (`@loyc/hydral/impl`) | `*Logic` | `FieldLogic`, `TextEditLogic`, `NumberEditLogic`, `ListEditLogic`, `SplitPaneLogic`, `ScrollBarLogic`, `DragLogic` |
| Optional argument bags | `*Options` (`*Config` when required fields dominate) | `HoldOptions`, `UiOptions`, `FormatNumberOptions`, `PlacePopupOptions`, `TuiOptions`, `StageEngineConfig` |
| React context values | `<Name>Context` + `<Name>ContextValue` | `ScrollerContext` / `ScrollerContextValue`, `GridContext` / `GridContextValue`, `TuiContextValue` |
| Collection items & descriptors | `*Item`, `*Command`, `*Layer`, `*Row`, `*Side`, `*Data`, `*Button` | `TabItem`, `MenuItem`, `MenuCommand`, `IconLayer`, `SelectRow`, `SplitPaneSide`, `IconData`, `ModalButton` |
| Portable DOM-free events | `Element<Kind>Event`, `ElementEventProps` | `ElementPointerEvent`, `ElementKeyEvent`, `ElementMouseEvent`, `ElementWheelEvent`, `ModifierKeys`, `KeyPress` |
| Generic geometry & primitives | Domain-free geometric names | `PointOrRect`, `EdgeRect`, `Insets`, `Size`, `Direction`, `Matrix2D`, `Hsla`, `ColorChannel` |
| Function types | `*Func` | `MessageBoxFunc`, `JsxFunc`, `JsxDevFunc`, `CreateElementFunc` |

### Functions, props, and constants

- **Holders (`hold*`):** `hold`, `holdValue`, `holdProp`, `holdProps`, `holdTree`, `holdWithUnit`, and `mapHolder` create or adapt holders.
- **React hooks (`use*`):** App-facing hooks (`useHeldState`, `useHeldStateIfMissing`, `useHeldStateIfNotHolder`, `useMessageBox`) live in `@loyc/hydral/react`; widget-implementation hooks (`useField`, `useListEditing`, `useSplitPane`, ...) live in `@loyc/hydral/impl` and return `*Logic` objects.
- **Queries and parsers:** Pure queries start with `get*`, `is*`, `are*`, or `has*`. Locale-aware text parsers are named `parse*Input` (`parseNumericInput`, `parseDateInput`, `parseTimeInput`, `parseDateTimeInput`).
- **Factories (`make*`):** Plain factories use `make*` (`makeReactiveState`, `makeTranslator`, `makeGenericEditors`, `makeSvgDrawing`, `makeSurfaceMaterial`).
- **Global configuration:** `set*` replaces a global setting (`setReactivityAdapter`, `setTranslators`, `setLanguage`); `addDefault*` registers overridable library defaults (`addDefaultStyles`, `addDefaultTranslations`); `installTheme` registers an active theme layer.
- **Forwarded child props (`in<Child>`):** Props that forward settings to an internal sub-element use the `in` prefix (such as `SplitPaneProps.inSeparator`).
- **Boolean props:** Adjective and verb flags omit `is` (`disabled`, `readOnly`, `autoFocus`, `searchable`, `keepMounted`); noun stems keep `is` (`isPassword`) so the prop is not mistaken for a value.
- **Head prefixes:** Props added by a head via `ComponentExtras` and head-specific exports carry a head prefix (`html*`, `mui*`, `native*`, `tui*`, `*3d`) so heads never collide.
- **Constants:** Pure value and preset constants use `PascalCase` (`ColorBlindPresets`, `MsPerMinute`, `MsPerDay`, `LongPressMs`, `TapSlop`, `LightingPresets`, `CellWidth`). Registries, heads, adapters, codecs, style sheets, and translation maps use `camelCase`.
