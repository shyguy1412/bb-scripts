/// This is its own file to make sure it can be inserted at the very top of the bundle

//I am not counting this as global state because ideally reserving ports would be a compile time operation
//JS simply lacks a compile time. I might remove this in the future with a preprocessing step
//The reservation lock enforces that reservePort can only be called at module initialisation and not at runtime
export let reservedPorts = 0;
let reservationLock = false;
export function reservePort() {
    if (reservationLock) {
        throw new Error('Can not reserve ports after runtime was initialised');
    }
    return ++reservedPorts;
}
queueMicrotask(() => reservationLock = false);
