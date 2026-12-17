import { KernelRuntime, Task, useKernelState } from '@/scripts/kernel/runtime';

/**
 * A queue of tasks sorted by scheduling.
 * @param runtime
 * @returns
 */
export function useQueue(runtime: KernelRuntime): Task[] {
    const [queue] = useKernelState(runtime, [
        // { due: 0, service: "shotgun", id: crypto.randomUUID(), state: [] },
        { due: 0, service: 'dashboard', id: crypto.randomUUID(), state: [] },
        { due: 1, service: 'hmr', id: crypto.randomUUID(), state: [] },
        { due: 1, service: 'counter', id: crypto.randomUUID(), state: [] },
    ] as Task[]);
    queue.sort((a, b) => a.due - b.due);
    return queue;
}
