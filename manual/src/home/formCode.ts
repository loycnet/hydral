/** The module that the homepage shows, and runs in every head. Its './shared' has the holders of
 *  `hydraState`. */
export const formCode = `import { c, e, m, reactive } from '@loyc/hydral/react';
import { holders as hydra } from './shared';

export const HydraForm = reactive(function HydraForm() {
    return (
        <c.FlexCol gap={10}>
            <e.TextBox label="Name" value={hydra.name}/>
            <e.Slider label="Heads" value={hydra.heads} min={1} max={9}/>
            <e.SegmentedControl label="Mood" value={hydra.mood}
                                options={['Sleepy', 'Alert', 'Hungry']}/>
            <e.Switch label="Breathe fire" value={hydra.fire}/>
            <m.Button primary onClick={cutOffHead}>Cut off a head</m.Button>
        </c.FlexCol>
    );
});

async function cutOffHead() {
    if (hydra.heads.get() > 0) {
        addHeads(-1);
        // Two grow back
        for (let i = 0; i < 2; i++) {
            await new Promise(resolve => setTimeout(resolve, 750));
            addHeads(1);
        }
    }
}

function addHeads(count: number) {
    hydra.heads.set(Math.max(0, Math.min(9, hydra.heads.get() + count)));
}
`;

/** The './shared' that an app with one head would have. */
export const sharedCode = `import { simpleReactivityAdapter } from '@loyc/hydral/react';

// The adapter that main.tsx installs, since this runs first
const { box } = simpleReactivityAdapter;
export const holders = {
    name: box('Hydra'),
    heads: box(3),
    mood: box('Alert'),
    fire: box(false),
};
`;
