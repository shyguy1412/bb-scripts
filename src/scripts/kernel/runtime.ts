import { createDynamicContext, DynamicNS } from '@/std/core/dynamic';
import { NS } from 'NetscriptDefinitions';
import * as services from './services/enabled';
import { reservedPorts, reservePort } from '@/scripts/kernel/port';

//This can not call reservePort as that would create a cyclical dependency
const RUNTIME_PORT = reservePort();
const STATE_SYMBOL = Symbol();
const TASK_SYMBOL = Symbol();
const HOOK_SYMBOL = Symbol();
// const MODULE_SYMBOL = Symbol();

export type KernelRuntime = {
    ns: DynamicNS;
    [TASK_SYMBOL]?: Task;
    [STATE_SYMBOL]: any[];
    [HOOK_SYMBOL]: number;
    // [MODULE_SYMBOL]: string;
};

export type Task = {
    due: number;
    service: keyof typeof services;
    id: string;
    state: any[];
};

const moduleDiscriminator = crypto.randomUUID();

export function createKernelRuntime(_ns: NS): KernelRuntime {
    const ns = createDynamicContext(_ns, () => {
        throw new Error('Dynamic Ram Overflow in Kernel');
    });

    if (ns('pid') <= reservedPorts) {
        respawn(ns);
    }

    const portData = ns('port.read', [RUNTIME_PORT]);
    const [module, state]: [string, any[]] = portData != 'NULL PORT DATA' ?
        portData :
        [moduleDiscriminator, []];

    if (module != moduleDiscriminator) {
        // This is a great place to maybe to real HMR with state preservation?
        console.warn('Module Recompilation, resetting states');
        state.length = 0;
    }

    if (!ns('self').parent) {
        console.warn('New instance, resetting state');
        state.length = 0;
    }

    ns('atExit', [
        () => ns('port.write', [RUNTIME_PORT, [moduleDiscriminator, state]]),
        '__store_kernel_state',
    ]);

    return {
        ns,
        [STATE_SYMBOL]: state,
        [HOOK_SYMBOL]: 0,
    };
}

/** execute a task */
export function execute(runtime: KernelRuntime, task: Task) {
    const processRuntime: KernelRuntime = {
        ns: runtime.ns,
        [TASK_SYMBOL]: task,
        [STATE_SYMBOL]: task.state,
        [HOOK_SYMBOL]: 0,
    };

    services[task.service].process(processRuntime);
}

export function suspend(runtime: KernelRuntime, duration = 0) {
    const task = runtime[TASK_SYMBOL];
    if (!task) { respawn(runtime.ns, duration); }
    task.due = performance.now() + duration;
    respawn(runtime.ns);
}

/**
 * This is a very low level hook that returns some that is cached between respawns and its ID
 * @param runtime
 * @returns
 */
export function useKernelState<T = any>(
    runtime: KernelRuntime,
    init?: T | (() => T),
): [T, number] {
    const state = runtime[STATE_SYMBOL];
    const id = runtime[HOOK_SYMBOL]++;
    if (id == state.length) {
        // @ts-ignore TS things T may not be callable for some reason
        let value = typeof init == 'function' ? init() : init;
        state.push(value);
    }
    return [state[id] as T, id];
}

export function respawn(ns: DynamicNS, spawnDelay = 1): never {
    ns('spawn', [ns('self').filename, { spawnDelay, temporary: true }]);
    ns('exit');
    throw new Error('unreachable');
}
