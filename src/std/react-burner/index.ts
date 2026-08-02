import { DynamicNS } from '@/std/core/dynamic';
import * as hooks from './hooks';
export type { Memo } from './hooks';

export type Hooks = {
    [K in keyof typeof hooks]: ReturnType<typeof hooks[K]>;
};

type GlobalState = {
    rootPid: number;
    states: any[];
};

export function useReactBurner(ns: DynamicNS): Hooks & { rootPid: number } {
    const self = ns('self');

    let cur = 0;

    const portData = self.parent ? ns('readPort', [self.parent]) : 'NULL PORT DATA';

    const global: GlobalState = portData != 'NULL PORT DATA' ? portData : {
        rootPid: self.pid,
        states: [],
    };

    //reserve the parent pid for services
    if (!self.parent) {
        respawn(ns);
    }

    console.log({ global });

    ns('atExit', [
        () => ns('writePort', [self.pid, global]),
        crypto.randomUUID(),
    ]);

    const useState = (cb: (s: any) => any) => {
        if (cur == global.states.length) {
            global.states.push([]);
        }

        const state = global.states[cur];
        const v = cb(state);
        cur++;
        return v;
    };

    const boundHooks = Object.entries(hooks).map(([k, v]) =>
        [k, v(ns, useState)] as const
    );
    return { ...Object.fromEntries(boundHooks) as Hooks, rootPid: global.rootPid };
}

export function respawn(ns: DynamicNS, spawnDelay = 0): never {
    ns('spawn', [ns('self').filename, { spawnDelay, temporary: true }]);
    ns('exit');
    throw new Error('unreachable');
}

export function createStageContext(ns: NS, init?: () => void) {
    const parent = ns.self().parent;

    if (parent == 0) {
        init?.();
        ns.writePort(ns.pid, { stage: 0, depth: 0 });
    }

    let currentStage = 0;
    let currentDepth = 0;

    const state = ns.readPort(ns.self().parent || ns.pid);

    return (<T>(cb: () => T) => {
        if (currentStage != state.stage && currentDepth == state.depth) {
            const data = state.data[currentStage];
            currentStage++;
            return data as T;
        }

        currentDepth++;
        const result = cb();

        const restOfFunction = (result: T) => {
            currentDepth--;

            ns.writePort(ns.pid, {
                stage: currentStage + 1,
                depth: currentDepth,
                data: (state.data ?? []).concat([result]),
            });

            ns.ramOverride(ns.ramOverride() + 2);
            ns['spawn'](ns.self().filename, { spawnDelay: 0 });

            ns.exit(); //explicit exit to actually stop execution of code
        };

        if ('then' in (result ?? {})) {
            return new Promise(async (r) => {
                restOfFunction(await result);
            });
        } else {
            restOfFunction(result);
        }
    });
}
