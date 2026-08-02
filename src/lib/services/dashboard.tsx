import { Dashboard, DashboardData } from '@/apps/Dashboard';
import { Calls } from '@/lib/kernel';
import { DynamicNS } from '@/std/core/dynamic';
import { useReactBurner } from '@/std/react-burner';
import React, { useEffect } from 'react';

export function service(ns: DynamicNS, kernel: Calls) {
    const { useMemo } = useReactBurner(ns);

    useMemo(() => {
        ns('disableLog', ['ALL']);
        ns('clearLog');
        ns('ui.openTail', []);

        const handle = ns('getPortHandle', [kernel.pid]);

        ns('printRaw', [
            <>
                <style>{ns('read', ['/bin/kernel.css'])}</style>
                <Dashboard handle={handle} />
            </>,
        ]);
    }, {});
}
