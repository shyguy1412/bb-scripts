import { useKernelMemo } from '@/scripts/kernel/hooks/useMemo';
import { KernelRuntime, respawn, suspend } from '@/scripts/kernel/runtime';

export function process(runtime: KernelRuntime) {
    const { ns } = runtime;
    const oldMtime = useKernelMemo(
        runtime,
        () => ns('getFileMetadata', [ns('self').filename])!.mtime,
        {},
    ).value;

    if (oldMtime == ns('getFileMetadata', [ns('self').filename])!.mtime) {
        suspend(runtime, 1000);
    }

    respawn(ns, 0);
}
