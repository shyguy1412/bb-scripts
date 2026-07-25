import { useReactBurner } from '@/lib/react-burner';

export async function main(ns: NS) {
    for (let i = ns.cloud.getServerNames().length; i < ns.cloud.getServerLimit(); i++) {
        ns.cloud.purchaseServer('pserv', 2);
    }

    while (true) {
        const upgrade = ns.cloud.getServerNames().map(ns.getServer).sort((a, b) =>
            a.maxRam - b.maxRam
        )[0];

        if (!ns.cloud.upgradeServer(upgrade.hostname, upgrade.maxRam * 2)) {
            return;
        }
    }
}
