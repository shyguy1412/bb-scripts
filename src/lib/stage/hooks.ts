import { createDynamicContext } from '@/lib/dynamic';
import { Result } from '@/lib/result';
import { create_service_interface, register_as_service, Request } from '@/lib/service';
import { Dispatch } from 'react';

type UseStateState<T> = {
    value: T;
    dependencies?: string[];
    id: string;
};

export type State<T = any> = {
    get(): T;
    set(v: T): void;
    refresh: () => void;
    [ID_SYMBOL]: () => string;
};

const ID_SYMBOL = Symbol();
//only take functions
//inject deps into function
//make value hidden my symbol so no outside access possible

export const useState = (ns: NS) =>
<T>(
    initial: T | (() => T),
    dependencies?: State[],
    log = false,
): State<T> => {
    let init = false;
    const hookState: HookState<UseStateState<T>> = useHookState<UseStateState<T>>(
        ns,
        () => (init = true, {
            value: typeof initial == 'function' ? (initial as any)() : initial,
            id: crypto.randomUUID(),
        }),
    );

    if (init && typeof initial == 'function') {
        hookState.commit();
    }

    const state: State<T> = {
        get: () => hookState.state.value,
        set: (value: T) => {
            hookState.state.value = value;
            hookState.state.id = crypto.randomUUID();
            hookState.patch();
        },
        refresh: () => {
            hookState.state.dependencies = [crypto.randomUUID()];
            hookState.commit();
        },
        [ID_SYMBOL]: () => hookState.state.id,
    };

    if (dependencyCheck(hookState, dependencies ?? []) || init) {
        return state;
    }

    hookState.state.value = typeof initial == 'function' ? (initial as any)() : initial;
    hookState.state.id = crypto.randomUUID();

    if (typeof initial == 'function') {
        hookState.commit();
    } else {
        hookState.patch();
    }

    return state;
};

type MaybeAsyncCallback = (() => Promise<unknown>) | (() => unknown);
type Void<T> = T extends Promise<any> ? Promise<void> : void;
type UseEffectState = { dependencies?: string[] };

export const useEffect = (ns: NS) =>
<T extends MaybeAsyncCallback>(
    cb: T,
    dependencies?: State[],
): Void<ReturnType<T>> => {
    const hookState: HookState<UseEffectState> = useHookState<UseEffectState>(
        ns,
        () => ({}),
    );

    if (dependencyCheck(hookState, dependencies)) {
        //@ts-ignore
        return;
    }

    const result = cb();

    if (!result || typeof result != 'object' || !('then' in result)) {
        //@ts-ignore result is not thenable
        return;
    }

    //@ts-ignore result is thenable
    return new Promise(async (r) => (await result, r()));
};

export const useComputed =
    (ns: NS) => <T>(compute: () => T, dependencies: State[], log = false): State<T> => {
        let state = useState(ns)(compute, dependencies, log);
        return state;
    };

type PollState<T> = {
    poll: PollReady<T> | PollPending;
    attempts: number;
    dependencies: undefined | string[];
};
type PollReady<T> = { ready: true; value: T };
type PollPending = { ready: false };

export const usePoll = (ns: NS) =>
<T>(
    cb: (resolve: (...[value]: T extends undefined ? [] : [T]) => void) => void,
    dependencies: State[],
    interval = 100,
    attempts?: number,
) => {
    const hookState: HookState<PollState<T>> = useHookState<PollState<T>>(
        ns,
        () => ({ attempts: 0, poll: { ready: false }, dependencies: undefined }),
    );

    if (dependencyCheck(hookState, dependencies) && hookState.state.poll.ready) {
        return hookState.state.poll.value;
    }

    let result: { value: T } | undefined;
    cb((...args) => {
        result = { value: args[0] as T };
    });
    hookState.state.attempts++;

    if (attempts && attempts < hookState.state.attempts) {
        throw new Error('Poll ran out of attempts');
    }

    if (result) {
        hookState.state.poll = { ready: true, value: result.value };
        hookState.state.attempts = 0;
        hookState.patch();
        return result;
    }
    console.log('poll delay: ' + interval);
    hookState.commit(interval);
};

// export const useSignal = (ns: NS) => () => {
//     const [, setFlag] = useState(ns)(false);

//     return [signal, () => setFlag(!flag)] as const;
// };

export const dynamic: (ns: NS) => ReturnType<typeof createDynamicContext> = (ns: NS) =>
    createDynamicContext(ns);

export const spawnSleep = (ns: NS) => (delay = 0, reset = false) => {
    useGlobalState(
        ns,
        (state) => {
            if (reset) {
                state.states.length = 0;
            }
        },
        true,
        delay,
    );
};

type HookState<T> = {
    state: T;
    patch(): void;
    commit(delay?: number): never;
};

export type GlobalState = {
    rootPid: number;
    cur: number;
    states: any[];
};

export const useRootPid = (ns: NS) => <T>(cb: (port: number) => T): T => {
    const rootPid = useGlobalState(ns, (global) => global.rootPid);
    return cb(rootPid);
};

function useGlobalState<T>(
    ns: NS,
    cb: (gobal: GlobalState) => T,
    commit = false,
    delay = 0,
): T {
    const global = ns.readPort(ns.pid);
    const r = cb(global);

    if (commit) {
        global.cur = 0;
    }

    ns.writePort(ns.pid, global);
    if (commit) {
        ns.ramOverride(ns.ramOverride() + 2);
        ns['spawn'](ns.self().filename, { spawnDelay: delay, temporary: true });
        ns.exit();
    }
    return r;
}

function useHookState<T>(ns: NS, init: () => T): HookState<T> {
    const [id, state] = useGlobalState(ns, (global) => {
        if (global.states.length <= global.cur) {
            global.states.push(init());
        }
        return [global.cur, global.states[global.cur++] as T];
    });

    const updateState = (commit = false, delay = 0) =>
        useGlobalState(
            ns,
            (global) => global.states[id] = hookState.state,
            commit,
            delay,
        );

    const hookState: HookState<T> = {
        state,
        patch: () => updateState(),
        commit: (delay: number) => updateState(true, delay) as never,
    };

    return hookState;
}

function dependencyCheck(
    hookState: HookState<{ dependencies?: string[] }>,
    dependencies?: State[],
) {
    if (
        dependencies &&
        hookState.state &&
        hookState.state.dependencies?.length == dependencies?.length &&
        dependencies.every(({ [ID_SYMBOL]: id }, i) =>
            hookState.state.dependencies![i] == id()
        )
    ) {
        return true;
    }
    hookState.state.dependencies = (dependencies ?? []).map(({ [ID_SYMBOL]: id }) =>
        id()
    );
    hookState.patch();

    return false;
}
