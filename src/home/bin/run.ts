import { connect_to_nukeall } from '@/home/bin/nukeall';
import { createDynamicContext, DynamicArguments, DynamicNS, Path } from '@/lib/dynamic';
import { RunOptions } from 'NetscriptDefinitions';

export async function main(ns: NS) {
    // console.log('worker launched at ' + performance.now());
    const result = await createDynamicContext(ns)(
        ns.args[0] as any,
        ns.args.slice(1).map((v) => JSON.parse(v as string)),
    );

    //TODO: mem leak
    ns.atExit(() => {
        // console.log('worker ' + ns.pid + ' exit at ' + performance.now());
        ns.writePort(ns.pid, result);
    });
}

export function worker<F extends Path<NS>>(
    ns: DynamicNS,
    host: string,
    opts: number | (RunOptions),
    ...[name, args]: DynamicArguments<F>
) {
    const port = ns('exec', [
        '/bin/run.js',
        host,
        opts,
        name,
        ...(args ?? []).map((v) => JSON.stringify(v)),
    ]);

    if (!port) {
        console.log('failed to run', { host, opts, name, args });
        return 0;
    }

    //prevent mem leak if reponse isnt used by caller
    const portHandle = ns('getPortHandle', [port]);
    portHandle.nextWrite().then(() => new Promise((r) => setTimeout(r))).then(() =>
        portHandle.read()
    );

    return port;
}
