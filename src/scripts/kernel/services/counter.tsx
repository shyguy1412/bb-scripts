import { reservePort } from '@/scripts/kernel/port';
import {
    KernelRuntime,
    respawn,
    suspend,
    useKernelState,
} from '@/scripts/kernel/runtime';
import { connectToDashboard, useChannel } from '@/scripts/kernel/services/Dashboard';
import React, { useState } from 'react';

const COUNTER_PORT = reservePort();

export function App() {
    const [count, setCount] = useState(0);
    useChannel('counter', setCount);

    return <div>{count}</div>;
}

export function process(runtime: KernelRuntime) {
    const [write] = connectToDashboard(runtime, COUNTER_PORT);

    const [state] = useKernelState(runtime, { num: 0 });
    state.num++;

    write('counter', state.num);

    if (state.num < 5) {
        respawn(runtime.ns);
    }

    if (state.num < 10) {
        suspend(runtime, 500);
    }
}
