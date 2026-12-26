import type { SharedState } from '../../../heads/demoHost';
import { makeSharedState } from '../../sharedState';
import { hydraState, type HydraState } from '../hydraState';

/** A part of the hydra that the lair panel monitors. */
export type PartId = 'heart' | 'fire' | 'stomach' | 'hide' | `head${number}`;

/** What the lair panel shows besides `HydraState`: plain data, as all heads share it. */
export type LairState = {
    /** The panel's size in pixels, in multiples of 20, so that whole characters fill it too. */
    width: number;
    height: number;
    isDark: boolean;
    /** The last `historyLength` measurements of each part, from 0 to 1. */
    history: Readonly<Record<string, readonly number[]>>;
    /** The part that the chart shows. */
    part: PartId;
    /** The temperature of the fire gland, in kelvins. */
    fireTemperature: number;
    prey: string;
    hideColor: string;
    /** The heads that wear muzzles. */
    muzzled: readonly PartId[];
    collapsed: readonly string[];
    /** What the table's rows must contain. */
    search: string;
    isAlarmOn: boolean;
    intruders: readonly Intruder[];
    /** The direction of the radar's beam, in degrees. */
    radarAngle: number;
    /** The pane of the panel that is in front. */
    pane: 0 | 1;
};

export interface Intruder {
    id: number;
    kind: string;
    /** In degrees, clockwise from the east. */
    angle: number;
    /** From 0 (the lair) to 1. */
    distance: number;
}

export const historyLength = 40;
export const preys = ['Goats', 'Knights', 'Livestock', 'Tourists'];

export const lairState = makeSharedState<LairState>({
    width: 640, height: 480, isDark: true, history: makeHistory(), part: 'fire', fireTemperature: 1180, prey: 'Knights',
    hideColor: '#4f6b52', muzzled: ['head2'], collapsed: [], pane: 1, search: '', isAlarmOn: false,
    radarAngle: -60, intruders: [
        { id: 1, kind: 'Knight', angle: 200, distance: 0.8 }, { id: 2, kind: 'Tourist', angle: 310, distance: 0.55 },
        { id: 3, kind: 'Knight', angle: 75, distance: 0.7 },
    ],
});

/** What the panel's holders hold: the state of the hydra, which other forms on the page share, and
 *  the panel's own. */
export type PanelState = HydraState & LairState;

export const panelState: SharedState = {
    get: () => ({ ...hydraState.get(), ...lairState.get() }),
    set: (name, value) => (name in hydraState.get() ? hydraState : lairState).set(name, value),
    subscribe(listener) {
        const stops = [hydraState.subscribe(listener), lairState.subscribe(listener)];
        return () => stops.forEach(stop => stop());
    },
};

/** Takes the next measurements, which wander toward what the hydra's state suggests. */
export function measureAgain(): void {
    lairState.set('radarAngle', (lairState.get().radarAngle + 36) % 360);
    lairState.set('intruders', moveIntruders());
    const hydra = hydraState.get(), { history, muzzled, fireTemperature } = lairState.get();
    const calm = { Sleepy: 0.18, Alert: 0.45, Hungry: 0.78 }[hydra.mood];
    lairState.set('history', Object.fromEntries(Object.entries(history).map(([id, values]) => {
        const target = id === 'fire' ? (hydra.fire ? 0.9 : fireTemperature / 3200)
            : id === 'stomach' ? 1 - calm : id === 'hide' ? 0.62
            : muzzled.includes(id as PartId) ? 0.12 : calm;
        return [id, [...values.slice(1), wander(values[values.length - 1], target)]];
    })));
}

/** Lets intruders come closer, or flee from fire and the alarm; others replace those that are gone. */
function moveIntruders(): Intruder[] {
    const { intruders, isAlarmOn } = lairState.get(), step = isAlarmOn || hydraState.get().fire ? 0.09 : -0.02;
    return intruders.map(intruder => {
        const distance = intruder.distance + step * (0.5 + Math.random());
        return distance > 0.12 && distance < 1
            ? { ...intruder, distance, angle: intruder.angle + 8 * (Math.random() - 0.5) }
            : { id: intruder.id + intruders.length, kind: Math.random() < 0.6 ? 'Knight' : 'Tourist',
                angle: 360 * Math.random(), distance: 0.98 };
    });
}

export function getHeadIds(count: number): PartId[] {
    return Array.from({ length: count }, (_, i): PartId => `head${i + 1}`);
}

function makeHistory(): LairState['history'] {
    // The same numbers on the server and in the browser
    let seed = 7;
    const ids: PartId[] = ['heart', 'fire', 'stomach', 'hide', ...getHeadIds(9)];
    return Object.fromEntries(ids.map(id => {
        const values = [0.45];
        while (values.length < historyLength)
            values.push(wander(values[values.length - 1], 0.45, random));
        return [id, values];
    }));

    function random() {
        seed = seed * 16807 % 2147483647;
        return seed / 2147483647;
    }
}

function wander(value: number, target: number, random = Math.random): number {
    const next = value + (target - value) * 0.18 + (random() - 0.5) * 0.24;
    return Math.max(0.03, Math.min(0.99, next));
}
