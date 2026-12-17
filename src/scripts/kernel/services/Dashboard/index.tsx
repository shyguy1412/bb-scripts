import style from './Dashboard.module.css';
import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { DynamicNS } from '@/std/core/dynamic';
import { KernelRuntime } from '@/scripts/kernel/runtime';
import { create_service_interface, Request } from '@/scripts/kernel/bus';
import { reservePort } from '@/scripts/kernel/port';
import * as services from '@/scripts/kernel/services/enabled';

const [_connectToDashboard, createRequestChannel, createResponseChannel] =
    create_service_interface<Request<string, any>>(reservePort());
export const connectToDashboard = _connectToDashboard;

export function process(runtime: KernelRuntime) {
    const { ns } = runtime;
    const requestChannel = createRequestChannel(ns);

    globalThis['document']
        .querySelectorAll<HTMLButtonElement>('[title="Close window"]')
        .forEach((e) => e.click());

    ns('disableLog', ['ALL']);
    ns('ui.openTail', []);
    ns('clearLog', []);
    ns('printRaw', [<style>{ns('read', ['/kernel.css'])}</style>]);
    ns('printRaw', [<Dashboard requestChannel={requestChannel}></Dashboard>]);
}

export namespace Dashboard {
    export type Props = {
        requestChannel: ReturnType<typeof createRequestChannel>;
    };
}

//@ts-ignore
const ChannelContext = createContext<EventTarget>();

export function useChannel<T = any>(channel: string, cb: (msg: T) => void) {
    const requestChannel = useContext(ChannelContext);

    useEffect(() => {
        const controller = new AbortController();

        requestChannel.addEventListener(
            channel,
            ((ev: CustomEvent) => cb(ev.detail)) as EventListener,
            { signal: controller.signal },
        );

        return () => controller.abort();
    }, [cb]);
}

export function Dashboard({ requestChannel }: Dashboard.Props) {
    const messageEvents = useMemo(() => new EventTarget(), []);

    const bind = useCallback(async (signal: AbortSignal) => {
        while (!signal.aborted) {
            const abortPromise = new Promise(
                (_, r) => signal.addEventListener('abort', r),
            ) as ReturnType<typeof requestChannel['next']>;

            const req = await Promise
                .race([requestChannel.next(), abortPromise])
                .catch((_) => undefined);

            if (!req || req.done || req.value == undefined) { break; }

            const event = new CustomEvent(req.value.type, { detail: req.value.data });
            messageEvents.dispatchEvent(event);
        }
        console.warn('DASHBOARD SIGNAL ABORTED');
    }, [messageEvents]);

    useEffect(() => {
        const controller = new AbortController();
        bind(controller.signal);
        return () => controller.abort();
    });

    const modules = useMemo(() => {
        type DashboardModule<T> = Omit<
            T,
            {
                [K in keyof T]: T[K] extends { App: Function } ? never : K;
            }[keyof T]
        >;
        return Object.entries(services)
            .filter(([k, v]) => 'App' in v)
            .map(([k, v]) => [k, (v as any).App]) as any as [
                string,
                DashboardModule<
                    typeof services
                >[keyof DashboardModule<typeof services>]['App'],
            ][];
    }, [services]);

    return <ChannelContext.Provider value={messageEvents}>
        <div className={style.dashboard}>
            {
                modules.map(([name, App]) =>
                    <div>
                        {name}: <App></App>
                    </div>
                )
                //     {'Hi :)'} {count}
                //     <br />
                //     <button
                //         onClick={() => {
                //         }}
                //     >
                //         Reset Count
                //     </button>
                //     {
                //         /* <pre>
                //     {JSON.stringify(kernel, null, 2)}
                // </pre> */
                //     }
            }
        </div>
    </ChannelContext.Provider>;
}
