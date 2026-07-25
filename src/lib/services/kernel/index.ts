import { DynamicNS } from '@/std/os/dynamic';
import { Request } from '@/lib/service';
import { respawn } from '@/std/react-burner';

type SleepRequest = Request<'sleep', number>;
type FooRequest = Request<'foo', number>;

export type KernelRequest = SleepRequest | FooRequest;

export function sleep(ns: DynamicNS, req: SleepRequest): never {
    respawn(ns, req.data);
}
