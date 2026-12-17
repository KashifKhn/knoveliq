function isHomeHttpHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return host === 'localhost'
    || host === '127.0.0.1'
    || host === '::1'
    || host === '10.0.2.2'
    || host.endsWith('.local');
}

export type RemoteMode = 'sealed' | 'cloud' | 'home';

export function isAllowedEndpoint(value: string, mode: RemoteMode = 'cloud'): boolean {
  if (mode === 'sealed') return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!url.hostname || url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  return mode === 'home' && url.protocol === 'http:' && isHomeHttpHost(url.hostname);
}
