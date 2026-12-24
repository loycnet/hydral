import { Message, type ValidationIssues } from '@loyc/hydral';
import {
    c, e, IssuesContext, LabelPlacementContext, m, reactive, ReadOnlyContext, TooltipModeContext,
} from '@loyc/hydral/react';
import type { ReactNode } from 'react';

import { demo, held } from './demoModel.js';
import { DrawingDemo } from './DrawingDemo.js';
import { LayoutDemo } from './LayoutDemo.js';
import { ListsDemo } from './ListsDemo.js';
import { ModelView } from './ModelView.js';
import { OverlaysDemo } from './OverlaysDemo.js';
import { TankForm } from './TankForm.js';

/** The page that the demo of every head shows, with `besideTitle` to the right of its title. */
export const DemoPage = reactive(function DemoPage(p: { besideTitle?: ReactNode }) {
    const { labels, tooltips, readOnly, showIssues } = demo.settings;
    const issues: ValidationIssues = new Map(showIssues ? [
        ['tank.name', [new Message('Tank names must be unique; "Tank 7" is taken', 'Error', 'Name taken')]],
        ['tank.fillPercent', [new Message('Above 90% the tank may overflow when heated', 'Warning')]],
    ] : []);
    return (
        <c.FlexCol gap={16}>
            <c.FlexRow gap={16} style={{ flexWrap: 'wrap' }}>
                <m.Heading level={1}>Hydral Demo</m.Heading>
                {p.besideTitle}
            </c.FlexRow>
            <c.FlexRow gap={16} style={{ flexWrap: 'wrap' }}>
                <e.SegmentedControl label="Labels" labelPlacement="top" value={held.settings.labels}
                                    list={['default', 'left', 'top', 'border', 'none'] as const}/>
                <e.SegmentedControl label="Tooltips" labelPlacement="top" value={held.settings.tooltips}
                                    list={['infotip', 'title'] as const}/>
                <c.FlexCol gap={4}>
                    <e.Switch label="Read-only" labelPlacement="top" labelAfter value={held.settings.readOnly}/>
                    <e.Switch label="Show validation issues" labelPlacement="top" labelAfter
                              value={held.settings.showIssues}/>
                </c.FlexCol>
            </c.FlexRow>
            <LabelPlacementContext.Provider value={labels === 'default' ? undefined : labels}>
                <TooltipModeContext.Provider value={tooltips}>
                    <ReadOnlyContext.Provider value={readOnly}>
                        <IssuesContext.Provider value={issues}>
                            <TankForm/>
                        </IssuesContext.Provider>
                    </ReadOnlyContext.Provider>
                </TooltipModeContext.Provider>
            </LabelPlacementContext.Provider>
            <ModelView model={demo.tank}/>
            <OverlaysDemo/>
            <LayoutDemo/>
            <ListsDemo/>
            <DrawingDemo/>
        </c.FlexCol>
    );
});
