// Loads each built package the way a consumer would, through the "exports" map in its
// package.json: once with `import` (the ES module build) and once with `require` (the CommonJS
// build). `npm test` cannot catch a broken "exports" map or build, because vitest compiles the
// sources directly. Run `npm run build` first. @holders/native is not checked: node cannot load
// React Native, which is written in Flow.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const expectedExports = {
    '@holders/core': [
        'hold', 'holdValue', 'holdProp', 'Unit', 'Message', 't', 'setTranslators', 'fillPlaceholders', 'choosePlural',
        'chooseLanguage', 'makeTranslator', 'mergeTranslationMaps', 'widgetTranslations',
    ],
    '@holders/core/css': ['StyleEngine', 'parseSelector', 'compileStyleSheets'],
    '@holders/core/react': [
        'initUi', 'e', 'c', 'm', 's', 'reactive', 'useField', 'MessageBox', 'showQuestion', 'showYesNoQuestion',
        'showYesNoCancelQuestion', 'showOkCancelQuestion', 'getMenuKeyAction', 'getTabKeyAction', 'getRovingIndex',
        'runMenuCommand', 'useDragging', 'useHeldStateIfNotHolder', 'useSplitPane', 'computeOverlapSplit',
        'ScrollerContext', 'useScrollBar', 'computeScrollThumb', 'layoutAdornments', 'getAnchorRect', 'placePopup',
    ],
    '@holders/core/mobx': ['mobxReactivityAdapter'],
    '@holders/core/jsx': ['convertJsxTagsToWidgets', 'createElement'],
    '@holders/core/jsx/jsx-runtime': ['jsx', 'jsxs', 'Fragment'],
    '@holders/core/jsx/jsx-dev-runtime': ['jsxDEV', 'Fragment'],
    '@holders/html': [
        'TextBox', 'CheckBox', 'htmlHead', 'installTheme', 'Popup', 'Menu', 'MenuButton', 'ContextMenu', 'Modal',
        'Tabs', 'TabStrip', 'TabPanels', 'ButtonBar', 'getAnchorRect', 'Svg', 'htmlSvg',
        'Draggable', 'SplitPane', 'Scroller', 'HScrollBar', 'VScrollBar', 'GroupBox', 'Expander', 'Separator',
    ],
    '@holders/html-3d': [
        'html3dHead', 'Stage3d', 'Surface3d', 'useSurface3d', 'useStage3d',
        'SplitPane', 'Scroller', 'GroupBox', 'ListBox', 'StageEngine',
        'computeHalfCoveredTilt', 'computeClipInset', 'computeOffAxisFrustum',
        'computeRecessedParallaxOffset',
        'getProceduralNormalTexture', 'getProceduralColorTexture', 'createSurfaceMaterial',
        'LIGHTING_PRESETS',
    ],
    '@holders/html-mui': [
        'htmlMuiHead', 'Field', 'TextBox', 'NumberBox', 'Button', 'Menu', 'Modal', 'Popup', 'TabStrip', 'ListBox',
        'ComboBox', 'DropDownSelect', 'GroupBox', 'Expander',
    ],
    '@holders/tui': ['tuiHead', 'renderTui', 'renderForTest', 'TuiSession', 'Box', 'Text', 'TextInput', 'TextBox'],
};
// Lists, searchable selects, combo boxes and multiple choices
expectedExports['@holders/core/react'].push('useListEditing', 'planRows', 'RowTreeNode', 'findMatches');
expectedExports['@holders/html'].push('ListBox', 'ComboBox', 'DropDownSelect', 'ToggleButtons', 'CheckBoxGroup');
// Hooks that heads built on the HTML head reuse
expectedExports['@holders/html'].push('usePopup', 'useOverlay', 'closeLastOverlay', 'useMenuItems', 'useListBox',
                                      'useComboBox', 'useDropDownSelect', 'useDropDown', 'useVirtualRows', 'SelectList');

for (const [packageName, names] of Object.entries(expectedExports)) {
    const loaded = { import: await import(packageName), require: require(packageName) };
    for (const [how, module] of Object.entries(loaded)) {
        for (const name of names) {
            assert.notEqual(module[name], undefined, `${how} '${packageName}' should give ${name}`);
        }
        if (packageName === '@holders/html-mui') {
            const { e, m, initUi } = how === 'import'
                ? await import('@holders/core/react') : require('@holders/core/react');
            initUi({ heads: module.htmlMuiHead });
            assert.equal(e.TextBox, module.TextBox, `${how} MUI head should install its TextBox`);
            assert.equal(m.Field, module.Field, `${how} MUI head should install its Field`);
        }
        if (packageName === '@holders/tui') {
            // Renders a form in a terminal in memory (which needs Yoga's WebAssembly to load)
            const { e, initUi } = how === 'import' ? await import('@holders/core/react') : require('@holders/core/react');
            const { holdValue } = how === 'import' ? await import('@holders/core') : require('@holders/core');
            const { createElement } = how === 'import' ? await import('react') : require('react');
            initUi({ heads: module.tuiHead });
            const terminal = await module.renderForTest(createElement(e.TextBox, { label: 'Name', value: holdValue('Tank') }),
                                                        { columns: 24, rows: 1 });
            assert.match(terminal.lines()[0], /^Name +Tank$/, `${how} terminal head should render a TextBox`);
            terminal.app.exit();
        }
        if (packageName === '@holders/html') {
            const { e, c, m, s, initUi } = how === 'import'
                ? await import('@holders/core/react') : require('@holders/core/react');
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
assert.equal(require('@holders/core').hold(7).get(), 7, 'the CommonJS build should work, too');

console.log(`check-load: ${Object.keys(expectedExports).join(', ')} load with import and require`);
