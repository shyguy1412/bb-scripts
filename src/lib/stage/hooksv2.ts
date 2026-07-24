import { createDynamicContext, DynamicNS } from '@/lib/dynamic';
import { Result } from '@/lib/result';
import { create_service_interface, register_as_service, Request } from '@/lib/service';
import { respawn } from '@/lib/stage';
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
const VALUE_SYMBOL = Symbol();
//only take functions
//inject deps into function
//make value hidden my symbol so no outside access possible

export type Memo<T> = {
    [ID_SYMBOL]: string;
    [VALUE_SYMBOL]: () => T;
    invalidate: () => void;
    useMutably: <R>(cb: (value: T) => R) => R;
};

type MemoArgs<T extends Record<string, Memo<any>>> = {
    [K in keyof T]: ReturnType<T[K][typeof VALUE_SYMBOL]>;
};

type MemoState = {
    v?: any;
    d?: string[];
    m?: string;
};

export const useMemo = (ns: DynamicNS, getState: () => MemoState) =>
    function <T, D extends (Record<string, Memo<any>> | undefined)>(
        init: (v: D extends Record<string, Memo<any>> ? MemoArgs<D> : undefined) => T,
        dependencies?: D,
    ): Memo<T> {
        const state = getState();

        const deps = Object.values(dependencies ?? { _: crypto.randomUUID() }).map((
            dep,
        ) => dep[ID_SYMBOL]);

        const isMemoed = state.d && state.d.length == deps.length &&
            deps.every((dep) => state.d!.includes(dep));

        if (!('v' in state) || !isMemoed) {
            const args = Object.entries(dependencies ?? {}).map((
                [k, v],
            ) => [k, (v as Memo<any>)[VALUE_SYMBOL]()]);
            state.v = init(Object.fromEntries(args));
            state.m = crypto.randomUUID();
            state.d = deps;
            respawn(ns);
        }

        return {
            [ID_SYMBOL]: state.m!,
            [VALUE_SYMBOL]: () => state.v!,
            useMutably: (cb) => cb(state.v),
            invalidate: () => {
                state.d = undefined;
            },
        };
    };
