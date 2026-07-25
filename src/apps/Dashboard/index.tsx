import { DynamicNS } from '@/std/core/dynamic';
import style from './Dashboard.module.css';
import React, { useEffect, useState } from 'react';
import { NetscriptPort } from 'NetscriptDefinitions';

type CountData = {
    type: 'count';
    count: number;
};

type ServiceData = {
    type: 'service';
    data: string[];
};
export type DashboardData = ServiceData | CountData;

export function loadDashboard(ns: DynamicNS, kernelPid: number): number {
    console.log({ kernelPid });

    ns('disableLog', ['ALL']);
    ns('clearLog');
    ns('ui.openTail', []);

    ns('printRaw', [
        <Dashboard
            kernel={ns('getPortHandle', [kernelPid])}
            handle={ns('getPortHandle', [ns('self').pid])}
        />,
    ]);

    console.log('opening tail ', ns('self').pid);

    return ns('self').pid;
}
namespace Dashboard {
    export type Props = { handle: NetscriptPort; kernel: NetscriptPort };
}
function Dashboard({ handle, kernel }: Dashboard.Props) {
    const [services, setServices] = useState([] as string[]);

    const consumePort = function* () {
        while (!handle.empty()) {
            yield handle.read() as DashboardData;
        }
    };

    useEffect(() => {
        for (const msg of consumePort()) {
            if (msg.type == 'count') {
                continue;
            }
            console.log({ msg });

            setServices(msg.data);
        }
        handle.nextWrite().then(() => {
            for (const msg of consumePort()) {
                if (msg.type == 'count') {
                    continue;
                }
                console.log({ msg });

                setServices(msg.data);
            }
        });
    }, [services]);

    return <div className={style.dashboard}>
        Hi :)
        <button
            onClick={() => handle.write('reboot')}
        >
            reboot
        </button>
        <ul>
            {services.map((s) =>
                <li>
                    <button
                        onClick={() => {
                            kernel.write({
                                type: 'task',
                                task: { due: 0, service: 'count' },
                            });
                        }}
                    >
                        {s}
                    </button>
                </li>
            )}
        </ul>
    </div>;
}
