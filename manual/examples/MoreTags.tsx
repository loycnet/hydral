/** @jsxImportSource @loyc/hydral/jsx */
import { addStyleRewrites } from '@loyc/hydral/css';
import { addTagConversions, type KeyedProps } from '@loyc/hydral/jsx';
import { c, m, useHeldState, type ButtonProps, type DivProps } from '@loyc/hydral/react';

addTagConversions({
    button: props => {
        delete props.type; // An m.Button is always a plain button
        return m.Button;
    },
    ul: () => c.Div,
    li: () => ListItem,
});

addStyleRewrites({
    background: value => ({ backgroundColor: value }),
});

// Tells TypeScript about them, which only code of your own needs
declare module '@loyc/hydral/jsx' {
    namespace JSX {
        interface IntrinsicElements {
            button: KeyedProps<ButtonProps & { type?: 'button' | 'submit' }>;
            ul: KeyedProps<DivProps>;
            li: KeyedProps<DivProps>;
        }
    }
}
declare module '@loyc/hydral/css' {
    interface ExtraStyleProps { background?: string }
}

function ListItem({ children, ...p }: DivProps) {
    return <c.FlexRow gap={10} {...p}><m.Span>•</m.Span><c.Div>{children}</c.Div></c.FlexRow>;
}

// A component that is written with HTML
export function PumpList() {
    const pumps = useHeldState(['North pump', 'South pump']);
    const addPump = () => pumps.set([...pumps.get(), `Pump ${pumps.get().length + 1}`]);
    return (
        <div style={{ background: '#8884', padding: 20 }}>
            <ul>{pumps.get().map(name => <li key={name}>{name}</li>)}</ul>
            <button type="button" onClick={addPump}>Add a pump</button>
        </div>
    );
}
