import { reservePort } from "@/scripts/kernel/port";
import { KernelRuntime, respawn, suspend, useState } from "@/scripts/kernel/runtime";
import { connectToDashboard } from "@/scripts/kernel/services/Dashboard";

const COUNTER_PORT = reservePort();

export function process(runtime: KernelRuntime) {
    const [write, read] = connectToDashboard(runtime, COUNTER_PORT);

    const [state] = useState(runtime, { num: 0 });
    state.num++;

    console.log(state.num);
    write("counter", state.num);

    if (state.num < 5) {
        respawn(runtime.ns);
    }

    if (state.num < 10) {
        suspend(runtime, 500);
    }

}
