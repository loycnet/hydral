import { holdTree } from '@loyc/hydral';
import type { BumpTextureKind } from '@loyc/hydral-html-3d';
import { observable } from 'mobx';

/** The state that only the web demo has. */
export const web = observable({
    isDark: false,
    areSettingsOpen: false,
    stage: {
        wall: 'grain' as BumpTextureKind,
        containers: 'plaster' as BumpTextureKind,
        seed: 7,
        relief: 0.95,
        roughness: 0.32,
        metalness: 0.12,
        fov: 40,
        positionSkew: 0.45,
        parallax: 60,
        lampIntensity: 1.15,
        maxLeanDegrees: 65,
        hasBezel: true,
        showLamps: true,
        hasContainerLamps: true,
        scrollsTexture: true,
        hasTexturedLists: false,
        isFlat: false,
    },
});

export const held = holdTree(web);
