import { ApiMessage } from '@/trash/kernel_old/service';
import { DynamicNS } from '@/std/core/dynamic';
import { consumePort } from '@/std/net';
import { useReactBurner } from '@/std/react-burner';

//export interface to dashboard
//dashboard can index services, grab interface and then send a msg to the kernel
//the message is {taskID, data}
//the kernel pushes data to a queue for the corresponding task
//the task can then call receive() to get a generator over these messages

type CountReporterMessage = ApiMessage<{ reset: undefined; }>;

export const useApi = (ns: DynamicNS, rootPid: number) => (msg: CountReporterMessage) => {
    ns('writePort', [rootPid, msg]);
};

export function service(ns: DynamicNS) {
    const { useComputed, rootPid } = useReactBurner(ns);
    // const { suspend, report } = systemCalls;

    const count = useComputed(() => 0, {});

    for (const _ of consumePort<CountReporterMessage>(ns, rootPid)) {
        count.invalidate();
    }

    count.set((count) => count + 1);
    report(count);
    suspend(1000);
}