import { Calls, useKernel } from '@/lib/kernel';
import { DynamicNS } from '@/std/core/dynamic';
import { useReactBurner } from '@/std/react-burner';

export function service(ns: DynamicNS, kernel: Calls) {
    const { useMemo, rootPid } = useReactBurner(ns);
    const { suspend, report } = kernel;
    const count = useMemo(() => 0, {});

    useMemo(({ count }, memos) => {
        console.log('COUNT ', count);

        report({ type: 'count-progress', count });
        memos.count.set(count + 1);
        suspend(1000);
    }, { count });
}
