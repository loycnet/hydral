import type { Camera, Object3D, Scene, WebGLRenderer } from 'three';

/** Compiles without blocking, rejects shader errors, and stops waiting when startup is aborted.
 *  Three's compileAsync keeps polling material properties even after their renderer is disposed.
 */
export async function compileShaders(renderer: WebGLRenderer, object: Object3D, camera: Camera,
    scene?: Scene, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    const context = renderer.getContext();
    renderer.compile(object, camera, scene);
    const programs: WebGLProgram[] = renderer.info.programs?.map(({ program }) => program) ?? [];
    const parallel = context.getExtension('KHR_parallel_shader_compile');
    if (parallel)
        while (programs.some(program => !context.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))) {
            await new Promise(resolve => setTimeout(resolve, 10));
            signal?.throwIfAborted();
            if (context.isContextLost())
                throw new Error('The browser took the WebGL context away');
        }
    if (context.isContextLost())
        throw new Error('The browser took the WebGL context away');
    for (const program of programs)
        if (!context.getProgramParameter(program, context.LINK_STATUS))
            throw new Error(`Can't compile the hydra's shaders: ${context.getProgramInfoLog(program)}`);
}
