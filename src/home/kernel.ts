import { useQueue } from '@/scripts/kernel/hooks/useQueue';
import { createKernelRuntime, execute, respawn } from '@/scripts/kernel/runtime';
import { DynamicNS } from '@/std/core/dynamic';
import { range } from '@/std/iterTools';
import { consumePort } from '@/std/net';

export async function main(_ns: NS) {
    const runtime = createKernelRuntime(_ns);

    if (!runtime.ns('self').parent) {
        console.clear();
        globalThis['document']
            .querySelectorAll<HTMLButtonElement>('[title="Close window"]')
            .forEach((e) => e.click());
    }

    const queue = useQueue(runtime);

    const task = queue[0];
    if (!task) { throw new Error('Ran out of tasks'); }

    const wait = Math.max(0, task.due - performance.now());
    if (wait != 0) { respawn(runtime.ns, wait); }

    // runtime.ns("atExit");

    execute(runtime, task);

    queue.shift();

    if (queue.length) { respawn(runtime.ns); }

    const collectedMessages = garbageCollector(runtime.ns);
    if (collectedMessages.length == 0) { return; }
    throw new Error(JSON.stringify(collectedMessages, null, 2));
}

function garbageCollector(ns: DynamicNS) {
    return range(1, ns('pid') + 1)
        .flatMap((i) => consumePort(ns, i).map((msg) => ({ port: i, data: msg })))
        .toArray();
}
