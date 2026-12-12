import { DynamicNS } from '@/std/core/dynamic';
import { Hooks, ReactBurnerHooks, respawn } from '@/std/react-burner';

const ID_SYMBOL = Symbol();
const VALUE_SYMBOL = Symbol();

export type Memo<T> = {
    [ID_SYMBOL]: string;
    [VALUE_SYMBOL]: () => T;
    invalidate: () => void;
    snapshot: () => T;
    set: (v: T | ((p: T) => T)) => void;
};

type MemoArgs<T extends Record<string, Memo<any>>> = {
    [K in keyof T]: ReturnType<T[K][typeof VALUE_SYMBOL]>;
};

type MemoState<T> = {
    v?: T;
    d?: string[];
    m?: string;
};

const moduleDiscriminator = crypto.randomUUID() + '-';
let id = 0;

export const useMemo = (
    ns: DynamicNS,
    getState: <T>() => MemoState<T>,
) => //
    /** The primary hook. It takes care of memoization and freeing ram after ns calls */
    function <T, D extends (Record<string, Memo<any>> | undefined)>(
        init: (
            v: D extends Record<string, Memo<any>> ? MemoArgs<D> : undefined,
            // memos: D extends Record<string, Memo<any>> ? D : undefined,
        ) => T,
        dependencies?: D,
        shouldRespawnOnCompletion = true,
    ): Memo<T> {
        const state = getState<T>();

        const deps = Object
            .values(dependencies ?? { _: moduleDiscriminator + ++id })
            .map((dep) => dep[ID_SYMBOL]);

        const isMemoed = state.d && state.d.length == deps.length &&
            deps.every((dep) => state.d!.includes(dep));

        if (!('v' in state) || !isMemoed) {
            const args = Object.entries(dependencies ?? {}).map((
                [k, v],
            ) => [k, (v as Memo<any>)[VALUE_SYMBOL]()]);
            state.v = init(
                Object.fromEntries(args),
                // dependencies as any,
            );
            state.m = moduleDiscriminator + ++id;
            state.d = deps;
            shouldRespawnOnCompletion && respawn(ns);
        }

        return {
            [ID_SYMBOL]: state.m!,
            [VALUE_SYMBOL]: () => state.v!,
            invalidate: () => state.d = undefined,
            snapshot: () => structuredClone(state.v)!,
            set: (v) => {
                // @ts-ignore
                state.v = typeof v == 'function' ? v(state.v!) : v;
                state.m = moduleDiscriminator + ++id;
            },
        };
    };

export const useComputed = (
    ns: DynamicNS,
    getState: <T>() => MemoState<T>,
) => //
    /** This is a QOL wrapper around useMemo that sets shouldRespawn to false
     *  The assumption is that withing useComputed no ns functions get called
     */
    function <T, D extends (Record<string, Memo<any>>)>(
        cb: (
            v: D extends Record<string, Memo<any>> ? MemoArgs<D> : undefined,
        ) => T,
        dependencies: D,
    ): Memo<T> {
        return useMemo(ns, getState)(cb, dependencies, false);
    };

export const useMutably = (
    ns: DynamicNS,
    _: unknown,
) => //
    /**
     * This function provides mutable references to the inner memo values
     */
    function <T, D extends (Record<string, Memo<any>>)>(
        cb: (v: MemoArgs<D>) => T,
        dependencies: D,
    ): T {
        const args = Object.entries(dependencies ?? {}).map((
            [k, v],
        ) => [k, v[VALUE_SYMBOL]()]);
        return cb(Object.fromEntries(args));
    };

export const useSnapshots = (
    ns: DynamicNS,
    _: unknown,
) => //
    /** This function is very similiar to useMemo except that it always runs and acts on structured clones of the memos.
     *  Its primary use is for side effects
     */
    function <T, D extends (Record<string, Memo<any>>)>(
        cb: (v: MemoArgs<D>) => T,
        dependencies: D,
    ): T {
        const args = Object.entries(dependencies ?? {}).map((
            [k, v],
        ) => [k, v.snapshot()]);
        return cb(Object.fromEntries(args));
    };

export const useHooks = (
    ns: DynamicNS,
    _: unknown,
) => function <
    H extends Record<string, (ns: DynamicNS, hooks: ReactBurnerHooks) => unknown>,
>(
    reactBurner: ReactBurnerHooks,
    hooks: H,
) {
        const boundHooks = Object.entries(hooks).map(([k, v]) =>
            [k, v(ns, reactBurner)] as const
        );
        return Object.fromEntries(boundHooks) as Hooks<H>;
    };
