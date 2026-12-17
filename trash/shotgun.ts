import {
    Hooks,
    Memo,
    ReactBurnerHooks,
    respawn,
    useReactBurner,
} from '@/std/react-burner';

import { Server } from 'NetscriptDefinitions';
import { createDynamicContext, DynamicNS } from '@/std/core/dynamic';
import { getAllServers } from '@/std/net';
import { worker } from '@/home/run';

export async function main(_ns: NS) {
    // if (_ns.pid > 10000) {
    //     console.log('To much recursion: ', _ns.pid);

    //     return;
    // }
    const ns = createDynamicContext(_ns);
    const hooks = useReactBurner(ns);

    const {
        useMemo,
    } = hooks;

    useMemo(console.clear, {});

    const allServers = useMemo(() => getAllServers(ns), {});

    const nukedServers = useMemo(({ servers }) =>
        servers
            .map((s) => ns('getServer', [s]))
            .filter((s) => s.hasAdminRights)
            .filter((s) => s.hostname != 'home')
            .sort((a, b) => b.maxRam - a.maxRam), { servers: allServers });

    const target = useMemo(
        ({ nukedServers }) =>
            nukedServers.sort((a, b) =>
                ((b.moneyMax! / b.minDifficulty!) *
                    ns('hackAnalyzeChance', [b.hostname])) -
                ((a.moneyMax! / a.minDifficulty!) * ns('hackAnalyzeChance', [a.hostname]))
            ).find(
                (s) => s.requiredHackingSkill! <= Math.ceil(ns('getHackingLevel') * 0.5),
            )!.hostname,
        { nukedServers },
    );
    // const target = useMemo(
    //     ({ servers }) => servers.find((s) => s.hostname == 'phantasy')!.hostname,
    //     { servers: nukedServers },
    // );

    const prepData = useMemo(({ target }) => prepWorkers(ns, target), { target });

    useWeaken(ns, hooks, target, nukedServers, prepData);

    const prep = useMemo(({ prepData }) => prepData.batch, { prepData });
    const remainder = useMemo(
        ({ prepData: { count } }) => ({ count: count }),
        { prepData },
    );

    const dispatch = useMemo(() => ({ isDispatched: false }), {});

    const launchBatch = useBatch(ns, hooks, target, nukedServers);

    useMemo(({ prep, remainder, dispatch }) => {
        console.log(remainder, prep);

        if (remainder.count == 0) {
            return;
        }

        const iter = launchBatch(prep);
        let i: IteratorResult<number, number>;
        while (remainder.count > 0 && (i = iter.next(), !i.done)) {
            console.log('dispatch batch');

            remainder.count--;
            dispatch.isDispatched = false;
        }
        if (!dispatch.isDispatched) {
            dispatch.isDispatched = true;
            console.log('dispatching batches');
            respawn(ns, 1);
        }
        console.log('prep batches dispatched, awaiting finish');
        nukedServers.invalidate();
        respawn(ns, i!.value);
    }, { prep, remainder, dispatch });

    useMemo(() => console.log('should be prepped'), { prep });

    const batch = useMemo(({ target }) => calculateBatch(ns, target), { target });

    // console.log('should be prepped', batch.useMutably((_) => _));

    useMemo(({ batch }) => console.log('batching with ', { batch }), { batch });
    const queue = useMemo(() => [] as number[], {});

    useMemo(({ batch, dispatch, queue }) => {
        const iter = launchBatch(batch);
        let i: IteratorResult<number, number>;
        while ((i = iter.next(), !i.done)) {
            dispatch.isDispatched = false;
        }
        if (!dispatch.isDispatched) {
            dispatch.isDispatched = true;
            console.log('dispatching batches');
            queue.push(performance.now());
            respawn(ns, 1);
        }
        console.log('awaiting batches');
        nukedServers.invalidate();
        const dif = performance.now() - queue.shift()!;
        respawn(ns, Math.max(0, i.value - dif));
    }, { batch, dispatch, queue });
}

function calculateBatch(ns: DynamicNS, target: string): Batch {
    let bestScore = 0;
    let bestBatch: Batch = {
        weakenThreads: 0,
        growThreads: 0,
        hackThreads: 0,
    };
    let currentThreads = 20;
    let lastThreads = 0;

    while (lastThreads != currentThreads) {
        const hackThreads = currentThreads;
        const steal = ns('hackAnalyze', [target]) * hackThreads;
        const regrow = 1 / (1 - steal);
        const growThreads = Math.ceil(ns('growthAnalyze', [target, regrow])) + 1;
        const weakenThreads = Math.ceil(
            (hackThreads * ns('hackAnalyzeSecurity', [1]) +
                growThreads * ns('growthAnalyzeSecurity', [1])) /
                ns('weakenAnalyze', [1]),
        ) + 1;

        const ram = (hackThreads * 1.7) + (growThreads + weakenThreads * 1.75);
        const score = steal / ram;
        if (score > bestScore) {
            lastThreads = currentThreads;
            bestBatch = {
                hackThreads,
                growThreads,
                weakenThreads,
            };
            bestScore = score;
            currentThreads++;
        } else {
            currentThreads--;
        }
    }

    return bestBatch;
}

function useWeaken(
    ns: DynamicNS,
    hooks: ReactBurnerHooks,
    target: Memo<string>,
    hosts: Memo<Server[]>,
    threads: Memo<{ weakenThreads: number }>,
) {
    const { useMemo } = hooks;

    const remainder = useMemo(
        ({ threads: { weakenThreads } }) => ({ threads: weakenThreads }),
        { threads },
    );

    const time = useMemo(
        ({ target }) => ns('getWeakenTime', [target]),
        { target },
    );

    useMemo(({
        remainder,
        hosts,
        time,
        target,
    }) => {
        console.log('launching weaken', remainder);

        if (remainder.threads == 0) {
            console.log('already weakend');
            return;
        }

        const s = hosts.find((h) => h.maxRam - h.ramUsed > 1.75);

        if (!s) {
            //ran out of hosts, wait for all workers to be done before restarting
            console.log('ran out of weaken hosts');
            respawn(ns, time);
        }
        const threads = Math.min(
            remainder.threads,
            Math.floor((s.maxRam - s.ramUsed) / 1.75),
        );

        const pid = worker(
            ns,
            s.hostname,
            { threads, temporary: true },
            'weaken',
            [target],
        );

        if (!pid) {
            respawn(ns);
        } else {
            console.log(
                `launched ${threads}/${remainder.threads} of weaken on ${s.hostname}`,
            );
            remainder.threads -= threads;
            s.ramUsed += threads * 1.75;
        }

        if (remainder.threads) {
            respawn(ns);
        }
    }, { remainder, target, hosts, time });

    useMemo(({ threads: { weakenThreads }, time }) => {
        if (!weakenThreads) {
            return;
        }
        hosts.invalidate();
        respawn(ns, time);
    }, { threads, time });
}

type Batch = {
    weakenThreads: number;
    growThreads: number;
    hackThreads: number;
};

type PrepData = {
    weakenThreads: number;
    batch: Batch;
    count: number;
};

function prepWorkers(ns: DynamicNS, targetHost: string): PrepData {
    console.log('calculating prep for ', targetHost);

    const target = ns('getServer', [targetHost]);
    const growFortify = ns('growthAnalyzeSecurity', [1]);
    const weakenAmount = ns('weakenAnalyze', [1]);

    const toWeaken = target.hackDifficulty! - target.minDifficulty!;
    const weakenThreads = Math.ceil(toWeaken / weakenAmount);

    const toGrow = target.moneyMax! / target.moneyAvailable!;
    const growThreads = ns('growthAnalyze', [target.hostname, toGrow]);
    //one weaken offsets 12.5 grow so its more efficient to run 2 weakens per batch
    const weakenBatchThreads = 1;
    const growThreadsPerBatch = Math.floor(
        (weakenBatchThreads * weakenAmount) / growFortify,
    );

    const batches = Math.ceil(growThreads / growThreadsPerBatch);

    return {
        weakenThreads: weakenThreads,
        batch: {
            weakenThreads: weakenBatchThreads,
            growThreads: 2,
            hackThreads: 0,
        },
        count: batches,
    };
}

function getHost(
    ram: number,
    hosts: Memo<Server[]>,
): Server | undefined {
    const h = hosts.use((h) => h.find((h) => h.maxRam - h.ramUsed >= ram));
    if (h) {
        h.ramUsed += ram;
    }
    return h;
}

function useBatch(
    ns: DynamicNS,
    hooks: ReactBurnerHooks,
    target: Memo<string>,
    hosts: Memo<Server[]>,
) {
    const { useMemo } = hooks;

    const {
        weakenTime,
        growTime,
        hackTime,
    } = useMemo(({ target }) => ({
        weakenTime: ns('getWeakenTime', [target]),
        growTime: ns('getGrowTime', [target]),
        hackTime: ns('getHackTime', [target]),
    }), { target }).useMutably((_) => _);

    const targetUnwrapped = target.useMutably((_) => _);

    return function* (batch: Batch) {
        const start = performance.now();
        while (true) {
            if (performance.now() - start > 1000) {
                return weakenTime;
            }
            const h = getHost(batch.hackThreads * 1.7, hosts);
            const g = getHost(batch.growThreads * 1.75, hosts);
            const w = getHost(batch.weakenThreads * 1.75, hosts);

            if (!h || !g || !w) {
                console.log({ h, g, w });

                return weakenTime;
            }

            //optional hack worker
            batch.hackThreads && worker(
                ns,
                h.hostname,
                { threads: batch.hackThreads, temporary: true },
                'hack',
                [targetUnwrapped, { additionalMsec: weakenTime - hackTime }],
            );
            worker(
                ns,
                g.hostname,
                { threads: batch.growThreads, temporary: true },
                'grow',
                [targetUnwrapped, { additionalMsec: weakenTime - growTime }],
            );
            worker(
                ns,
                w.hostname,
                { threads: batch.weakenThreads, temporary: true },
                'weaken',
                [targetUnwrapped],
            );
            yield weakenTime;
        }
    };
}
