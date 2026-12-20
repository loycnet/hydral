import {
    reactive, useHeldStateIfNotHolder, type FullExpanderProps, type FullGroupBoxProps,
} from '@holders/core/react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

import { ExpandMoreIcon } from './icons.js';
import { getSxGap, useMuiStyle } from './styling.js';

/** An outlined MUI `Paper` that is a `<fieldset>` around its children, which form a column, with
 *  its title in a `<legend>` (part `title`) in the top border. */
export const GroupBox = reactive(function GroupBox(p: FullGroupBoxProps) {
    const root = useMuiStyle('GroupBox', { ...p, title: undefined });
    return (
        <Paper variant="outlined" component="fieldset" {...root} id={p.id}
               sx={{ display: 'flex', flexDirection: 'column', gap: getSxGap(p.gap), m: 0, px: 2, pt: 0.5, pb: 2,
                     minWidth: 0 }}>
            {p.title !== undefined &&
                <Typography component="legend" variant="subtitle2" className="h-title"
                            sx={{ px: 0.5, color: 'text.secondary' }}>
                    {p.title}
                </Typography>}
            {p.children}
        </Paper>
    );
});

/** A MUI `Accordion`: its `AccordionSummary` (part `header`, a button holding the title) shows or
 *  hides the children, which form a column in its `AccordionDetails` (part `content`). The root
 *  has the state `open` while the children are shown; they are not rendered otherwise. */
export const Expander = reactive(function Expander(p: FullExpanderProps) {
    const open = useHeldStateIfNotHolder(p.open ?? false);
    const isOpen = open.get();
    const root = useMuiStyle('Expander', { ...p, title: undefined }, isOpen ? ['open'] : undefined);
    return (
        <Accordion variant="outlined" disableGutters {...root} id={p.id} expanded={isOpen}
                   onChange={(_, isExpanded) => open.set(isExpanded)}
                   slotProps={{ transition: { unmountOnExit: true } }}>
            <AccordionSummary className="h-header" expandIcon={<ExpandMoreIcon/>}>
                <Typography component="span" className="h-title">{p.title}</Typography>
            </AccordionSummary>
            <AccordionDetails className="h-content" sx={{ display: 'flex', flexDirection: 'column', gap: getSxGap(p.gap) }}>
                {p.children}
            </AccordionDetails>
        </Accordion>
    );
});
