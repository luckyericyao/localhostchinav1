const transientTransportCodes = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET"
]);

export async function requestSmokeResource(url, options = {}, request = fetch) {
  const method = (options.method ?? "GET").toUpperCase();
  const attempt = () => request(url, {
    ...options,
    redirect: "manual",
    signal: AbortSignal.timeout(15000)
  });

  try {
    return await attempt();
  } catch (error) {
    const readOnly = method === "GET" || method === "HEAD";
    const transient = error?.name === "TimeoutError" || transientTransportCodes.has(error?.cause?.code);
    if (!readOnly || !transient) throw error;
    console.warn(`Retrying ${method} ${new URL(url).pathname} after a temporary connection error.`);
    return attempt();
  }
}
