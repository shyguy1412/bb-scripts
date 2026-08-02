import { DynamicNS } from '@/std/core/dynamic';
import style from './Dashboard.module.css';
import React, { useEffect, useState } from 'react';
import { createStore, useStore } from '@xstate/store-react';
import { NetscriptPort } from 'NetscriptDefinitions';

type CountData = {
    type: 'count';
    count: number;
};

type ServiceData = {
    type: 'services';
    data: string[];
};
export type DashboardData = ServiceData | CountData;

export namespace Dashboard {
    export type Props = {
        handle: NetscriptPort;
    };
}

const receive = async (
    handle: NetscriptPort,
    controller: AbortController,
    cb: (d: DashboardData) => void,
) => {
    while (!controller.signal.aborted) {
        console.log('RECEIVE');

        while (!handle.empty()) {
            cb(handle.read());
        }
        await Promise.race([
            handle.nextWrite(),
            new Promise((_, r) => controller.signal.addEventListener('abort', r)),
        ]).catch((_) => {
            console.log('DASHBOARD ABORTED');
        });
    }
};

export function Dashboard({ handle }: Dashboard.Props) {
    const store = useStore({
        context: {},
        on: {
            services: (snapshot, event: ServiceData) => {
                console.log({ snapshot, event });
            },
            count: (snapshot, event) => {
                console.log({ snapshot, event });
            },
        },
    });

    useEffect(() => {
        const controller = new AbortController();

        receive(handle, controller, (data) => store.send(data));

        return () => controller.abort();
    }, []);

    return <div className={style.dashboard}>
        Hi :)
        {
            /* <button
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
        <div
            style={{
                display: 'flex',
                flexDirection: 'row',
            }}
        >
            {Object.values(otherData).map((d) =>
                <pre
                    style={{
                        border: '1px solid var(--bb-theme-primary)',
                    }}
                >{JSON.stringify(d, null, 2)}</pre>
            )}
        </div> */
        }

        <div className='interest-grid'>
            <span>Batman</span>
            <span>Teen Titans</span>
            <span>John Constantine</span>
            <span>Spiderman</span>
            <span data-linebreak></span>
            <span>Furry Fandom</span>
            <span data-linebreak></span>
            <span>M*A*S*H</span>
            <span>Warehouse 13</span>
            <span>The amazing digital circus</span>
        </div>
    </div>;
}
