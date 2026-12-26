import type { SurfaceMaterialOptions } from './materials.js';

// Props that only `@loyc/hydral-html-3d` supports. Their names end in `3d`, so other heads ignore
// them and cannot collide with them (see docs/design/widgets.md).

/** Surface options for one or both panes of a SplitPane: pass a single `SurfaceMaterialOptions`
 *  for both panes, a 2-tuple `[pane0, pane1]`, or `false` to disable 3D pane backdrops. */
export type SplitPaneSurfaces3d =
    | SurfaceMaterialOptions
    | readonly [SurfaceMaterialOptions | false | undefined, SurfaceMaterialOptions | false | undefined]
    | false;

declare module '@loyc/hydral/react' {
    namespace ComponentExtras {
        interface SplitPane {
            /** Lit WebGL backdrop options for the two panes (defaults to `<Stage3d>`'s
             *  `containerDefaults.splitPane`). */
            surface3d?: SplitPaneSurfaces3d;
            /** Maximum lean angle in radians for the covered overlapping pane (default 65 degrees). */
            maxLeanAngle3d?: number;
        }
        interface Scroller {
            /** Lit WebGL backdrop + mounted edge lights for the Scroller (defaults to `<Stage3d>`'s
             *  `containerDefaults.scroller`). */
            surface3d?: SurfaceMaterialOptions | false;
        }
        interface GroupBox {
            /** Lit WebGL backdrop + mounted edge lights for the GroupBox (defaults to `<Stage3d>`'s
             *  `containerDefaults.groupBox`). */
            surface3d?: SurfaceMaterialOptions | false;
        }
        interface Flex {
            /** Opt-in lit WebGL backdrop + mounted edge lights for a FlexRow or FlexCol. */
            surface3d?: SurfaceMaterialOptions | false;
        }
        interface Div {
            /** Opt-in lit WebGL backdrop + mounted edge lights for a Div. */
            surface3d?: SurfaceMaterialOptions | false;
        }
        interface ListBox {
            /** Opt-in lit WebGL backdrop + optional scroll-synced texture for a ListBox. */
            surface3d?: SurfaceMaterialOptions | false;
        }
    }
}
