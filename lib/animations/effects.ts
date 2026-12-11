import { Node } from '@motion-canvas/2d';
import {
    chain,
    easeInOutSine,
    loopFor,
    spawn,
    spring,
    ThreadGenerator,
    TimingFunction,
    waitFor,
} from '@motion-canvas/core';

export const ShakeSpring = (intensity?: number) => ({
    mass: 0.1,
    stiffness: 100.0,
    damping: 0.9,
    initialVelocity: 10e2 * (intensity ?? 1),
});

export const shake = (cb: (val: number) => void, intensity?: number) =>
    spring(ShakeSpring(intensity), 0, 0, 0.01, cb);

export interface BobOptions {
    /** peak offset from the resting position, in px (default 10) */
    amplitude?: number;
    /** seconds for one full up-and-back oscillation (default 1.8) */
    cycle?: number;
    /** which axis to bob along (default 'y') */
    axis?: 'x' | 'y';
    /** easing for each half-swing (default easeInOutSine) */
    ease?: TimingFunction;
    /** wait this long before starting — handy for phase-staggering a group */
    delay?: number;
}

/**
 * Make `node` bob/float in place for `seconds`, as a **fire-and-forget task
 * attached to the scene root**.
 *
 * Because {@link @motion-canvas/core#spawn | spawn} parents the task to the
 * root thread (not the calling one), the bob runs *concurrently* with whatever
 * comes next and never blocks the surrounding timeline — you call it like a
 * statement, you don't `yield*` it:
 *
 * ```ts
 * // float three shapes for as long as the "forms-bob" event lasts
 * forms.forEach((f, i) =>
 *   bob(f, useDuration('forms-bob'), { cycle: 1.7 + i * 0.2, delay: i * 0.25 }),
 * );
 * ```
 *
 * It is bounded by `seconds` (typically a
 * {@link @motion-canvas/core#useDuration | useDuration}), so it always
 * terminates and settles back to the resting position — the scene can still
 * end cleanly (an *un*bounded spawn would keep the render from ever finishing).
 * The resting position is sampled when the bob actually begins (after `delay`),
 * so entrance tweens that move the node first are respected.
 *
 * @returns the spawned task, which may be passed to
 *          {@link @motion-canvas/core#cancel | cancel} (from the root scope) to
 *          stop it before `seconds` elapses.
 */
export function bob(
    node: Node,
    seconds: number,
    { amplitude = 10, cycle = 1.8, axis = 'y', ease = easeInOutSine, delay = 0 }:
        BobOptions = {},
): ThreadGenerator {
    const signal = axis === 'x' ? node.position.x : node.position.y;
    return spawn(function* () {
        if (delay > 0) yield* waitFor(delay); // phase-stagger a group
        const base = signal();
        yield* loopFor(seconds, () =>
            chain(
                signal(base - amplitude, cycle / 2, ease),
                signal(base + amplitude, cycle, ease),
                signal(base, cycle / 2, ease),
            ),
        );
        signal(base);
    });
}
