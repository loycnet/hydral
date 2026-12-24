import { Unit } from '@loyc/hydral';
import { c, reactive } from '@loyc/hydral/react';

/** Shows a model as JSON (units by name), in every head. */
export const ModelView = reactive(function ModelView(p: { model: unknown }) {
    return (
        <c.Div style={{ whiteSpace: 'pre', fontFamily: 'monospace', fontSize: 13, padding: '8px 12px',
                        color: 'var(--h-muted, #656d76)', borderLeft: '3px solid var(--h-line, #afb8c1)' }}>
            {JSON.stringify(p.model, (key, value) => value instanceof Unit ? value.name : value, 2)}
        </c.Div>
    );
});
