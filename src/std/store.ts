import { DynamicNS } from '@/std/core/dynamic';

export function createTailStore<T>(ns: DynamicNS) {
    return [
        () => readTailStore<T>(ns),
        (data: T) => writeTailStore(ns, data),
    ] as const;
}

export function writeTailStore<T>(ns: DynamicNS, data: T) {
    const store = Object.assign([ns('self').filename], { data });
    ns('ui.setTailTitle', [store]);
}

export function readTailStore<T>(ns: DynamicNS) {
    const title = ns('self').title;
    if (typeof title == 'string') { return; }
    const data = title.props.children.data as T;

    return data;
}
