import { holdTree, Unit } from '@loyc/hydral';
import type { LabelPlacement, TooltipMode } from '@loyc/hydral/react';
import { observable, runInAction } from 'mobx';

export const cubicMeters = new Unit('m³', 1, { decimals: 2 });
export const liters = new Unit('L', 1000, { decimals: 0 });
export const cubicFeet = new Unit('ft³', 35.3147, { decimals: 1 });
export const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });

const makeTank = () => ({
    name: 'Tank 7',
    accessCode: 'hunter2',
    notes: '',
    volume: 1.5, // m³
    temperature: 293.15, // K
    inlets: 2,
    fillPercent: 40,
    heated: false,
    alarms: true,
    inspected: new Date(Date.UTC(2026, 10, 30)), // a date, at midnight UTC
    shiftStart: 7.5 * 3_600_000, // a time of day, in milliseconds
    lastFilled: new Date(2026, 11, 21, 14, 30),
    mapColor: undefined as string | undefined, // undefined: the map's default color
    shape: 'cylinder' as 'cylinder' | 'sphere' | 'box',
    fluid: 'water',
    units: liters,
});

/** All the state of the demo. It is here rather than in the components so that it stays the same
 *  when the web demo switches to another head, which replaces every component. */
export const demo = observable({
    settings: {
        labels: 'default' as LabelPlacement | 'default',
        tooltips: 'infotip' as TooltipMode,
        readOnly: false,
        showIssues: false,
    },
    tank: makeTank(),
    recentColors: [] as string[],
    overlays: {
        lastAction: 'none yet',
        wordWrap: true,
        isRenaming: false,
        newName: 'Tank 7',
        isPopupOpen: false,
        openTabs: ['pumps', 'notes', 'log', 'alarms'],
        selectedTab: 'pumps',
        verticalTabs: false,
        notes: '',
    },
    pump: {
        tag: 'P-7A',
        impeller: 'Closed',
        flow: 18.5,
        head: 42,
        speed: 1750,
        seal: 'Mechanical',
        standby: true,
        maintenance: 'Scroll inside this tab panel to verify clipping.',
    },
    layout: {
        openSections: { diagram: true, panes: true, fit: true, groups: true },
        scrollX: 0,
        scrollY: 0,
        zoom: 1,
        isAdorned: true,
        treeWidth: 180,
        chatWidth: 480,
        sidebarWidth: 420,
        frontPane: 1 as 0 | 1,
        lines: 3,
        power: 7.5,
    },
    chat: {
        draft: '',
        messages: [
            { author: 'Ada', text: 'Click the sidebar, or drag the separator until the panes overlap. The pane that '
                + 'you clicked last goes on top, and part of the other one stays visible.' },
            { author: 'You', text: 'And in 3D, the covered pane leans back.' },
            { author: 'Ada', text: 'In 3D, move the mouse too: the lamps shine on a bumpy wall behind this text. The '
                + '3D settings at the top change its material.' },
            { author: 'You', text: 'I can still select this text, and scroll with the stumpy scroll bars.' },
        ],
    },
    lists: {
        well: 'Well 00042',
        chosenWells: ['Well 00002', 'Well 00003'],
        pump: 'Gear' as string | undefined,
        city: 'Red Deer',
        pumpDays: ['Mon', 'Wed', 'Fri'],
        alarms: ['High level'],
    },
});

/** A holder for each property of `demo`, such as `held.tank.name`. */
export const held = holdTree(demo);

export function revertTank() {
    runInAction(() => demo.tank = makeTank());
}

export function sendChatMessage() {
    runInAction(() => {
        const { chat } = demo;
        if (chat.draft.trim()) {
            chat.messages.push({ author: 'You', text: chat.draft });
            chat.draft = '';
        }
    });
}
