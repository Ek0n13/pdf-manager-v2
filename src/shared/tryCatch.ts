type Result<T, E = unknown> = readonly [data: T, error: null] | readonly [data: null, error: E]

export async function tryCatch<T, E = unknown>(fn: () => T | Promise<T>): Promise<Result<T, E>> {
  try {
    const data = await fn()
    return [data, null] as const
  } catch (error) {
    return [null, error as E] as const
  }
}
