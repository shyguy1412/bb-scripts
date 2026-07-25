// import { Hooks, useReactBurner } from '@/std/react-burner';

// import { worker } from '@/home/bin/run';
// import { Server } from 'NetscriptDefinitions';
// import { getAllServers } from '@/std/net';
// import { State } from '@/std/react-burner/hooks';

// export async function main(ns: NS) {
//     const hooks = useReactBurner(ns);
//     const {
//         dynamic,
//         useState,
//         useComputed,
//         useEffect,
//         spawnSleep,
//     } = hooks;

//     useEffect(() => {
//         console.clear();
//         console.log('Init');
//     }, []);

//     const hosts = useState(() => getAllServers(dynamic));

//     const nukedServers = useComputed(
//         () =>
//             hosts.get().map((s) => dynamic('getServer', [s])).filter((s) =>
//                 s.hasAdminRights
//             ),
//         [hosts],
//     );

//     const target = useComputed(
//         () =>
//             nukedServers.get().sort((a, b) =>
//                 (b.moneyMax! / b.minDifficulty!) -
//                 (a.moneyMax! / a.minDifficulty!)
//             ).find((s) => s.requiredHackingSkill! < dynamic('getHackingLevel') * 0.25)!,
//         [nukedServers],
//     );

//     // const target = useComputed(
//     //     () => nukedServers.get().find((s) => s.hostname == 'n00dles')!,
//     //     [nukedServers],
//     //     true,
//     // );

//     if (!target.get()) {
//         throw Error('no suitable target');
//     }

//     (['weaken', 'grow', 'hack'] as const).map((hgw) =>
//         useHgw(
//             hooks,
//             hgw,
//             target,
//             nukedServers,
//         )
//     );
// }

// function useHgw(
//     hooks: Hooks,
//     hgw: 'hack' | 'weaken' | 'grow',
//     target: State<Server>,
//     servers: State<Server[]>,
// ) {
//     const {
//         dynamic,
//         useComputed,
//         spawnSleep,
//         useEffect,
//     } = hooks;

//     const hosts = servers.get().filter((s) => s.maxRam);

//     const time = useComputed(
//         () => {
//             const getTime = ({
//                 hack: 'getHackTime',
//                 weaken: 'getWeakenTime',
//                 grow: 'getGrowTime',
//             } as const)[hgw];
//             return dynamic(getTime, [target.get().hostname]);
//         },
//         [target],
//     );

//     const shouldDo = useComputed(
//         () =>
//             ({
//                 hack: target.get().moneyMax == target.get().moneyAvailable,
//                 weaken: target.get().minDifficulty != target.get().hackDifficulty,
//                 grow: target.get().moneyMax != target.get().moneyAvailable,
//             })[hgw],
//         [target],
//     );

//     const launchWorker = (s: Server) => {
//         const threads = Math.floor(s.maxRam / 1.75);

//         const port = worker(
//             dynamic,
//             s.hostname,
//             { threads, temporary: true },
//             hgw,
//             [target.get().hostname],
//         );
//         return port;
//     };

//     useEffect(() => {
//         if (!shouldDo.get()) {
//             return;
//         }
//         console.log('launching ' + hgw);

//         hosts.map(launchWorker);
//         spawnSleep(1);
//     }, [shouldDo]);

//     useEffect(() => {
//         if (!shouldDo.get()) {
//             return;
//         }
//         spawnSleep(time.get());
//     }, [shouldDo]);

//     useEffect(() => {
//         if (shouldDo.get()) {
//             servers.refresh();
//         }
//     }, [shouldDo]);
// }
