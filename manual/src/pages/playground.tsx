import Layout from '@theme/Layout';
import type { ReactNode } from 'react';

import { Playground } from '../components/Playground';
import { expandExample } from '../exampleCode';

const code = expandExample(`import { Unit } from '@loyc/hydral';

const liters = new Unit('L', 1000, { decimals: 0 });
const cubicMeters = new Unit('m³', 1, { decimals: 2 });

function TankForm() {
    const name = useHeldState('Tank 7');
    const volume = useHeldState(1.5);
    const unit = useHeldState<Unit>(liters);
    const alarms = useHeldState(true);
    return (
        <c.FlexCol gap={10}>
            <e.TextBox label="Name" value={name}/>
            <e.NumberBox label="Volume" value={volume} unit={unit.get()} min={0}/>
            <e.SegmentedControl label="Unit" value={unit} options={[liters, cubicMeters]}
                                optionLabel={u => u.suffix}/>
            <e.CheckBox label="Alarms" value={alarms}/>
            <m.Button onClick={() => volume.set(0)}>Empty the tank</m.Button>
            <m.Span>{\`\${name.get()} holds \${volume.get()} m³\`}</m.Span>
        </c.FlexCol>
    );
}`);

export default function PlaygroundPage(): ReactNode {
    return (
        <Layout title="Playground" description="Edit a Hydral component and see it in every head" noFooter>
            <Playground code={code} layout="split"/>
        </Layout>
    );
}
