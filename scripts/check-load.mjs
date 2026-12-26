// Loads each built package the way a consumer would, through the "exports" map in its
// package.json: with `import`, and with `require`, which gives the same ES modules. `npm test` cannot catch a broken "exports" map or build, because vitest compiles the
// sources directly. Run `npm run build` first. @loyc/hydral-native is not checked: node cannot load
// React Native, which is written in Flow.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const expectedExports = {
    '@loyc/hydral': [
        'hold', 'holdValue', 'holdProp', 'makeReactiveState', 'setReactivityAdapter', 'Unit', 'Message', 't',
        'setTranslators', 'fillPlaceholders', 'choosePlural',
        'chooseLanguage', 'makeTranslator', 'mergeTranslationMaps', 'widgetTranslations', 'addDefaultTranslations',
        'dateTranslations', 'colorTranslations',
        'parseDateInput', 'formatTime', 'combineDateAndTime', 'parseColorCode', 'convertHslaToColor',
        'ColorBlindPresets',
    ],
    '@loyc/hydral/css': ['StyleEngine', 'parseSelector', 'compileStyleSheets', 'addDefaultStyles',
                          'addStyleRewrites', 'addStyleProperties'],
    // Registers the names of CSS's colors when imported
    '@loyc/hydral/css/namedColors': [],
    '@loyc/hydral/react': [
        'composeHeads', 'initUi', 'installTheme', 'e', 'c', 'm', 's', 'reactive', 'MessageBox', 'showQuestion',
        'showYesNoQuestion', 'showYesNoCancelQuestion', 'showOkCancelQuestion',
        'useHeldStateIfNotHolder', 'useHeldStateIfMissing', 'ScrollerContext', 'colorCodec', 'findMatches',
        'SvgGradients',
    ],
    '@loyc/hydral/impl': [
        'useField', 'getMenuKeyAction', 'getTabKeyAction', 'getRovingIndex',
        'runMenuCommand', 'useDragging', 'useSplitPane', 'computeOverlapSplit',
        'useScrollBar', 'computeScrollThumb', 'layOutAdornments', 'getEdgeRect', 'placePopup',
        'useColorBar', 'useListEditing', 'planRows', 'RowTreeNode',
    ],
    // Plain widgets, which register themselves in the registries when imported
    '@loyc/hydral/react/plain': [],
    '@loyc/hydral/react/dateBox': ['PlainDateBox', 'DatePicker', 'dateCodec'],
    '@loyc/hydral/react/timeBox': ['PlainTimeBox', 'TimePicker'],
    '@loyc/hydral/react/dateTimeBox': ['PlainDateTimeBox'],
    '@loyc/hydral/react/presetColors': ['PlainPresetColors'],
    '@loyc/hydral/react/colorWheel': ['PlainColorWheel'],
    '@loyc/hydral/react/colorBar': ['PlainColorBar'],
    '@loyc/hydral/react/colorChoice': ['PlainColorChoice', 'ColorTextBox'],
    '@loyc/hydral/react/colorSelect': ['PlainColorSelect'],
    '@loyc/hydral/mobx': ['mobxReactivityAdapter'],
    '@loyc/hydral/jsx': ['convertJsxTagsToWidgets', 'createElement', 'addTagConversions'],
    '@loyc/hydral/jsx/jsx-runtime': ['jsx', 'jsxs', 'Fragment'],
    '@loyc/hydral/jsx/jsx-dev-runtime': ['jsxDEV', 'Fragment'],
    '@loyc/hydral-html/partial-heads': ['Select', 'TextBox', 'FlexCol', 'Button', 'Translations'],
    '@loyc/hydral-html': [
        'TextBox', 'CheckBox', 'htmlHead', 'htmlHeadWithoutTranslations', 'htmlLazyHead',
        'htmlLazyHeadWithoutTranslations', 'installTheme', 'Popup', 'Menu', 'MenuButton', 'ContextMenu', 'Modal',
        'Tabs', 'TabStrip', 'TabPanels', 'ButtonBar', 'getEdgeRect', 'Svg', 'htmlSvg',
        'Draggable', 'SplitPane', 'Scroller', 'HScrollBar', 'VScrollBar', 'GroupBox', 'Expander', 'Separator',
    ],
    '@loyc/hydral-html-3d': [
        'html3dHead', 'Stage3d', 'Surface3d', 'useSurface3d', 'useStage3d',
        'SplitPane', 'Scroller', 'GroupBox', 'ListBox', 'StageEngine',
        'computeHalfCoveredTilt', 'computeClipInset', 'computeOffAxisFrustum',
        'computeRecessedParallaxOffset',
        'getProceduralNormalTexture', 'getProceduralColorTexture', 'makeSurfaceMaterial',
        'LightingPresets',
    ],
    '@loyc/hydral-html-mui': [
        'htmlMuiHead', 'FieldEditorFrame', 'TextBox', 'NumberBox', 'Button', 'Menu', 'Modal', 'Popup', 'TabStrip',
        'ListBox', 'ComboBox', 'DropDownSelect', 'GroupBox', 'Expander',
    ],
    '@loyc/hydral-tui': ['tuiHead', 'renderTui', 'renderForTest', 'TuiSession', 'Box', 'Text', 'TextInput', 'TextBox'],
    '@loyc/hydral-tui/browser': ['TuiBrowserHost'],
};
// Lists, searchable selects, combo boxes and multiple choices
expectedExports['@loyc/hydral-html'].push('ListBox', 'ComboBox', 'DropDownSelect', 'ToggleButtons', 'CheckBoxGroup');
// Hooks that heads built on the HTML head reuse
expectedExports['@loyc/hydral-html'].push('usePopup', 'useOverlay', 'closeLastOverlay', 'useMenuItems', 'useListBox',
                                      'useComboBox', 'useDropDownSelect', 'useDropDown', 'useVirtualRows', 'SelectList');

for (const [packageName, names] of Object.entries(expectedExports)) {
    const module = await import(packageName);
    assert.equal(require(packageName), module, `require('${packageName}') should give the same module`);
    for (const name of names) {
        assert.notEqual(module[name], undefined, `'${packageName}' should give ${name}`);
    }
    const plainModule = packageName.split('/react/')[1];
    const plainEntry = plainModule === 'plain' ? 'DateBox'
        : plainModule && plainModule[0].toUpperCase() + plainModule.slice(1);
    if (plainEntry) {
        const { e } = await import('@loyc/hydral/react');
        assert.doesNotThrow(() => e[plainEntry]({}), `'${packageName}' should register e.${plainEntry}`);
    }
    if (packageName === '@loyc/hydral/css/namedColors') {
        const { parseColor } = await import('@loyc/hydral/css');
        assert.equal(parseColor('red'), 0xff0000, `'${packageName}' should register red`);
    }
    if (packageName === '@loyc/hydral-html-mui') {
        const { e, m, initUi } = await import('@loyc/hydral/react');
        initUi({ heads: module.htmlMuiHead });
        assert.equal(e.TextBox, module.TextBox, `The MUI head should install its TextBox`);
        assert.equal(m.FieldEditorFrame, module.FieldEditorFrame, `The MUI head should install its FieldEditorFrame`);
    }
    if (packageName === '@loyc/hydral-tui') {
        // Renders a form in a terminal in memory (which needs Yoga's WebAssembly to load)
        const { e, initUi } = await import('@loyc/hydral/react');
        const { holdValue } = await import('@loyc/hydral');
        const { createElement } = await import('react');
        initUi({ heads: module.tuiHead });
        const terminal = await module.renderForTest(createElement(e.TextBox, { label: 'Name', value: holdValue('Tank') }),
                                                    { columns: 24, rows: 1 });
        assert.match(terminal.lines()[0], /^Name +Tank$/, `The terminal head should render a TextBox`);
        terminal.app.exit();
    }
    if (packageName === '@loyc/hydral-html') {
        const { e, c, m, s, initUi } = await import('@loyc/hydral/react');
        initUi({ heads: module.htmlHead });
        assert.equal(s.Defs, 'defs', `htmlHead should install the SVG defs tag`);
        assert.equal(typeof s.Path, 'function', `htmlHead should install its SVG path`);
        for (const [registry, names] of [
            [e, ['TextBox']],
            [c, ['Popup', 'Modal', 'Tabs', 'TabPanels', 'ButtonBar', 'SplitPane', 'Scroller', 'GroupBox', 'Expander']],
            [m, ['Svg', 'Menu', 'MenuButton', 'ContextMenu', 'TabStrip',
                 'Draggable', 'Separator', 'HScrollBar', 'VScrollBar']],
        ]) {
            for (const name of names)
                assert.equal(registry[name], module[name], `htmlHead should install ${name}`);
        }
    }
}

console.log(`check-load: ${Object.keys(expectedExports).join(', ')} load with import and require`);
