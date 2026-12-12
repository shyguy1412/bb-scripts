import { Service } from "@/trash/kernel_old";
import { DynamicNS } from "@/std/core/dynamic";
import { ReactBurnerHooks, Memo, respawn } from "@/std/react-burner";

export type Task = {
    due: number;
    service: Service;
    id: string;
    state?: number;
    rootPid?: number;
};

export const useQueue = (_: DynamicNS, { useComputed }: ReactBurnerHooks) =>
    (
        initialTasks: Task[],
    ) => useComputed(() => initialTasks, {});

export const useTask = (ns: DynamicNS, { useMemo }: ReactBurnerHooks) =>
    (
        queue: Memo<Task[]>,
    ) => useMemo(({ queue }) => {
        queue.sort((a, b) => a.due - b.due);
        const task = queue[0];

        if (!task) { throw new Error('Ran out of tasks'); }

        const wait = Math.max(0, task.due - performance.now());

        //TODO: Better alg for waiting
        if (wait != 0) { respawn(ns, wait); }

        return queue.shift()!;
    }, { queue });
