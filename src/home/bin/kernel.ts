import { createDynamicContext, DynamicNS } from '@/std/core/dynamic';
import { Memo, respawn, useReactBurner } from '@/std/react-burner';
import * as services from '@/lib/services/enabled';
import { useKernel } from '@/lib/kernel';
import { consumePort } from '@/std/net';

type MultiplexerState = {
    cur: number;
    rootPid: number;
    states: Record<string, any>;
};

export function useMultiplexer(
    ns: DynamicNS,
    f: ((ns: DynamicNS) => void)[],
    init?: (rootPid: number) => void,
) {
    const self = ns('self');

    const state: MultiplexerState = self.parent ? ns('readPort', [self.parent]) : {
        cur: 0,
        states: f.map(() => ({
            rootPid: self.pid,
            states: [],
        })),
    };

    //reserve the parent pid for services
    if (!self.parent) {
        state.rootPid = self.pid;
        ns('writePort', [self.pid, state]);
        init?.(self.pid);
        respawn(ns);
    }

    const cur = state.cur++;
    state.cur %= state.states.length;

    const handle = ns('getPortHandle', [self.pid]);
    ns('nextPortWrite', [self.pid]).then(() => {
        state.states[cur] = handle.read();

        handle.write(state);
    });

    ns('writePort', [self.parent, state.states[cur]]);
    return { rootPid: state.rootPid, tick: () => f[cur](ns) };
}

type Task = {
    due: number;
    service: keyof typeof services;
    state: number | undefined;
};

export type KernelState = {
    queue: Memo<Task[]>;
    task: Memo<Task>;
    dashboardPid: Memo<number>;
    pid: number;
};

export async function main(_ns: NS) {
    const ns = createDynamicContext(_ns);

    const { useMemo, rootPid } = useReactBurner(ns);
    if (_ns.pid - rootPid > 10000) {
        throw new Error('too much recursion');
    }

    useMemo(console.clear, {});

    const queue = useMemo(
        () =>
            [{
                due: performance.now(),
                service: 'dashboard',
            }] as Task[],
        {},
    );

    console.log(rootPid);

    for (const msg of consumePort(ns, rootPid)) {
        console.log(msg);

        if (msg.type == 'task') {
            queue.useMutably((q) => q.push(msg.task));
        }
    }

    const dashboardPid = useMemo(() => 0, {});

    useMemo(({ dashboardPid }) => {
        if (!dashboardPid) {
            return;
        }
        console.log('WRITING SERVICES');
        ns('writePort', [dashboardPid, {
            type: 'services',
            data: Object.keys(services),
        }]);
    }, { dashboardPid });

    const task = useMemo(({ queue }) => {
        queue.sort((a, b) => a.due - b.due);
        const task = queue[0];
        if (!task) {
            throw new Error('Ran out of tasks');
        }
        const wait = Math.max(0, task.due - performance.now());
        if (wait != 0) {
            respawn(ns, wait);
        }
        return queue.shift()!;
    }, { queue });

    useMemo(({ task }, memos) => {
        if (task.state) {
            ns('writePort', [ns('self').parent, ns('readPort', [task.state])]);
            task.state = undefined;
        }
        task.state = ns('self').pid;

        const kernel = useKernel(ns, {
            queue,
            task: memos.task,
            dashboardPid,
            pid: rootPid,
        });

        services[task.service].service(ns, kernel);
    }, { task });

    //read last state to prevent mem leak
    useMemo((args) => {
        if (!args.task) {
            return;
        }
        ns('readPort', [ns('self').parent]);
        task.invalidate();
    }, { task });

    console.log('listen for new tasks');
}
