// Shows the scene with everything set by the URL, so that screenshots can be repeated:
// ?heads=5&mood=Alert&fire=0&season=christmas&dark=1&progress=0&time=3&panel=1&quality=0
// &first=x,y,width,height&second=... frame it, and &look=head,yaw,pitch,distance shows one head
// from close by.
// Without `time` it runs, and scrolling the wheel moves the progress.
import { Vector3 } from 'three';

import { createHydraScene, type SceneOptions } from '../scene';
import type { HydraSceneState, Rect } from '../types';

const query = new URLSearchParams(location.search), get = (name: string,
    fallback: string) => query.get(name) ?? fallback;
const isWide = innerWidth > innerHeight * 0.9;
const state: HydraSceneState = {
    heads: Number(get('heads', '5')), mood: get('mood', 'Alert') as HydraSceneState['mood'],
        fire: get('fire', '0') === '1',
    season: get('season', 'christmas') as HydraSceneState['season'], isDark: get('dark', '1') === '1',
};
const isClose = query.has('look');
const framing = {
    first: readRect('first', isClose ? '0,0,1,1' : isWide ? '0,0,.44,1' : '0,0,1,.5'),
    second: readRect('second', isClose ? '0,0,1,1' : isWide ? '0,0,.44,1' : '0,0,1,.45'),
};
const stage = document.getElementById('stage')!;
const pages = { christmas: ['#f7f5ee', '#0b1613'], regular: ['#f6ecdd', '#15100e'] };
document.body.style.background = pages[state.season][state.isDark ? 1 : 0];

const times: number[] = [], scriptTimes: number[] = [], frameStarts: number[] = [], longTasks: [number, number][] = [];
new PerformanceObserver(list => longTasks.push(...list.getEntries().map(({ startTime, duration }): [number, number] =>
    [Math.round(startTime), Math.round(duration)]))).observe({ type: 'longtask', buffered: true });
const options: SceneOptions = {
    fixedTime: query.has('time') ? Number(query.get('time')) : undefined,
    startQuality: Number(get('quality', '0')),
    measure: query.has('measure') ? measure : undefined,
    adjustCamera: isClose ? lookAtHead : undefined,
};
const scene = await createHydraScene(stage, state, framing, () => console.warn('The context was lost'), options);
let progress = Number(get('progress', '0'));
scene.setProgress(progress);
addEventListener('wheel', event => scene.setProgress(progress = Math.min(1,
    Math.max(0, progress + event.deltaY / 900))));
if (get('panel', '0') === '1')
    addPanel();
Object.assign(window, { hydra: scene, times, scriptTimes, frameStarts, longTasks });
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.dataset.ready = 'yes'));

function readRect(name: string, fallback: string): Rect {
    const [x, y, width, height] = get(name, fallback).split(',').map(Number);
    return { x, y, width, height };
}

function lookAtHead(...[camera, , beast]: Parameters<NonNullable<SceneOptions['adjustCamera']>>) {
    const [index, yaw, pitch, distance] = get('look', '0,0,0,3').split(',').map(Number);
    const { group } = beast.heads[index], middle = new Vector3(0, 0.02, 0.4).applyMatrix4(group.matrixWorld);
    const from = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.position.copy(middle).addScaledVector(from.applyQuaternion(group.quaternion), distance);
    camera.up.set(0, 1, 0).applyQuaternion(group.quaternion);
    camera.lookAt(middle);
    camera.fov = 32;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
}

/** Records each frame's GPU time and the script's own time in `times`, in milliseconds. */
function measure(render: () => void) {
    const gl = document.querySelector('canvas')!.getContext('webgl2')!,
        timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const query = timer && gl.createQuery(), start = performance.now();
    if (query)
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    frameStarts.push(Math.round(start));
    render();
    scriptTimes.push(performance.now() - start);
    if (query) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        const read = () => {
            if (gl.isContextLost())
                gl.deleteQuery(query);
            else if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
                if (!gl.getParameter(timer.GPU_DISJOINT_EXT))
                    times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
                gl.deleteQuery(query);
            } else
                setTimeout(read, 5);
        };
        setTimeout(read, 5);
    }
}

/** Something where the page has its content, to see how calm the background is. */
function addPanel() {
    const panel = document.createElement('div'), { second } = framing;
    panel.id = 'panel';
    Object.assign(panel.style, isWide ? { left: `${second.width * 100}%`, top: '10%',
        width: `${98 - second.width * 100}%` }
        : { left: '4%', top: `${second.height * 100 + 3}%`, width: '92%' },
            { color: state.isDark ? '#f1ecdd' : '#14231d' });
    panel.innerHTML = '<h1>One form, many heads</h1>'
        + '<p>The quick brown fox jumps over the lazy dog, and the text stays easy to read.</p>';
    document.body.append(panel);
}
