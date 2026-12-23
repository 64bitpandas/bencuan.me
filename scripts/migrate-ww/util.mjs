/** fetch() with a timeout and a few retries. Throws if the request never succeeds. */
export async function request(url, { tries = 4, timeout = 30000, headers } = {}) {
  let lastError;
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise(r => setTimeout(r, 500 * 2 ** i));
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
      if (res.ok) return res;
      lastError = new Error(`${res.status} for ${url}`);
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      lastError = new Error(`${e.message} for ${url}`);
    }
  }
  throw lastError;
}

/** Runs fn over items, a limited number at a time. */
export async function pool(items, limit, fn) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift());
    }),
  );
}
