import { DynamicNS } from '@/lib/std/os/dynamic';
import * as hooks from './hooks';
export type { Memo } from './hooks';

export type Hooks = {
    [K in keyof typeof hooks]: ReturnType<typeof hooks[K]>;
};

type GlobalState = {
    rootPid: number;
    states: any[];
};

type MultiplexerState = {
    cur: number;
    states: GlobalState[];
};

export function useMultiplexer(ns: DynamicNS, f: ((ns: DynamicNS) => any)[]) {
    const self = ns('self');

    const state: MultiplexerState = self.parent ? ns('readPort', [self.parent]) : {
        cur: 0,
        states: f.map(() => ({
            rootPid: self.pid,
            states: [],
        })),
    };

    //reserve the parent pid for services
    if (!self.parent) {
        // console.clear();

        ns('writePort', [self.pid, state]);
        respawn(ns);
    }

    const cur = state.cur++;
    state.cur %= state.states.length;

    const handle = ns('getPortHandle', [self.pid]);
    ns('nextPortWrite', [self.pid]).then(() => {
        state.states[cur] = handle.read();

        handle.write(state);
    });

    ns('writePort', [self.parent, state.states[cur]]);
    return { rootPid: state.states[cur].rootPid, tick: () => f[cur](ns) };
}

export function useReactBurner(ns: DynamicNS): Hooks & { rootPid: number } {
    const self = ns('self');

    let cur = 0;
    const global: GlobalState = self.parent ? ns('readPort', [self.parent]) : {
        rootPid: self.pid,
        states: [],
    };

    ns('atExit', [
        () => (ns('writePort', [self.pid, global])),
        '__reactburner_global',
    ]);

    //reserve the parent pid for services
    if (!self.parent) {
        respawn(ns);
    }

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
