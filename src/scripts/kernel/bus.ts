// type Service = {
//     port: number;
//     name: string;
// };

import { KernelRuntime, respawn, suspend } from "@/scripts/kernel/runtime";
import { DynamicNS } from "@/std/core/dynamic";
import { NetscriptPort } from "NetscriptDefinitions";

export type ResponseChannel<T> = (response: T) => void;

export type Response<T = any> = {
    uuid: string;
    // service: string;
    data: T;
};

export type Request<T = string, D = any> = {
    uuid: string;
    // service: string;
    type: T;
    sender: number;
    data: D;
};

export type RequestHandler<T> = (request: T) => void;

export function create_service_interface<S extends Request, R = never>(service_port: number) {
    const connect_to_typed_service = (runtime: KernelRuntime, response_port: number) =>
        connect_to_service<S, Response<R>>(runtime, service_port, response_port);

    const create_typed_request_channel = (ns: DynamicNS) =>
        create_request_channel<S>(ns("port.getHandle", [service_port]));

    const create_typed_response_channel = (ns: DynamicNS) =>
        create_response_channel<S, R>(ns);

    return [
        connect_to_typed_service,
        create_typed_request_channel,
        create_typed_response_channel,
    ] as const;
}

function connect_to_service<S extends Request, R extends Response>(
    runtime: KernelRuntime,
    service_port: number,
    response_port: number
) {
    /**
     * 
     * @param type 
     * @param data 
     * @returns uuid to track the response
     */
    const typed_write_to_service = (type: S['type'], data: S['data']) =>
        write_to_service(runtime, service_port, response_port, type, data);
    /**
     * This will block until a response for a given UUID is received.
     * This will remove and ignore all messages in the port queue that are received before the response
     * @param uuid
     * @returns response
     */
    const typed_read_from_service = (uuid: string) => read_from_service<R>(runtime, uuid);

    return [
        typed_write_to_service,
        typed_read_from_service,
    ] as const;
}


function write_to_service<T extends string, D>(
    runtime: KernelRuntime,
    service_port: number,
    sender: number,
    type: T,
    arg: D,
) {
    const message: Request<T, D> = {
        uuid: crypto.randomUUID(),
        type,
        sender,
        data: arg,
    };
    runtime.ns("port.write", [service_port, message]);
    return message.uuid;
}

function read_from_service<R extends Response>(runtime: KernelRuntime, uuid: string) {
    const { ns } = runtime;
    const port = ns("port.getHandle", [ns("pid")]);

    if (port.isEmpty()) {
        suspend(runtime);
    }

    const response = port.read() as R;

    if (response.uuid != uuid) respawn(runtime.ns);

    return response;
}


/**
 * Channel for incoming requests
 * @param ns 
 * @param service_name 
 * @returns 
 */
export async function* create_request_channel<S extends Request>(
    port: NetscriptPort
): AsyncGenerator<S, void, undefined> {

    while (true) {
        while (!port.isEmpty()) {
            yield port.read();
        };
        await port.nextWrite();
    }
}

/**
 * Channel to respond to incoming requests
 * @param ns 
 * @param port 
 * @returns 
 */
function create_response_channel<S extends Request, R>(ns: DynamicNS) {
    return (request: S, data: R) => {
        const response: Response<R> = {
            uuid: request.uuid,
            data,
        };

        return ns("port.write", [request.sender, response]);
    };
}
