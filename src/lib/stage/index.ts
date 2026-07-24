import { DynamicNS } from '@/lib/dynamic';
import * as hooks from './hooksv2';

export type Hooks = {
    [K in keyof typeof hooks]: ReturnType<typeof hooks[K]>;
};

type GlobalState = {
    rootPid: number;
    states: any[];
};

export function useReactBurner(ns: DynamicNS): Hooks {
    const self = ns('self');

    let cur = 0;
    const global: GlobalState = self.parent ? ns('readPort', [self.parent]) : {
        rootPid: self.pid,
        states: [],
    };

    ns('atExit', [() => ns('writePort', [self.pid, global]), '__reactburner_global']);

    //reserve the parent pid for services
    if (!parent) {
        respawn(ns);
    }

    const getState = () => {
        if (cur == global.states.length) {
            global.states.push({});
        }
        const state = global.states[cur];
        cur++;
        return state;
    };

    const boundHooks = Object.entries(hooks).map(([k, v]) =>
        [k, v(ns, getState)] as const
    );
    return Object.fromEntries(boundHooks) as Hooks;
}

export function respawn(ns: DynamicNS, spawnDelay = 0): never {
    ns('spawn', [ns('self').filename, { spawnDelay }]);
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
