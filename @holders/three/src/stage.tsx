import {
    createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
    type CSSProperties, type ReactNode,
} from 'react';

import {
    LIGHTING_PRESETS, type EdgeLightSpec, type LightingMode, type SurfaceMaterialOptions,
} from './materials.js';
import { resolveStageConfig, StageEngine, type StageEngineConfig } from './stageEngine.js';

/** Default surface textures/lights automatically applied to containers inside `<ThreeStage>` when
 *  a container does not pass its own `threeSurface` prop. */
export interface ThreeStageContainerDefaults {
    scroller?: SurfaceMaterialOptions | false;
    groupBox?: SurfaceMaterialOptions | false;
    splitPane?: SurfaceMaterialOptions | false;
}

/** Shared context provided by `<ThreeStage>` to `ThreeSurface`, `SplitPane`, `Scroller`, and
 *  `GroupBox`. */
export interface ThreeStageContextValue {
    engine: StageEngine;
    containerDefaults: ThreeStageContainerDefaults;
}

const EMPTY_PANE_CHAIN: readonly number[] = [];

/** Context holding the chain of enclosing SplitPane pane registration ids (outermost to
 *  innermost) so nested SplitPanes and 3D surfaces compose their lean transforms cleanly. */
export const PaneTransformContext = createContext<readonly number[]>(EMPTY_PANE_CHAIN);

export const ThreeStageContext = createContext<ThreeStageContextValue | undefined>(undefined);

/** Props of `<ThreeStage>`, the 3-layer synced WebGL + HTML/CSS 3D host. */
export interface ThreeStageProps {
    children?: ReactNode;
    /** Room lighting mood: `'light'` or `'dark'`. Switches lighting and text CSS variables while
     *  keeping the same neutral PBR surface albedo. */
    mode?: LightingMode;
    /** Camera distance / CSS `perspective` in pixels (default 1100). */
    perspective?: number;
    /** Maximum mouse-driven camera parallax offset in pixels (default 34; 0 disables parallax). */
    parallaxStrength?: number;
    /** Whether to draw the 3D metallic outer bezel frame on Layer 3 (default true). */
    bezel?: boolean;
    /** Lights mounted on the outer bezel edges (default: warm top-left + cool top-right). */
    lights?: readonly EdgeLightSpec[];
    /** Global multiplier on mounted sconce light intensities (default 1). */
    lightIntensityScale?: number;
    /** Background surface behind the entire stage in Layer 1, or `false` for flat background. */
    stageSurface?: SurfaceMaterialOptions | false;
    /** Maximum lean angle (radians) for covered overlapping SplitPane panes (default 65 degrees). */
    maxLeanAngle?: number;
    /** Default 3D surface options for containers (`Scroller`, `GroupBox`, `SplitPane` panes) that
     *  don't pass explicit `threeSurface` props. */
    containerDefaults?: ThreeStageContainerDefaults;
    /** Whether the HTML layer scrolls vertically when content is taller than the stage (default
     *  false, for full-viewport app layouts). */
    scrollable?: boolean;
    className?: string;
    style?: CSSProperties;
}

const DEFAULT_CONTAINER_DEFAULTS: ThreeStageContainerDefaults = {
    scroller: {
        bumpKind: 'plaster', bumpScale: 0.7, roughness: 0.42, metalness: 0.08,
        zOffset: -20, lights: 'auto',
    },
    groupBox: {
        bumpKind: 'grain', bumpScale: 0.45, roughness: 0.48, metalness: 0.06,
        zOffset: -18, lights: false,
    },
    splitPane: {
        bumpKind: 'grain', bumpScale: 0.5, roughness: 0.46, metalness: 0.06,
        zOffset: -26, lights: false,
    },
};

/** Hosts the 3-layer S5 stack: Layer 1 back WebGL canvas (bump-mapped PBR surfaces + lights),
 *  Layer 2 HTML/CSS 3D widgets, and Layer 3 transparent front WebGL canvas (outer 3D bezel +
 *  visibly mounted sconce lamps). */
export function ThreeStage(p: ThreeStageProps) {
    const config = pickStageConfig(p);
    const stageRef = useRef<HTMLDivElement>(null);
    const backCanvasRef = useRef<HTMLCanvasElement>(null);
    const frontCanvasRef = useRef<HTMLCanvasElement>(null);

    const [engine] = useState(() => new StageEngine(config));

    useLayoutEffect(() => {
        const stageEl = stageRef.current;
        const backEl = backCanvasRef.current;
        const frontEl = frontCanvasRef.current;
        if (stageEl && backEl && frontEl) {
            engine.mount(stageEl, backEl, frontEl);
            const observer = typeof ResizeObserver === 'undefined' ? undefined
                : new ResizeObserver(() => engine.resize());
            observer?.observe(stageEl);
            return () => {
                observer?.disconnect();
                engine.unmount();
            };
        }
    }, [engine]);

    useEffect(() => {
        engine.setConfig(config);
    }, [
        engine, config.mode, config.perspective, config.parallaxStrength, config.bezel,
        config.lights, config.lightIntensityScale, config.stageSurface, config.maxLeanAngle,
    ]);

    const containerDefaults = useMemo<ThreeStageContainerDefaults>(
        () => ({ ...DEFAULT_CONTAINER_DEFAULTS, ...p.containerDefaults }),
        [p.containerDefaults]);
    const contextValue = useMemo<ThreeStageContextValue>(
        () => ({ engine, containerDefaults }), [engine, containerDefaults]);

    const preset = LIGHTING_PRESETS[config.mode];
    const rootStyle: CSSProperties = {
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        color: preset.cssVars['--h-text'],
        ...preset.cssVars as CSSProperties,
        ...p.style,
    };
    const padding = config.bezel ? 10 : 0;
    const htmlLayerStyle: CSSProperties = {
        position: 'relative',
        zIndex: 1,
        width: '100%',
        height: '100%',
        padding,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'transparent',
        overflow: p.scrollable ? 'auto' : 'hidden',
    };

    return (
        <ThreeStageContext.Provider value={contextValue}>
            <div ref={stageRef} className={p.className ? `h-three-stage ${p.className}` : 'h-three-stage'}
                 data-mode={config.mode} style={rootStyle}
                 onPointerMove={e => {
                     const el = stageRef.current;
                     if (el) {
                         const rect = el.getBoundingClientRect();
                         if (rect.width > 0 && rect.height > 0) {
                             const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                             const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
                             engine.setPointer(nx, ny);
                         }
                     }
                 }}
                 onPointerLeave={() => engine.resetPointer()}>
                <canvas ref={backCanvasRef} className="h-three-back" aria-hidden
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0,
                                 pointerEvents: 'none' }}/>
                <div className="h-three-html" style={htmlLayerStyle}>
                    {p.children}
                </div>
                <canvas ref={frontCanvasRef} className="h-three-front" aria-hidden
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 2,
                                 pointerEvents: 'none' }}/>
            </div>
        </ThreeStageContext.Provider>
    );
}

/** Returns the enclosing `<ThreeStage>` context, or `undefined` outside a stage. */
export function useThreeStage(): ThreeStageContextValue | undefined {
    return useContext(ThreeStageContext);
}

function pickStageConfig(p: ThreeStageProps): StageEngineConfig {
    return resolveStageConfig({
        mode: p.mode,
        perspective: p.perspective,
        parallaxStrength: p.parallaxStrength,
        bezel: p.bezel,
        lights: p.lights,
        lightIntensityScale: p.lightIntensityScale,
        stageSurface: p.stageSurface,
        maxLeanAngle: p.maxLeanAngle,
    });
}
