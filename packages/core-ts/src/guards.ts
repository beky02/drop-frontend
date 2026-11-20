// Input guards. Every amount is integer santim and every time integer ms (CLAUDE.md rule 3): anything else is a
// caller's bug, and showing a wrong amount or second is worse than an error.

export function assertSafeInteger(name: string, value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer, got ${String(value)}`);
  }
}

export function assertNonNegativeInteger(name: string, value: number): void {
  assertSafeInteger(name, value);
  if (value < 0) throw new RangeError(`${name} must be ≥ 0, got ${value}`);
}

export function assertIntegers(name: string, values: readonly number[]): void {
  values.forEach((value, index) => assertSafeInteger(`${name}[${index}]`, value));
}
