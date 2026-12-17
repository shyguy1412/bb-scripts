type NamespaceOf<T> = Omit<
    T,
    {
        [K in keyof T]: T[K] extends Function | number | any[] ? K : never;
    }[keyof T]
>;

type StringKeys<T> = {
    [K in keyof T]: K extends string ? K : never;
}[keyof T];

export type Path<T> = {
    [K in StringKeys<T>]: K extends keyof NamespaceOf<T> ? `${K}.${Path<T[K]>}` :
        K;
}[StringKeys<T>];

type GetByPath<T, P extends Path<T>> = P extends keyof T ? T[P] :
    P extends `${infer Key}.${infer Rest}` ?
        Key extends keyof T ?
            Rest extends Path<T[Key]> ? GetByPath<T[Key], Rest> : never :
        never :
    never;

type AsFunction<T> = T extends (...args: any) => any ? T : never;

export type DynamicArguments<F extends Path<NS>> =
    Parameters<AsFunction<GetByPath<NS, F>>> extends undefined[] ? [
            name: F,
            args?: Parameters<AsFunction<GetByPath<NS, F>>>,
        ] :
        [
            name: F,
            args: Parameters<AsFunction<GetByPath<NS, F>>>,
        ];

export type DynamicNS = <F extends Path<NS>>(
    ...args: DynamicArguments<F>
) => AsFunction<GetByPath<NS, F>> extends never ? //
    GetByPath<NS, F> :
    ReturnType<AsFunction<GetByPath<NS, F>>>;

export function createDynamicContext(ns: NS, overflowHandler?: () => void): DynamicNS {
    const functionMap: Set<Path<NS>> = new Set();

    return (...[name, args]) => {
        //@ts-ignore hack to get to the function map for metric stuffs
        if (name == 'dynamic.getRamUsage') { return functionMap; }

        let prop = ns as any;
        for (const segment of name.split('.')) {
            prop = prop[segment];
        }
        if (typeof prop != 'function') { return prop; }

        increaseDynamicRam: if (!functionMap.has(name)) {
            functionMap.add(name);

            const cost = ns.getFunctionRamCost(name);
            if (!cost) { break increaseDynamicRam; }

            const initialRam = ns.ramOverride();
            const newRam = ns.ramOverride(initialRam + cost);
            (initialRam == newRam) && overflowHandler?.();
        }

        return prop(...(args ?? []));
    };
}
