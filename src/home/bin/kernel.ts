import { service as nukeall } from '@/lib/services/nukeall';
import { createDynamicContext } from '@/std/os/dynamic';
import { create_service_interface, Request } from '@/lib/service';
import { useMultiplexer, useReactBurner } from '@/std/react-burner';
import * as kernel from '@/lib/services/kernel';

const [
    connect,
    requests,
    respond,
] = create_service_interface<kernel.KernelRequest, undefined>('kernel');
export const connect_to_kernel = connect;

export async function main(_ns: NS) {
    const ns = createDynamicContext(_ns);

    const { rootPid, tick } = useMultiplexer(ns, [
        (ns) => {
            const { useMemo, rootPid } = useReactBurner(ns);
            useMemo(() => {
                for (const request of requests(_ns, rootPid)) {
                    //@ts-ignore
                    kernel[request.type](ns, request);
                }
            }, {});
        },
        nukeall,
    ]);

    // const b = useMemo(() => {
    //     const d = useMemo(() => {
    //         return 'd';
    //     }, {});

    //     return 'b';
    // });

    //service multiplexing
    //spawnsleep function that pushes a sleep value to a queue
    //the main controller will always sleep the smallest amount of time
}
