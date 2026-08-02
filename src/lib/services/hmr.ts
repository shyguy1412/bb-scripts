import { Calls } from '@/lib/kernel';
import { DynamicNS } from '@/std/core/dynamic';
import { respawn, useReactBurner } from '@/std/react-burner';

export function service(ns: DynamicNS, kernel: Calls) {
    const { useMemo } = useReactBurner(ns);

    const oldMtime = useMemo(
        () => ns('getFileMetadata', [ns('self').filename]).mtime,
        {},
    );

    useMemo(({ oldMtime }) => {
        if (oldMtime == ns('getFileMetadata', [ns('self').filename]).mtime) {
            kernel.suspend(1000);
        }

        globalThis['document']
            .querySelectorAll<HTMLButtonElement>('[title="Close window"]')
            .forEach((e) => e.click());
        const handle = ns('getPortHandle', [ns('self').pid]);

        handle.nextWrite().then(() => handle.clear());

        respawn(ns, 0);
    }, { oldMtime });
}
