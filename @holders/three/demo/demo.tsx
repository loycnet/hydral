import { mobxReactivityAdapter } from '@holders/core/mobx';
import {
    c, e, initUi, m, MessageBoxProvider, reactive, useHeldState,
} from '@holders/core/react';
import { useMemo } from 'react';
import { createRoot } from 'react-dom/client';

import { LayoutDemo } from '../../html/demo/LayoutDemo.js';
import { ListsDemo } from '../../html/demo/ListsDemo.js';
import { OverlaysDemo } from '../../html/demo/OverlaysDemo.js';
import {
    threeHead, ThreeStage, type BumpTextureKind, type LightingMode, type SurfaceMaterialOptions,
} from '../src/index.js';

initUi({ heads: threeHead, reactivity: mobxReactivityAdapter });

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
        text: 'And because the foreground is real @holders/html, you can drag-select this text, use '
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
            + 'ListsDemo from @holders/html running unmodified inside ThreeStage.',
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

const TEXTURE_KINDS: readonly BumpTextureKind[] = ['plaster', 'fabric', 'grain', 'brushed', 'leather', 'none'];

const DemoApp = reactive(function DemoApp() {
    const tab = useHeldState<'showcase' | 'existing'>('showcase');
    const mode = useHeldState<LightingMode>('dark');
    const orientation = useHeldState<'horizontal' | 'vertical'>('horizontal');
    const bezel = useHeldState(true);
    const containerLights = useHeldState(true);
    const scrollSync = useHeldState(true);
    const bumpKind = useHeldState<BumpTextureKind>('plaster');
    const bumpScale = useHeldState(0.95);
    const roughness = useHeldState(0.32);
    const metalness = useHeldState(0.12);
    const parallaxStrength = useHeldState(36);
    const lightIntensity = useHeldState(1.15);
    const maxLeanDeg = useHeldState(65);
    const chatPrefSize = useHeldState(760);
    const inspectorPrefSize = useHeldState(540);
    const draft = useHeldState('');
    const messages = useHeldState<ChatMessage[]>(INITIAL_MESSAGES);

    const kindVal = bumpKind.get();
    const scaleVal = bumpScale.get();
    const roughVal = roughness.get();
    const metalVal = metalness.get();
    const syncVal = scrollSync.get();
    const lightsVal = containerLights.get();

    const chatSurface = useMemo<SurfaceMaterialOptions>(() => ({
        bumpKind: kindVal,
        bumpScale: scaleVal,
        roughness: roughVal,
        metalness: metalVal,
        zOffset: -20,
        scrollSync: syncVal,
        lights: lightsVal ? 'auto' : false,
    }), [kindVal, scaleVal, roughVal, metalVal, syncVal, lightsVal]);

    const paneBackdrop = useMemo<SurfaceMaterialOptions>(() => ({
        bumpKind: 'grain',
        bumpScale: 0.45,
        roughness: 0.46,
        metalness: 0.08,
        zOffset: -26,
        lights: false,
    }), []);

    const stageContainerDefaults = useMemo(() => ({
        scroller: {
            bumpKind: kindVal,
            bumpScale: scaleVal * 0.8,
            roughness: roughVal,
            metalness: metalVal,
            zOffset: -20,
            scrollSync: syncVal,
            lights: lightsVal ? 'auto' as const : false as const,
        },
        groupBox: {
            bumpKind: 'grain' as const, bumpScale: 0.45,
            roughness: 0.48, metalness: 0.06, zOffset: -18, lights: false as const,
        },
        splitPane: {
            bumpKind: 'grain' as const, bumpScale: 0.5,
            roughness: 0.44, metalness: 0.08, zOffset: -26, lights: false as const,
        },
    }), [kindVal, scaleVal, roughVal, metalVal, syncVal, lightsVal]);

    const sendMessage = () => {
        const text = draft.get().trim();
        if (text) {
            const list = messages.get();
            messages.set([...list, { id: list.length + 1, author: 'You', self: true, text }]);
            draft.set('');
        }
    };

    const isHorizontal = orientation.get() === 'horizontal';
    const splitSideProps = isHorizontal
        ? {
            left: { size: chatPrefSize, minSize: 220 },
            right: { size: inspectorPrefSize, minSize: 220 },
        }
        : {
            top: { size: chatPrefSize, minSize: 180 },
            bottom: { size: inspectorPrefSize, minSize: 180 },
        };

    return (
        <ThreeStage mode={mode.get()}
                    bezel={bezel.get()}
                    parallaxStrength={parallaxStrength.get()}
                    lightIntensityScale={lightIntensity.get()}
                    maxLeanAngle={(maxLeanDeg.get() * Math.PI) / 180}
                    containerDefaults={stageContainerDefaults}
                    scrollable={tab.get() === 'existing'}
                    style={{ width: '100%', height: '100%' }}>
            <c.FlexRow className="demo-topbar" gap={16}
                       style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <c.FlexRow gap={12}>
                    <span className="demo-title">@holders/three — Phase 1</span>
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
                <c.SplitPane {...splitSideProps}
                             threeSurface={paneBackdrop}
                             style={{ flex: '1 1 0', minHeight: 0 }}>
                    <div className="chat-pane">
                        <div className="chat-header">
                            Textured Chat (c.Scroller, scrollBars="stumpy") — click either pane to swap focus
                        </div>
                        <c.Scroller scrollBars="stumpy" threeSurface={chatSurface} style={{ flex: '1 1 0' }}>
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
                                           onKeyDown: ev => {
                                               if (ev.key === 'Enter') {
                                                   sendMessage();
                                               }
                                           },
                                       }}/>
                            <m.Button primary onClick={sendMessage}>Send</m.Button>
                        </c.FlexRow>
                    </div>

                    <c.Scroller scrollBars="stumpy" threeSurface={false} style={{ flex: '1 1 0' }}>
                        <div className="controls-scroll">
                            <c.GroupBox title="Chat Wall Material" threeSurface={false}>
                                <e.SegmentedControl label="Texture" labelPlacement="top" value={bumpKind}
                                                    options={TEXTURE_KINDS}/>
                                <e.Slider label="Bump relief" value={bumpScale} min={0} max={2} step={0.05}/>
                                <e.Slider label="Roughness" value={roughness} min={0.12} max={0.95} step={0.02}/>
                                <e.Slider label="Metalness" value={metalness} min={0} max={0.8} step={0.02}/>
                                <e.Switch label="Scroll-synced texture" labelAfter value={scrollSync}/>
                            </c.GroupBox>

                            <c.GroupBox title="Lighting & Parallax" threeSurface={false}>
                                <e.Slider label="Parallax (px)" value={parallaxStrength}
                                          min={0} max={70} step={1}/>
                                <e.Slider label="Lamp intensity" value={lightIntensity}
                                          min={0.2} max={2.5} step={0.05}/>
                                <e.Switch label="Outer 3D bezel" labelAfter value={bezel}/>
                                <e.Switch label="Chat container lights" labelAfter value={containerLights}/>
                            </c.GroupBox>

                            <c.GroupBox title="Half-Covered SplitPane Lean" threeSurface={false}>
                                <e.Slider label="Max lean (°)" value={maxLeanDeg} min={15} max={75} step={1}/>
                                <e.NumberBox label="Chat size (px)" value={chatPrefSize}
                                             min={220} max={1400} step={40}/>
                                <e.NumberBox label="Inspector (px)" value={inspectorPrefSize}
                                             min={220} max={1200} step={40}/>
                            </c.GroupBox>
                        </div>
                    </c.Scroller>
                </c.SplitPane>
            ) : (
                <div className="existing-demo-wrap">
                    <c.FlexCol gap={24}>
                        <LayoutDemo/>
                        <OverlaysDemo/>
                        <ListsDemo/>
                    </c.FlexCol>
                </div>
            )}
        </ThreeStage>
    );
});

createRoot(document.getElementById('app')!).render(
    <MessageBoxProvider>
        <DemoApp/>
    </MessageBoxProvider>,
);
