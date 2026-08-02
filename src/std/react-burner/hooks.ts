import { DynamicNS } from '@/std/core/dynamic';
import { respawn } from '@/std/react-burner';

const ID_SYMBOL = Symbol();
const VALUE_SYMBOL = Symbol();

export type Memo<T> = {
    [ID_SYMBOL]: string;
    [VALUE_SYMBOL]: () => T;
    invalidate: () => void;
    useMutably: <R>(cb: (value: T) => R) => R;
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

export const useMemo = (
    ns: DynamicNS,
    useState: <T>(cb: (state: MemoState<T>) => Memo<T>) => Memo<T>,
) => function <T, D extends (Record<string, Memo<any>> | undefined)>(
    init: (
        v: D extends Record<string, Memo<any>> ? MemoArgs<D> : undefined,
        memos: D extends Record<string, Memo<any>> ? D : undefined,
    ) => T,
    dependencies?: D,
): Memo<T> {
    return useState<T>((state) => {
        const deps = Object.values(dependencies ?? { _: crypto.randomUUID() }).map((
            dep,
        ) => dep[ID_SYMBOL]);

        const isMemoed = state.d && state.d.length == deps.length &&
            deps.every((dep) => state.d!.includes(dep));

        if (!('v' in state) || !isMemoed) {
            const args = Object.entries(dependencies ?? {}).map((
                [k, v],
            ) => [k, (v as Memo<any>)[VALUE_SYMBOL]()]);
            state.v = init(Object.fromEntries(args), dependencies as any);
            state.m = crypto.randomUUID();
            state.d = deps;
            respawn(ns);
        }

        return {
            [ID_SYMBOL]: state.m!,
            [VALUE_SYMBOL]: () => state.v!,
            useMutably: (cb) => cb(state.v!),
            invalidate: () => {
                state.d = undefined;
            },
            set: (v) => {
                //@ts-ignore
                state.v = typeof v == 'function' ? v(state.v!) : v;
                state.m = crypto.randomUUID();
            },
        };
    });
};
