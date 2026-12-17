/**
 * Creates a generator starting at 0
 * @param to exclusive end of the range
 */
export function range(to: number): Generator<number, void, never>;
/**
 * Creates a generator
 * @param from inclusive start of the range
 * @param to exclusive end of the range
 */
export function range(from: number, to: number): Generator<number, void, never>;
export function* range(fromOrTo: number, to?: number): Generator<number, void, never> {
    let [start, end] = to == undefined ? [0, fromOrTo] : [fromOrTo, to];
    for (let i = start; i < end; i++) { yield i; }
}
