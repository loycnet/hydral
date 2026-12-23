import type { Holder } from '@loyc/hydral';
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import {
    c, e, initUi, m, MessageBoxProvider, reactive, useHeldState,
} from '@loyc/hydral/react';
import { useMeasurement } from '@loyc/hydral-html';
import { useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';

import { LayoutDemo } from '../../hydral-html/demo/LayoutDemo.js';
import { ListsDemo } from '../../hydral-html/demo/ListsDemo.js';
import { OverlaysDemo } from '../../hydral-html/demo/OverlaysDemo.js';
import {
    html3dHead, Stage3d, type BumpTextureKind, type LightingMode, type SurfaceMaterialOptions,
} from '../src/index.js';

initUi({ heads: html3dHead, reactivity: mobxReactivityAdapter });

interface ChatMessage {
    id: number;
    author: string;
    self?: boolean;
    text: string;
}

const INITIAL_MESSAGES: ChatMessage[] = [
    {
        id: 1, author: 'Ada',
        text: 'Move your mouse across the window — the camera shifts in off-axis parallax so specular '
            + 'highlights glide across this bump-mapped wall without making text or buttons hard to hit.',
    },
    {
        id: 2, author: 'You', self: true,
        text: 'Nice! And notice the two sconce lamps mounted along the top rim of the chat container '
            + 'and outer bezel.',
    },
    {
        id: 3, author: 'Ada',
        text: 'Try clicking the Inspector pane on the right (or dragging the separator so both panes '
            + 'overlap). Whichever pane is covered leans back around its outer edge just enough to leave '
            + 'half of the overlap hidden.',
    },
    {
        id: 4, author: 'Ada',
        text: 'Toggle Light / Dark mode in the top bar: the wall uses the exact same neutral #d4d9e0 '
            + 'material albedo — only the room lights and font colors change!',
    },
    {
        id: 5, author: 'You', self: true,
        text: 'And because the foreground is real @loyc/hydral-html, you can drag-select this text, use '
            + 'Ctrl+F, and scroll with the stumpy scrollbars.',
    },
    {
        id: 6, author: 'Ada',
        text: 'Scroll down or turn on Scroll-Synced Texture in the Inspector so the plaster/fabric '
            + 'relief travels with the messages.',
    },
    {
        id: 7, author: 'Ada',
        text: 'Switch to the "Existing HTML Demo" tab above to see LayoutDemo, OverlaysDemo, and '
            + 'ListsDemo from @loyc/hydral-html running unmodified inside Stage3d.',
    },
    {
        id: 8, author: 'You', self: true,
        text: 'Try lowering Roughness to ~0.22 in Dark mode and switching Bump Texture between '
            + 'plaster, fabric, leather, and brushed.',
    },
    {
        id: 9, author: 'Ada',
        text: 'In Phase 2 we can also pipe light positions to CSS custom properties for matching '
            + 'specular rims on buttons and stumpy scrollbar thumbs.',
    },
];

const TEXTURE_KINDS: readonly BumpTextureKind[] = [
    'plaster', 'wood', 'marble', 'fabric', 'grain', 'brushed', 'leather', 'none',
];

const DemoApp = reactive(function DemoApp() {
    const tab = useHeldState<'showcase' | 'existing'>('showcase');
    const mode = useHeldState<LightingMode>('dark');
    const orientation = useHeldState<'horizontal' | 'vertical'>('horizontal');
    const bezel = useHeldState(true);
    const showLightFixtures = useHeldState(true);
    const forceFallback = useHeldState(false);
    const containerLights = useHeldState(true);
    const scrollSync = useHeldState(true);
    const texturedListBoxes = useHeldState(false);
    const stageTexture = useHeldState<BumpTextureKind>('grain');
    const bumpKind = useHeldState<BumpTextureKind>('plaster');
    const textureSeed = useHeldState(7);
    const bumpScale = useHeldState(0.95);
    const roughness = useHeldState(0.32);
    const metalness = useHeldState(0.12);
    const fovDeg = useHeldState(40);
    const positionSkew = useHeldState(0.45);
    const parallaxStrength = useHeldState(60);
    const lightIntensity = useHeldState(1.15);
    const maxLeanDeg = useHeldState(65);
    const chatPrefWidth = useHeldState(760);
    const inspectorPrefWidth = useHeldState(540);
    const chatPrefHeight = useHeldState(380);
    const inspectorPrefHeight = useHeldState(300);
    const splitWrapRef = useRef<HTMLDivElement>(null);
    const [splitBox] = useMeasurement(
        () => ({
            width: splitWrapRef.current?.clientWidth ?? 0,
            height: splitWrapRef.current?.clientHeight ?? 0,
        }),
        { width: 0, height: 0 },
        () => [splitWrapRef.current],
    );
    const draft = useHeldState('');
    const messages = useHeldState<ChatMessage[]>(INITIAL_MESSAGES);

    const kindVal = bumpKind.get();
    const stageKindVal = stageTexture.get();
    const seedVal = Math.round(textureSeed.get());
    const scaleVal = bumpScale.get();
    const roughVal = roughness.get();
    const metalVal = metalness.get();
    const syncVal = scrollSync.get();
    const lightsVal = containerLights.get();
    const listTexVal = texturedListBoxes.get();

    const stageSurface = useMemo<SurfaceMaterialOptions>(() => ({
        bumpKind: stageKindVal,
        bumpScale: stageKindVal === 'marble' ? 0.55 : 0.65,
        roughness: stageKindVal === 'marble' ? 0.24 : 0.48,
        metalness: 0.06,
        seed: seedVal,
        zOffset: -56,
    }), [stageKindVal, seedVal]);

    const chatSurface = useMemo<SurfaceMaterialOptions>(() => ({
        bumpKind: kindVal,
        bumpScale: scaleVal,
        roughness: roughVal,
        metalness: metalVal,
        seed: seedVal,
        zOffset: -20,
        scrollSync: syncVal,
        lights: lightsVal ? 'auto' : false,
    }), [kindVal, scaleVal, roughVal, metalVal, seedVal, syncVal, lightsVal]);

    const paneBackdrop = useMemo<SurfaceMaterialOptions>(() => ({
        bumpKind: stageKindVal,
        bumpScale: 0.5,
        roughness: stageKindVal === 'marble' ? 0.26 : 0.46,
        metalness: 0.08,
        seed: seedVal,
        zOffset: -26,
        lights: false,
    }), [stageKindVal, seedVal]);

    const stageContainerDefaults = useMemo(() => ({
        scroller: {
            bumpKind: kindVal,
            bumpScale: scaleVal * 0.8,
            roughness: roughVal,
            metalness: metalVal,
            seed: seedVal,
            zOffset: -20,
            scrollSync: syncVal,
            lights: lightsVal ? 'auto' as const : false as const,
        },
        groupBox: {
            bumpKind: stageKindVal, bumpScale: 0.5,
            roughness: stageKindVal === 'marble' ? 0.26 : 0.48,
            metalness: 0.06, seed: seedVal, zOffset: -18, lights: false as const,
        },
        splitPane: {
            bumpKind: stageKindVal, bumpScale: 0.5,
            roughness: stageKindVal === 'marble' ? 0.26 : 0.44,
            metalness: 0.08, seed: seedVal, zOffset: -26, lights: false as const,
        },
        listBox: listTexVal
            ? {
                bumpKind: kindVal, bumpScale: 0.55,
                roughness: roughVal, metalness: metalVal,
                seed: seedVal, zOffset: -16, scrollSync: true, lights: false as const,
            }
            : false as const,
    }), [kindVal, stageKindVal, seedVal, scaleVal, roughVal, metalVal, syncVal, lightsVal, listTexVal]);

    const sendMessage = () => {
        const text = draft.get().trim();
        if (text) {
            const list = messages.get();
            messages.set([...list, { id: list.length + 1, author: 'You', self: true, text }]);
            draft.set('');
        }
    };

    const isHorizontal = orientation.get() === 'horizontal';
    const activeChatPref = isHorizontal ? chatPrefWidth : chatPrefHeight;
    const activeInspectorPref = isHorizontal ? inspectorPrefWidth : inspectorPrefHeight;
    const splitAxisSize = isHorizontal ? splitBox.width : splitBox.height;
    const minPaneSize = isHorizontal ? 135 : 95;
    const minOtherVisible = isHorizontal ? 120 : 95;
    const maxPaneSize = splitAxisSize > 0
        ? Math.max(1, splitAxisSize - Math.min(minOtherVisible, Math.floor(splitAxisSize * 0.35)))
        : Infinity;
    const effectiveMinSize = Math.min(minPaneSize, maxPaneSize);
    const chatSplitSize = capOverlapPaneHolder(activeChatPref, maxPaneSize);
    const inspectorSplitSize = capOverlapPaneHolder(activeInspectorPref, maxPaneSize);
    const splitSideProps = isHorizontal
        ? {
            left: { size: chatSplitSize, minSize: effectiveMinSize },
            right: { size: inspectorSplitSize, minSize: effectiveMinSize },
        }
        : {
            top: { size: chatSplitSize, minSize: effectiveMinSize },
            bottom: { size: inspectorSplitSize, minSize: effectiveMinSize },
        };

    return (
        <Stage3d mode={mode.get()}
                 bezel={bezel.get()}
                 showLightFixtures={showLightFixtures.get()}
                 fallback={forceFallback.get() ? true : 'auto'}
                 fov={fovDeg.get()}
                 positionSkew={positionSkew.get()}
                 parallaxStrength={parallaxStrength.get()}
                 lightIntensityScale={lightIntensity.get()}
                 maxLeanAngle={(maxLeanDeg.get() * Math.PI) / 180}
                 stageSurface={stageSurface}
                 containerDefaults={stageContainerDefaults}
                 scrollable={tab.get() === 'existing'}
                 style={{ width: '100%', height: '100%' }}>
            <c.FlexRow className="demo-topbar" gap={16}
                       style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <c.FlexRow gap={12}>
                    <span className="demo-title">@loyc/hydral-html-3d — Phase 1</span>
                    <e.SegmentedControl label="View" labelPlacement="none" value={tab}
                                        options={['showcase', 'existing'] as const}
                                        optionLabel={v => (v === 'showcase'
                                            ? 'Chat & SplitPane' : 'Existing HTML Demo')}/>
                </c.FlexRow>
                <c.FlexRow gap={12} style={{ flexWrap: 'wrap' }}>
                    <e.SegmentedControl label="Lighting" labelPlacement="none" value={mode}
                                        options={['dark', 'light'] as const}
                                        optionLabel={v => (v === 'dark' ? 'Dark Room' : 'Light Room')}/>
                    {tab.get() === 'showcase' &&
                        <e.SegmentedControl label="Split" labelPlacement="none" value={orientation}
                                            options={['horizontal', 'vertical'] as const}
                                            optionLabel={v => (v === 'horizontal'
                                                ? 'Horizontal Split' : 'Vertical Split')}/>}
                </c.FlexRow>
            </c.FlexRow>

            {tab.get() === 'showcase' ? (
                <div ref={splitWrapRef} style={{ flex: '1 1 0', minHeight: 0, display: 'flex' }}>
                    <c.SplitPane {...splitSideProps}
                                 surface3d={paneBackdrop}
                                 style={{ flex: '1 1 0', minHeight: 0 }}>
                        <div className="chat-pane">
                            <div className="chat-header">
                                Textured Chat (c.Scroller, scrollBars="stumpy") — click either pane to swap focus
                            </div>
                            <c.Scroller scrollBars="stumpy" surface3d={chatSurface} style={{ flex: '1 1 0' }}>
                                <div className="chat-messages">
                                    {messages.get().map(msg => (
                                        <div key={msg.id} className={msg.self ? 'chat-bubble self' : 'chat-bubble'}>
                                            <div className="chat-author">{msg.author}</div>
                                            <div>{msg.text}</div>
                                        </div>
                                    ))}
                                </div>
                            </c.Scroller>
                            <c.FlexRow className="chat-composer" gap={8}>
                                <e.TextBox label="Message" labelPlacement="none" value={draft}
                                           placeholder="Type a message and press Enter..."
                                           style={{ flex: '1 1 auto' }}
                                           htmlInput={{
                                               autoComplete: 'off',
                                               onKeyDown: ev => {
                                                   if (ev.key === 'Enter') {
                                                       sendMessage();
                                                   }
                                               },
                                           }}/>
                                <m.Button primary onClick={sendMessage}>Send</m.Button>
                            </c.FlexRow>
                        </div>

                        <c.Scroller scrollBars="stumpy" surface3d={false} style={{ flex: '1 1 0' }}>
                            <div className="controls-scroll">
                                <c.GroupBox title="Chat Wall Material" surface3d={false}>
                                    <e.SegmentedControl label="Texture" labelPlacement="top" value={bumpKind}
                                                        options={TEXTURE_KINDS}/>
                                    <e.Slider label="Texture seed" value={textureSeed} min={1} max={24} step={1}/>
                                    <e.Slider label="Bump relief" value={bumpScale} min={0} max={2} step={0.05}/>
                                    <e.Slider label="Roughness" value={roughness} min={0.12} max={0.95} step={0.02}/>
                                    <e.Slider label="Metalness" value={metalness} min={0} max={0.8} step={0.02}/>
                                    <e.Switch label="Scroll-synced texture" labelAfter value={scrollSync}/>
                                </c.GroupBox>

                                <c.GroupBox title="Lighting, Camera & Parallax" surface3d={false}>
                                    <e.Slider label="Field of view" value={fovDeg}
                                              min={10} max={75} step={1} unit="°"/>
                                    <e.Slider label="Position skew" value={positionSkew} min={0} max={1} step={0.05}/>
                                    <e.Slider label="Parallax (px)" value={parallaxStrength}
                                              min={0} max={160} step={4}/>
                                    <e.Slider label="Lamp intensity" value={lightIntensity}
                                              min={0.2} max={2.5} step={0.05}/>
                                    <e.Switch label="Outer 3D bezel" labelAfter value={bezel}/>
                                    <e.Switch label="Show light fixtures" labelAfter value={showLightFixtures}/>
                                    <e.Switch label="Chat container lights" labelAfter value={containerLights}/>
                                    <e.Switch label="Flat fallback mode (no WebGL)" labelAfter value={forceFallback}/>
                                </c.GroupBox>

                                <c.GroupBox title="Half-Covered SplitPane Lean" surface3d={false}>
                                    <e.Slider label="Max lean (°)" value={maxLeanDeg} min={15} max={75} step={1}/>
                                    <e.NumberBox label="Chat size (px)" value={activeChatPref}
                                                 min={minPaneSize} max={1400} step={40}/>
                                    <e.NumberBox label="Inspector (px)" value={activeInspectorPref}
                                                 min={minPaneSize} max={1200} step={40}/>
                                </c.GroupBox>
                            </div>
                        </c.Scroller>
                    </c.SplitPane>
                </div>
            ) : (
                <div className="existing-demo-wrap">
                    <c.FlexCol gap={24}>
                        <c.GroupBox title="3D Stage & Widget Textures" surface3d={false}>
                            <e.SegmentedControl label="Page wall" labelPlacement="left" value={stageTexture}
                                                options={TEXTURE_KINDS}/>
                            <e.SegmentedControl label="Scrollers" labelPlacement="left" value={bumpKind}
                                                options={TEXTURE_KINDS}/>
                            <e.Slider label="Texture seed" value={textureSeed} min={1} max={24} step={1}/>
                            <e.Slider label="Field of view" value={fovDeg} min={10} max={75} step={1} unit="°"/>
                            <e.Slider label="Position skew" value={positionSkew} min={0} max={1} step={0.05}/>
                            <e.Switch label="Textured ListBox backgrounds" labelAfter value={texturedListBoxes}/>
                            <e.Switch label="Show light fixtures" labelAfter value={showLightFixtures}/>
                            <e.Switch label="Flat fallback mode (no WebGL)" labelAfter value={forceFallback}/>
                        </c.GroupBox>
                        <LayoutDemo/>
                        <OverlaysDemo/>
                        <ListsDemo/>
                    </c.FlexCol>
                </div>
            )}
        </Stage3d>
    );
});

createRoot(document.getElementById('app')!).render(
    <MessageBoxProvider>
        <DemoApp/>
    </MessageBoxProvider>,
);

/** Caps a SplitPane preferred-size holder at `maxSize` so the opposing pane always retains an
 *  uncovered strip and never collapses to 0 visible pixels. */
function capOverlapPaneHolder(base: Holder<number>, maxSize: number): Holder<number> {
    if (!Number.isFinite(maxSize)) {
        return base;
    }
    return {
        get: () => Math.min(base.get(), maxSize),
        set: (value: number) => base.set(Math.min(value, maxSize)),
    };
}
