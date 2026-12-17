import { KernelRuntime, respawn, useKernelState } from '@/scripts/kernel/runtime';

const ID_SYMBOL = Symbol();
// const VALUE_SYMBOL = Symbol();

export type Memo<T> = {
    [ID_SYMBOL]: number;
    value: T;
    invalidate: () => void;
};

type MemoArgs<T extends Record<string, Memo<any>>> = {
    [K in keyof T]: T[K]['value'];
};

type MemoState<T> = {
    /** Value */
    v?: T;
    /** Dependencies */
    d?: number[];
};

/** The primary hook. It takes care of memoization and freeing ram after ns calls */
export function useKernelMemo<T, D extends Record<string, Memo<any>>>(
    runtime: KernelRuntime,
    init: (
        v: D extends Record<string, Memo<any>> ? MemoArgs<D> : undefined,
        // memos: D extends Record<string, Memo<any>> ? D : undefined,
    ) => T,
    dependencies?: D,
    shouldRespawnOnCompletion = true,
): Memo<T> {
    const [state, id] = useKernelState<MemoState<T>>(runtime, {});

    const deps = Object
        .values(dependencies ?? { [ID_SYMBOL]: crypto.randomUUID() })
        .map((dep) => dep[ID_SYMBOL]);

    const isMemoed = state.d && state.d.length == deps.length &&
        deps.every((dep) => state.d!.includes(dep));

    if (!('v' in state) || !isMemoed) {
        const args = Object.entries(dependencies ?? {}).map((
            [k, v],
        ) => [k, v.value]);
        state.v = init(
            Object.fromEntries(args),
            // dependencies as any,
        );
        state.d = deps;
        shouldRespawnOnCompletion && respawn(runtime.ns);
    }

    return {
        [ID_SYMBOL]: id,
        value: state.v!,
        invalidate: () => state.d = [],
    };
}
