/** The shapes of a NumberBox's split stepper: a rectangle that the diagonal from its lower left
 *  corner to its upper right corner splits in two. The upper left triangle steps up and shows a
 *  +, the lower right one steps down and shows a −. Each head draws them in this viewBox,
 *  stretched to the stepper's size (3:2 in the default styles), and finds the pressed triangle
 *  with `getStepAt`. For a raised look, a head strokes each triangle's highlight and shadow
 *  edges twice as thick as wanted and clips them to the triangle, so that the inner half shows. */
export const splitStepperShapes = {
    viewBox: '0 0 30 20',
    up: {
        points: '0,0 30,0 0,20',
        /** The edges that face the upper left (lit while raised) and the lower right (shaded) */
        highlightEdges: '0,20 0,0 30,0', shadowEdges: '30,0 0,20',
        glyph: 'M6,6H12M9,3V9',
        clipPath: 'polygon(0 0, 100% 0, 0 100%)',
    },
    down: {
        points: '30,0 30,20 0,20',
        highlightEdges: '0,20 30,0', shadowEdges: '30,0 30,20 0,20',
        glyph: 'M18,14H24',
        clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
    },
} as const;

/** Gets the step of the triangle of a split stepper of the given size that holds a point: 1 for
 *  the upper left one, -1 for the lower right one. */
export function getStepAt(x: number, y: number, width: number, height: number): 1 | -1 {
    return x / width + y / height < 1 ? 1 : -1;
}
