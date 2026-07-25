import { createDynamicContext } from '@/std/core/dynamic';
import { consumePort } from '@/std/net';

export async function main(_ns: NS) {
    const ns = createDynamicContext(_ns);
    for (let i = 1; i <= _ns.pid; i++) {
        for (const msg of consumePort(ns, i)) {
            console.log(i, { msg });
        }
    }
}
