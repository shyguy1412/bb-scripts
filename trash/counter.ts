import { KernelRuntime, useState } from '@/scripts/kernel/runtime';

export function process(runtime: KernelRuntime) {
    const [state] = useState(runtime, { num: 0 });
    state.num++;
    console.log(state.num);

    if (state.num < 5) {
        suspend(runtime.ns);
    }
}
