import { connect_to_nukeall } from '@/lib/services/nukeall';
import { createDynamicContext } from '@/std/core/dynamic';
import { getAllServers } from '@/std/net';

export async function main(ns: NS) {
    const dynamic = createDynamicContext(ns);

    for (const s of getAllServers(dynamic)) {
        ns.tprint(s);
        ns.scp(ns.args[0] + '', s);
    }
}
