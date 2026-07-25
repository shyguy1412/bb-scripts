import { DynamicNS } from '@/std/core/dynamic';
import * as calls from './calls';
import { Memo } from '@/std/react-burner';
import { KernelState } from '@/home/bin/kernel';

export type Calls = {
    [K in keyof typeof calls]: ReturnType<typeof calls[K]>;
};

export function useKernel(ns: DynamicNS, kernel: KernelState): Calls {
    const boundCalls = Object.entries(calls).map(([k, v]) =>
        [
            k,
            v(ns, kernel),
        ] as const
    );
    return Object.fromEntries(boundCalls) as Calls;
}
