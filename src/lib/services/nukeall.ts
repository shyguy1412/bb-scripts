import { connect_to_kernel } from '@/home/bin/kernel';
import { createDynamicContext, DynamicNS } from '@/std/core/dynamic';
import { create_service_interface, Request } from '@/lib/service';
import { useReactBurner } from '@/std/react-burner';
import { getAllServers } from '@/std/net';
import { Server } from 'NetscriptDefinitions';
import __META_FILENAME from 'meta:filename';

type GetNukedRequest = Request<'nuked', undefined>;
type GetRemainingRequest = Request<'remaining', undefined>;

type NukeAllRequest = GetNukedRequest | GetRemainingRequest;

const [
    connect_to_nukeall,
    create_request_channel,
    create_response_channel,
    register_service,
] = create_service_interface<NukeAllRequest, [string[], string]>(
    __META_FILENAME,
);
export { connect_to_nukeall };

export const main = (ns: NS) => service(createDynamicContext(ns));
export function service(ns: DynamicNS) {
    const hooks = useReactBurner(ns);
    const { useMemo, rootPid } = hooks;

    const servers = useMemo(() =>
        getAllServers(ns)
            .filter((s) => s != 'home')
            .map((s) => ns('getServer', [s]))
            .filter((s) => !s.hasAdminRights)
    );

    useMemo(({ servers }) => {
        servers.map((s) => nukeServer(ns, s));
    }, { servers });

    servers.invalidate();

    console.log('NUKEALL TICK');

    // connect_to_kernel();
}

function nukeServer(ns: DynamicNS, server: Server): boolean {
    const portOpeners = [
        'brutessh',
        'ftpcrack',
        'relaysmtp',
        'httpworm',
        'sqlinject',
    ] as const satisfies (keyof NS)[];

    for (let i = 0; i < (server.numOpenPortsRequired ?? 5); i++) {
        ns(portOpeners[i], [server.hostname]);
    }

    const rooted = ns('nuke', [server.hostname]);

    if (rooted) {
        ns('tprint', ['Rooted: ', server.hostname]);
    }

    return rooted;
}
