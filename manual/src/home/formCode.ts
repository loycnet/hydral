/** The module that the homepage shows, and runs in every head. Its './shared' has the holders of
 *  `hydraState`. */
export const formCode = `import { c, e, m, reactive } from '@loyc/hydra/react';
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

function cutOffHead() {
    // Two grow back
    hydra.heads.set(Math.min(9, hydra.heads.get() + 1));
}
`;

/** The './shared' that an app with one head would have. */
export const sharedCode = `import { simpleReactivityAdapter } from '@loyc/hydra/react';

// The adapter that main.tsx installs, since this runs first
const { box } = simpleReactivityAdapter;
export const holders = {
    name: box('Lerna'),
    heads: box(5),
    mood: box('Alert'),
    fire: box(false),
};
`;
