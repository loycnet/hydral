// Loads each built package the way a consumer would, through the "exports" map in its
// package.json: once with `import` (the ES module build) and once with `require` (the CommonJS
// build). `npm test` cannot catch a broken "exports" map or build, because vitest compiles the
// sources directly. Run `npm run build` first. @loyc/hydra-native is not checked: node cannot load
// React Native, which is written in Flow.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const expectedExports = {
    '@loyc/hydra': [
        'hold', 'holdValue', 'holdProp', 'Unit', 'Message', 't', 'setTranslators', 'fillPlaceholders', 'choosePlural',
        'chooseLanguage', 'makeTranslator', 'mergeTranslationMaps', 'widgetTranslations',
        'parseTypedDate', 'formatTime', 'combineDateAndTime', 'parseColorCode', 'convertHslaToColor',
        'colorBlindPresets',
    ],
    '@loyc/hydra/css': ['StyleEngine', 'parseSelector', 'compileStyleSheets'],
    '@loyc/hydra/react': [
        'initUi', 'e', 'c', 'm', 's', 'reactive', 'useField', 'MessageBox', 'showQuestion', 'showYesNoQuestion',
        'showYesNoCancelQuestion', 'showOkCancelQuestion', 'getMenuKeyAction', 'getTabKeyAction', 'getRovingIndex',
        'runMenuCommand', 'useDragging', 'useHeldStateIfNotHolder', 'useSplitPane', 'computeOverlapSplit',
        'ScrollerContext', 'useScrollBar', 'computeScrollThumb', 'layoutAdornments', 'getAnchorRect', 'placePopup',
        'colorCodec', 'useColorBar',
    ],
    // Plain widgets, which register themselves in the registries when imported
    '@loyc/hydra/react/plain': [],
    '@loyc/hydra/react/dateBox': ['PlainDateBox', 'DatePicker', 'dateCodec'],
    '@loyc/hydra/react/timeBox': ['PlainTimeBox', 'TimePicker'],
    '@loyc/hydra/react/dateTimeBox': ['PlainDateTimeBox'],
    '@loyc/hydra/react/presetColors': ['PlainPresetColors'],
    '@loyc/hydra/react/colorWheel': ['PlainColorWheel'],
    '@loyc/hydra/react/colorBar': ['PlainColorBar'],
    '@loyc/hydra/react/colorChoice': ['PlainColorChoice', 'ColorTextBox'],
    '@loyc/hydra/react/colorSelect': ['PlainColorSelect'],
    '@loyc/hydra/mobx': ['mobxReactivityAdapter'],
    '@loyc/hydra/jsx': ['convertJsxTagsToWidgets', 'createElement'],
    '@loyc/hydra/jsx/jsx-runtime': ['jsx', 'jsxs', 'Fragment'],
    '@loyc/hydra/jsx/jsx-dev-runtime': ['jsxDEV', 'Fragment'],
    '@loyc/hydra-html': [
        'TextBox', 'CheckBox', 'htmlHead', 'installTheme', 'Popup', 'Menu', 'MenuButton', 'ContextMenu', 'Modal',
        'Tabs', 'TabStrip', 'TabPanels', 'ButtonBar', 'getAnchorRect', 'Svg', 'htmlSvg',
        'Draggable', 'SplitPane', 'Scroller', 'HScrollBar', 'VScrollBar', 'GroupBox', 'Expander', 'Separator',
    ],
    '@loyc/hydra-html-3d': [
        'html3dHead', 'Stage3d', 'Surface3d', 'useSurface3d', 'useStage3d',
        'SplitPane', 'Scroller', 'GroupBox', 'ListBox', 'StageEngine',
        'computeHalfCoveredTilt', 'computeClipInset', 'computeOffAxisFrustum',
        'computeRecessedParallaxOffset',
        'getProceduralNormalTexture', 'getProceduralColorTexture', 'createSurfaceMaterial',
        'LIGHTING_PRESETS',
    ],
    '@loyc/hydra-html-mui': [
        'htmlMuiHead', 'Field', 'TextBox', 'NumberBox', 'Button', 'Menu', 'Modal', 'Popup', 'TabStrip', 'ListBox',
        'ComboBox', 'DropDownSelect', 'GroupBox', 'Expander',
    ],
    '@loyc/hydra-tui': ['tuiHead', 'renderTui', 'renderForTest', 'TuiSession', 'Box', 'Text', 'TextInput', 'TextBox'],
    '@loyc/hydra-tui/browser': ['TuiBrowserHost'],
    // One module per icon, through the "./*" pattern in "exports"
    '@loyc/hydra-icons/CheckCircle': ['default'],
    '@loyc/hydra-icons-more/Icon3dRotation': ['default'],
};
// Lists, searchable selects, combo boxes and multiple choices
expectedExports['@loyc/hydra/react'].push('useListEditing', 'planRows', 'RowTreeNode', 'findMatches');
expectedExports['@loyc/hydra-html'].push('ListBox', 'ComboBox', 'DropDownSelect', 'ToggleButtons', 'CheckBoxGroup');
// Hooks that heads built on the HTML head reuse
expectedExports['@loyc/hydra-html'].push('usePopup', 'useOverlay', 'closeLastOverlay', 'useMenuItems', 'useListBox',
                                      'useComboBox', 'useDropDownSelect', 'useDropDown', 'useVirtualRows', 'SelectList');

for (const [packageName, names] of Object.entries(expectedExports)) {
    const loaded = { import: await import(packageName), require: require(packageName) };
    for (const [how, module] of Object.entries(loaded)) {
        for (const name of names) {
            assert.notEqual(module[name], undefined, `${how} '${packageName}' should give ${name}`);
        }
        const plainModule = packageName.split('/react/')[1];
        const plainEntry = plainModule === 'plain' ? 'DateBox'
            : plainModule && plainModule[0].toUpperCase() + plainModule.slice(1);
        if (plainEntry) {
            const { e } = how === 'import' ? await import('@loyc/hydra/react') : require('@loyc/hydra/react');
            assert.doesNotThrow(() => e[plainEntry]({}), `${how} '${packageName}' should register e.${plainEntry}`);
        }
        if (packageName === '@loyc/hydra-html-mui') {
            const { e, m, initUi } = how === 'import'
                ? await import('@loyc/hydra/react') : require('@loyc/hydra/react');
            initUi({ heads: module.htmlMuiHead });
            assert.equal(e.TextBox, module.TextBox, `${how} MUI head should install its TextBox`);
            assert.equal(m.Field, module.Field, `${how} MUI head should install its Field`);
        }
        if (packageName === '@loyc/hydra-icons/CheckCircle') {
            assert.deepEqual(module.default.layers.map(layer => layer.color), ['faint', undefined],
                             `${how} '${packageName}' should give a faint layer and a main layer`);
        }
        if (packageName === '@loyc/hydra-tui') {
            // Renders a form in a terminal in memory (which needs Yoga's WebAssembly to load)
            const { e, initUi } = how === 'import' ? await import('@loyc/hydra/react') : require('@loyc/hydra/react');
            const { holdValue } = how === 'import' ? await import('@loyc/hydra') : require('@loyc/hydra');
            const { createElement } = how === 'import' ? await import('react') : require('react');
            initUi({ heads: module.tuiHead });
            const terminal = await module.renderForTest(createElement(e.TextBox, { label: 'Name', value: holdValue('Tank') }),
                                                        { columns: 24, rows: 1 });
            assert.match(terminal.lines()[0], /^Name +Tank$/, `${how} terminal head should render a TextBox`);
            terminal.app.exit();
        }
        if (packageName === '@loyc/hydra-html') {
            const { e, c, m, s, initUi } = how === 'import'
                ? await import('@loyc/hydra/react') : require('@loyc/hydra/react');
            initUi({ heads: module.htmlHead });
            assert.equal(s.Defs, 'defs', `${how} head should install the SVG defs tag`);
            assert.equal(typeof s.Path, 'function', `${how} head should install its SVG path`);
            for (const [registry, names] of [
                [e, ['TextBox']],
                [c, ['Popup', 'Modal', 'Tabs', 'TabPanels', 'ButtonBar', 'SplitPane', 'Scroller', 'GroupBox', 'Expander']],
                [m, ['Svg', 'Menu', 'MenuButton', 'ContextMenu', 'TabStrip',
                     'Draggable', 'Separator', 'HScrollBar', 'VScrollBar']],
            ]) {
                for (const name of names)
                    assert.equal(registry[name], module[name], `${how} head should install ${name}`);
            }
        }
    }
}
assert.equal(require('@loyc/hydra').hold(7).get(), 7, 'the CommonJS build should work, too');

console.log(`check-load: ${Object.keys(expectedExports).join(', ')} load with import and require`);
