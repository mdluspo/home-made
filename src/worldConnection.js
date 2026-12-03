const configuredServer = import.meta.env?.VITE_WORLD_URL || '';

export function worldURL(path, base = configuredServer, origin = globalThis.location?.origin) {
  const url = new URL(path, base || origin);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid neighborhood server address.');
  return url;
}

export function liveURL(token, base = configuredServer, origin = globalThis.location?.origin) {
  const url = worldURL('/live', base, origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('token', token);
  return url.href;
}

export async function requestJSON(url, {timeout = 15000, ...options} = {}, fetcher = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
  try {
    const response = await fetcher(url, {...options, signal});
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('The neighborhood server is unavailable. Please try again shortly.');
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The neighborhood is unavailable. Please try again shortly.');
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('The neighborhood took too long to respond. Please try joining again.');
    if (error instanceof TypeError) throw new Error('Could not reach the neighborhood. Check your connection and try again.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
