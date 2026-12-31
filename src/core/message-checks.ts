// Checks of data that came from another machine, so nothing says yet what it
// is. A check is made of smaller ones, and TypeScript makes sure that it has
// every field of the type it checks. Fields that no check knows are ignored.

export type FormCheck<Checked> = (value: unknown) => value is Checked;

/**
 * @example
 * isNumber(7); // true
 */
export function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * @example
 * isText("7"); // true
 */
export function isText(value: unknown): value is string {
  return typeof value === "string";
}

/**
 * @example
 * isFlag(false); // true
 */
export function isFlag(value: unknown): value is boolean {
  return typeof value === "boolean";
}

/**
 * For a value that somebody else checks later.
 *
 * @example
 * isAnything(null); // true
 */
export function isAnything(value: unknown): value is unknown {
  return value !== undefined;
}

/**
 * @example
 * oneOf(["Won", "Lost"])("Won"); // true
 */
export function oneOf<Name extends string>(
  names: readonly Name[],
): FormCheck<Name> {
  return (value): value is Name => names.some((name) => name === value);
}

/**
 * @example
 * orNull(isNumber)(null); // true
 */
export function orNull<Checked>(
  check: FormCheck<Checked>,
): FormCheck<Checked | null> {
  return (value): value is Checked | null => value === null || check(value);
}

/**
 * @example
 * listOf(isNumber)([1, 2]); // true
 */
export function listOf<Checked>(
  check: FormCheck<Checked>,
): FormCheck<readonly Checked[]> {
  return (value): value is readonly Checked[] =>
    Array.isArray(value) && value.every((each) => check(each));
}

/**
 * @example
 * anyOf<number | string>(isNumber, isText)("a"); // true
 */
export function anyOf<Checked>(
  ...checks: readonly FormCheck<Checked>[]
): FormCheck<Checked> {
  return (value): value is Checked => checks.some((check) => check(value));
}

/**
 * An object with at least these fields.
 *
 * @example
 * shape<{ item: number }>({ item: isNumber })({ item: 7 }); // true
 */
export function shape<Checked extends object>(checks: {
  readonly [Field in keyof Checked]-?: FormCheck<Checked[Field]>;
}): FormCheck<Checked> {
  const fields = Object.entries<FormCheck<unknown>>(checks);
  return (value): value is Checked => {
    if (typeof value !== "object" || value === null) {
      return false;
    }
    const given = new Map<string, unknown>(Object.entries(value));
    return fields.every(([name, check]) => check(given.get(name)));
  };
}
