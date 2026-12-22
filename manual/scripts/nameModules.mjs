import { Converter } from 'typedoc';

/** A TypeDoc plugin that names the core's modules as apps import them: `react/index` becomes
 *  `@loyc/hydra/react`. */
export function load(app) {
    app.converter.on(Converter.EVENT_RESOLVE_BEGIN, context => {
        for (const module of context.project.children ?? [])
            module.name = ['@loyc/hydra', module.name.replace(/\/?index$/, '')].filter(Boolean).join('/');
    });
}
