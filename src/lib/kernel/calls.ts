import { DashboardData } from '@/apps/Dashboard/index';
import { KernelState } from '@/home/bin/kernel';
import { DynamicNS } from '@/std/core/dynamic';
import { respawn } from '@/std/react-burner';

export const pid = (_: DynamicNS, kernel: KernelState) => kernel.pid;

export const suspend = (ns: DynamicNS, kernel: KernelState) => (amount: number) => {
    kernel.task.useMutably((task) => {
        task.due = performance.now() + amount;
        kernel.queue.set((q) => (q.push(task), q));
    });

    respawn(ns);
};

// export const dashboard = (ns: DynamicNS, kernel: KernelState) => (pid: number) => {
//     kernel.dashboardPid.set(pid);
// };

export const report = (ns: DynamicNS, kernel: KernelState) => (data: DashboardData) => {
    ns('writePort', [kernel.pid, data]);
};
