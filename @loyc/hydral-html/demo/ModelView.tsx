import { Unit } from '@loyc/hydral';
import { c, reactive } from '@loyc/hydral/react';

/** Shows a model as JSON (units by name), in every head. */
export const ModelView = reactive(function ModelView(p: { model: unknown }) {
    return (
        <c.Div class="model" style={{ whiteSpace: 'pre', fontFamily: 'monospace' }}>
            {JSON.stringify(p.model, (key, value) => value instanceof Unit ? value.name : value, 2)}
        </c.Div>
    );
});
