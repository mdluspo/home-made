export function allowedOrigin(origin, host, configured = process.env.ALLOWED_ORIGINS || '') {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) return false;
    return parsed.host === host || configured.split(',').some(value => value.trim() === origin);
  } catch {
    return false;
  }
}
