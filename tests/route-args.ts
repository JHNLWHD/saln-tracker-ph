/** Supply the URL and matched pattern required by server route arguments. */
export function routeArgs<T extends { request: Request }>(args: T, pattern: string) {
  return { ...args, url: new URL(args.request.url), pattern };
}

/** The records of a loader that may stream them, as the page shows them once they arrive. */
export async function settled<T>(data: T): Promise<T extends { pending: Promise<infer Records> } ? Records : T> {
  const pending = (data as { pending?: unknown }).pending;
  return (pending ? await pending : data) as never;
}
