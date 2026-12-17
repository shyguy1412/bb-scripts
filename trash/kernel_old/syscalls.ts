import { KERNEL_PORT } from '@/trash/kernel_old';
import { DynamicNS } from '@/std/core/dynamic';
import { respawn } from '@/std/react-burner';

export function suspend(ns: DynamicNS, amount: number) {
    ns('port.write', [KERNEL_PORT, { type: 'suspend', task: ns('pid'), amount }]);

    // const task = taskMemo.snapshot();
    // task.due = performance.now() + amount;
    // queueMemo.set((q) => (q.push(task), q));
    // const nextDue = queueMemo
    //     .snapshot()
    //     .sort((a, b) => a.due - b.due)[0].due;
    // const minWait = nextDue - performance.now();
    // //if the wait is less than 20ms let the queue manager perform a possibly smarter wait algorithm
    // const actualWait = minWait > 20 ? minWait : 0;
    // respawn(ns, actualWait);
    respawn(ns);
}
