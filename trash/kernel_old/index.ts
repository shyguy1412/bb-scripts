import { createDynamicContext, DynamicArguments, Path } from '@/std/core/dynamic';
import { Memo, respawn, useReactBurner } from '@/std/react-burner';
import * as services from '@/trash/kernel_old/services/enabled';
import * as kernelHooks from '@/trash/kernel_old/hooks';
import { getReservedPorts, reservePort } from '@/trash/kernel_old/ports';
import { DASHBOARD_PORT } from '@/apps/Dashboard';

export type Service = keyof typeof services;
export const KERNEL_PORT = reservePort();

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
    if (!_ns.self().parent) {
        // console.clear();
    }

    const ns = createDynamicContext(_ns, () => {
        console.log('RAM OVERFLOW');
        _ns.exit();
    });

    if (_ns.pid <= getReservedPorts()) {
        respawn(ns);
    }

    // console.log(1);

    // const ktime = ns('getFileMetadata', [ns('self').filename]).mtime;
    // console.log({ ktime });
    // if (!_ns.self().parent) {
    //     respawn(ns, 0);
    // }
    // return;

    const hooks = useReactBurner(ns);
    const {
        useMemo,
        useHooks,
        useSnapshots,
        useComputed,
        useMutably,
        rootPid,
    } = hooks;
    const {
        // useDashboard,
        useQueue,
        useTask,
        // useSystemCalls,
    } = useHooks(hooks, kernelHooks);

    if (_ns.pid - rootPid > 10000) {
        throw new Error('too much recursion');
    }

    const kernelPid = useMemo(() => ns('pid'), {}).snapshot();
    // const dashboardPid = useDashboard(services, kernelPid);

    const queue = useQueue([
        { due: 0, service: 'hmr', id: crypto.randomUUID() },
        // { due: 1, service: 'count', id: crypto.randomUUID() },
    ]);

    const task = useTask(queue);

    useSnapshots(({ queue, task }) => {
        queue.unshift(task);
        const states = queue
            .filter((t) => t.state)
            .map((t) => ({
                service: t.service,
                state: ns('peek', [t.state!]),
            }));

        ns('atExit', [
            () =>
                ns('port.write', [DASHBOARD_PORT, {
                    type: 'kernel',
                    data: { queue, states },
                }]),
            '__report_kernel_state',
        ]);
    }, { queue, task });

    useMemo(({ task }) => {
        if (task.state) {
            const state = ns('readPort', [task.state]);
            state.extra = task;
            ns('port.write', [ns('self').parent, state]);
        } else {
            task.rootPid = ns('pid');
        }
        task.state = ns('self').pid;

        services[task.service].service(ns);
    }, { task });

    //read last state to prevent mem leak
    useComputed((args) => {
        console.log('exited', args.task);

        if (!args.task) { return; }

        ns('port.read', [ns('self').parent]);
        task.invalidate();
    }, { task });

    console.log('TODO: listen for new tasks');
}
