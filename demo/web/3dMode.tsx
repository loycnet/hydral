import { c, e, reactive } from '@loyc/hydral/react';
import { html3dHead, Stage3d, type BumpTextureKind, type SurfaceMaterialOptions } from '@loyc/hydral-html-3d';

import type { Mode } from './modes.js';
import { held, web } from './webModel.js';

const textures: readonly BumpTextureKind[] = ['plaster', 'wood', 'marble', 'fabric', 'grain', 'brushed', 'leather',
                                              'none'];

export const stage3dMode: Mode = {
    head: html3dHead,
    Frame: reactive(function StageFrame({ children }) {
        const { stage } = web;
        const wall: SurfaceMaterialOptions = {
            bumpKind: stage.wall, bumpScale: 0.5, roughness: stage.wall === 'marble' ? 0.26 : 0.46, metalness: 0.07,
            seed: stage.seed, lights: false,
        };
        const container: SurfaceMaterialOptions = {
            bumpKind: stage.containers, bumpScale: stage.relief, roughness: stage.roughness,
            metalness: stage.metalness, seed: stage.seed, scrollSync: stage.scrollsTexture,
        };
        return (
            <Stage3d mode={web.isDark ? 'dark' : 'light'} scrollable style={{ height: 'var(--demo-height, 100vh)' }}
                     bezel={stage.hasBezel} showLightFixtures={stage.showLamps} fallback={stage.isFlat || 'auto'}
                     fov={stage.fov} positionSkew={stage.positionSkew} parallaxStrength={stage.parallax}
                     lightIntensityScale={stage.lampIntensity} maxLeanAngle={stage.maxLeanDegrees * Math.PI / 180}
                     stageSurface={{ ...wall, zOffset: -56 }}
                     containerDefaults={{
                         scroller: { ...container, zOffset: -20, lights: stage.hasContainerLamps && 'auto' },
                         groupBox: { ...wall, zOffset: -18 },
                         splitPane: { ...wall, zOffset: -26 },
                         listBox: stage.hasTexturedLists && { ...container, zOffset: -16, lights: false },
                     }}>
                {children}
            </Stage3d>
        );
    }),
    settings: <StageSettings/>,
};

function StageSettings() {
    const { stage } = held;
    return (
        <c.Expander title="3D settings" open={held.areSettingsOpen}>
            <c.FlexCol style={{ maxWidth: 720 }}>
                <e.SegmentedControl label="Wall" value={stage.wall} list={textures}/>
                <e.SegmentedControl label="Containers" value={stage.containers} list={textures}/>
                <e.Slider label="Texture seed" value={stage.seed} min={1} max={24}/>
                <e.Slider label="Bump relief" value={stage.relief} min={0} max={2} step={0.05}/>
                <e.Slider label="Roughness" value={stage.roughness} min={0.12} max={0.95} step={0.02}/>
                <e.Slider label="Metalness" value={stage.metalness} min={0} max={0.8} step={0.02}/>
                <e.Slider label="Field of view" value={stage.fov} min={10} max={75} unit="°"/>
                <e.Slider label="Position skew" value={stage.positionSkew} min={0} max={1} step={0.05}/>
                <e.Slider label="Parallax" value={stage.parallax} min={0} max={160} step={4} unit="px"/>
                <e.Slider label="Lamp intensity" value={stage.lampIntensity} min={0.2} max={2.5} step={0.05}/>
                <e.Slider label="Max lean" value={stage.maxLeanDegrees} min={15} max={75} unit="°"/>
                <e.Switch label="Metal bezel around the page" labelAfter value={stage.hasBezel}/>
                <e.Switch label="Visible lamps" labelAfter value={stage.showLamps}/>
                <e.Switch label="Lamps on scrollers" labelAfter value={stage.hasContainerLamps}/>
                <e.Switch label="Textures scroll with their content" labelAfter value={stage.scrollsTexture}/>
                <e.Switch label="Textured list boxes" labelAfter value={stage.hasTexturedLists}/>
                <e.Switch label="Flat, without WebGL" labelAfter value={stage.isFlat}/>
            </c.FlexCol>
        </c.Expander>
    );
}
