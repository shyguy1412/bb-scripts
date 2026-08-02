import { createDynamicContext, DynamicNS } from '@/std/core/dynamic';
import { respawn, useReactBurner } from '@/std/react-burner';
import { getAllServers } from '@/std/net';
import { Server } from 'NetscriptDefinitions';
import __META_FILENAME from 'meta:filename';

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
    respawn(ns, 1000);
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
