import type { SurfaceMaterialOptions } from './materials.js';

// Props that only `@holders/three` supports. Their names start with `three`, so other heads ignore
// them and cannot collide with them (see docs/widgets.md).

/** Surface options for one or both panes of a SplitPane: pass a single `SurfaceMaterialOptions`
 *  for both panes, a 2-tuple `[pane0, pane1]`, or `false` to disable 3D pane backdrops. */
export type ThreeSplitPaneSurfaces =
    | SurfaceMaterialOptions
    | readonly [SurfaceMaterialOptions | false | undefined, SurfaceMaterialOptions | false | undefined]
    | false;

declare module '@holders/core/react' {
    interface SplitPaneExtras {
        /** Lit WebGL backdrop options for the two panes (defaults to `<ThreeStage>`'s
         *  `containerDefaults.splitPane`). */
        threeSurface?: ThreeSplitPaneSurfaces;
        /** Maximum lean angle in radians for the covered overlapping pane (default 65 degrees). */
        threeMaxLeanAngle?: number;
    }
    interface ScrollerExtras {
        /** Lit WebGL backdrop + mounted edge lights for the Scroller (defaults to `<ThreeStage>`'s
         *  `containerDefaults.scroller`). */
        threeSurface?: SurfaceMaterialOptions | false;
    }
    interface GroupBoxExtras {
        /** Lit WebGL backdrop + mounted edge lights for the GroupBox (defaults to `<ThreeStage>`'s
         *  `containerDefaults.groupBox`). */
        threeSurface?: SurfaceMaterialOptions | false;
    }
    interface FlexExtras {
        /** Opt-in lit WebGL backdrop + mounted edge lights for a FlexRow or FlexCol. */
        threeSurface?: SurfaceMaterialOptions | false;
    }
    interface DivExtras {
        /** Opt-in lit WebGL backdrop + mounted edge lights for a Div. */
        threeSurface?: SurfaceMaterialOptions | false;
    }
    interface ListBoxExtras {
        /** Opt-in lit WebGL backdrop + optional scroll-synced texture for a ListBox. */
        threeSurface?: SurfaceMaterialOptions | false;
    }
}
