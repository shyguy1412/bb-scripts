import { createDynamicContext, DynamicArguments, Path } from '@/std/core/dynamic';
import { Memo, respawn, useReactBurner } from '@/std/react-burner';
import * as services from '@/lib/services/enabled';
import { useKernel } from '@/lib/kernel';
import React from 'react';

export type Task = {
    due: number;
    service: keyof typeof services;
    state: number | undefined;
};

export type KernelState = {
    queue: Memo<Task[]>;
    task: Memo<Task>;
    pid: number;
};

const loggedNs = (_ns: NS, cb: (usage: Record<string, number>) => void) => {
    const ns = createDynamicContext(_ns);
    const ramusage = {} as Record<string, number>;
    _ns.atExit(cb.bind(undefined, ramusage), '__ram_usage_report');
    return function <F extends Path<NS>>(...[name, args]: DynamicArguments<F>) {
        const cost = _ns.getFunctionRamCost(name);
        ramusage[name] = cost;
        //@ts-ignore
        return ns(name, args);
    };
};

export async function main(_ns: NS) {
    const ns = loggedNs(
        _ns,
        (data) =>
            _ns.writePort(_ns.self().parent ? rootPid : _ns.pid, {
                type: 'ram-usage',
                data,
            }),
    );

    const { useMemo, rootPid } = useReactBurner(ns);
    if (_ns.pid - rootPid > 10000) {
        throw new Error('too much recursion');
    }

    // useMemo(console.clear, {});
    const queue = useMemo(
        () =>
            [
                { service: 'hmr', due: 0 },
                { service: 'dashboard', due: 0 },
            ] as Task[],
        {},
    );

    const task = useMemo(({ queue }) => {
        queue.sort((a, b) => a.due - b.due);
        const task = queue[0];

        if (!task) { throw new Error('Ran out of tasks'); }

        const wait = Math.max(0, task.due - performance.now());

        if (wait != 0) { respawn(ns, wait); }

        return queue.shift()!;
    }, { queue });

    const kernel = useKernel(ns, {
        queue,
        task: task,
        pid: rootPid,
    });

    useMemo(() => {
        kernel.report({ type: 'services', data: Object.keys(services) });
    }, {});

    useMemo(({ task }, memos) => {
        if (task.state) {
            ns('writePort', [ns('self').parent, ns('readPort', [task.state])]);
        }
        task.state = ns('self').pid;

        services[task.service].service(ns, kernel);
    }, { task });

    //read last state to prevent mem leak
    useMemo((args) => {
        console.log('exited', args.task);

        if (!args.task) { return; }

        ns('readPort', [ns('self').parent]);
        task.invalidate();
    }, { task });

    console.log('listen for new tasks');
}
