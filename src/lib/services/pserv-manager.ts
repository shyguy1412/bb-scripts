import { useReactBurner } from '@/std/react-burner';
import { DynamicNS } from '@/std/core/dynamic';
import { useMemo } from 'react';

export function service(ns: DynamicNS) {
    const { useMemo } = useReactBurner(ns);
    const money = useMemo(() => ns('getPlayer').money, {});
    const limit = useMemo(() => ns('cloud.getServerLimit'), {});
    const costPerGb = useMemo(() => ns('cloud.getServerCost', [1]));

    useMemo((a) => console.log(a), { money, limit, costPerGb });

    // for (let i = ns.cloud.getServerNames().length; i < ns.cloud.getServerLimit(); i++) {
    //     ns.cloud.purchaseServer('pserv', 2);
    // }

    // while (true) {
    //     const upgrade = ns.cloud.getServerNames().map(ns.getServer).sort((a, b) =>
    //         a.maxRam - b.maxRam
    //     )[0];

    //     if (!ns.cloud.upgradeServer(upgrade.hostname, upgrade.maxRam * 2)) {
    //         return;
    //     }
    // }
}
