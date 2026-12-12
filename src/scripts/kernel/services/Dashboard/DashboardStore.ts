import { DashboardData } from '@/apps/Dashboard';
import { NetscriptPort } from 'NetscriptDefinitions';
import { useEffect, useMemo, useReducer, useState } from 'react';

export const useDashboardStore = (handle: NetscriptPort) => {
    const [store, setData] = useReducer(
        (state: Record<string, unknown>, action: DashboardData) => ({
            ...state,
            [action.type]: action.data,
        }),
        {},
    );

    useEffect(() => {
        const controller = new AbortController();

        setTimeout(async () => {
            while (!controller.signal.aborted) {
                while (!handle.empty()) {
                    setData(handle.read());
                }

                await Promise.race([
                    handle.nextWrite(),
                    new Promise((_, r) => controller.signal.addEventListener('abort', r)),
                ]).catch((_) => {});
            }
        });

        return () => controller.abort();
    }, []);

    return store;
};
