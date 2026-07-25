import { loadDashboard } from '@/apps/Dashboard';
import { Calls, useKernel } from '@/lib/kernel';
import { DynamicNS } from '@/std/core/dynamic';
import { respawn, useReactBurner } from '@/std/react-burner';

export function service(ns: DynamicNS, kernel: Calls) {
    const { useMemo, rootPid } = useReactBurner(ns);
    const { suspend, dashboard } = kernel;

    const oldMtime = useMemo(
        () => ns('getFileMetadata', [ns('self').filename]).mtime,
        {},
    );

    const tailPid = useMemo(() => loadDashboard(ns, kernel.kernelPid()), { oldMtime });

    useMemo(({ tailPid }) => {
        dashboard(tailPid);
    }, { tailPid });

    const newMtime = useMemo(
        () => ns('getFileMetadata', [ns('self').filename]).mtime,
        { oldMtime },
    );

    const changed = useMemo(
        ({ oldMtime, newMtime }) => oldMtime != newMtime,
        { oldMtime, newMtime },
    );

    useMemo(({ changed, tailPid }) => {
        newMtime.invalidate();
        if (changed) {
            oldMtime.invalidate();
            console.log('closing ', tailPid);

            globalThis['document']
                .querySelectorAll<HTMLButtonElement>('[title="Close window"]')
                .forEach((e) => e.click());
            respawn(ns);
        }
        suspend(1000);
    }, { changed, tailPid });
}
