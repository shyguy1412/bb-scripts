import style from './Dashboard.module.css';
import React, { useEffect, useMemo, useState } from 'react';
import { NetscriptPort } from 'NetscriptDefinitions';
// import { useDashboardStore } from '@/apps/Dashboard/DashboardStore';
import { DynamicNS } from '@/std/core/dynamic';
import { KernelRuntime } from '@/scripts/kernel/runtime';
import { create_service_interface, Request } from '@/scripts/kernel/bus';
import { reservePort } from '@/scripts/kernel/port';

const [_connectToDashboard, createRequestChannel, createResponseChannel] = create_service_interface<Request<string, unknown>>(reservePort());
export const connectToDashboard = _connectToDashboard;

export function process(runtime: KernelRuntime) {
    const { ns } = runtime;
    const requestChannel = createRequestChannel(ns);

    globalThis['document']
        .querySelectorAll<HTMLButtonElement>('[title="Close window"]')
        .forEach((e) => e.click());

    ns("disableLog", ["ALL"]);
    ns("ui.openTail", []);
    ns("clearLog", []);
    ns("printRaw", [<style>{ns('read', ['/kernel.css'])}</style>]);
    ns("printRaw", [<Dashboard requestChannel={requestChannel}></Dashboard>]);
}

export namespace Dashboard {
    export type Props = {
        requestChannel: ReturnType<typeof createRequestChannel>;
    };
}

export function Dashboard({ requestChannel }: Dashboard.Props) {
    // const { count, kernel } = useDashboardStore(handle);

    const [count, setCount] = useState<number>();

    useEffect(() => {
        const controller = new AbortController();

        (async () => {
            while (!controller.signal.aborted) {
                const req = await Promise.race([
                    requestChannel.next(),
                    new Promise((_, r) => controller.signal.addEventListener("abort", r)) as ReturnType<typeof requestChannel["next"]>
                ]).catch(_ => undefined);
                if (!req || req.done || req.value == undefined) break;
                switch (req.value.type) {
                    case "counter": setCount(req.value.data as number);
                }
            }
            console.warn("DASHBOARD SIGNAL ABORTED");

        })();

        return () => controller.abort();
    }, [setCount]);

    // const serviceList = useMemo(
    //     () => <ul>{Object.keys(services).map((s, i) => <li key={i}>{s}</li>)}</ul>,
    //     [services],
    // );

    return <div className={style.dashboard}>
        {'Hi :)'} {count}
        <br />
        <button
            onClick={() => {
            }}
        >
            Reset Count
        </button>
        {
            /* <pre>
            {JSON.stringify(kernel, null, 2)}
        </pre> */
        }
    </div>;
}
