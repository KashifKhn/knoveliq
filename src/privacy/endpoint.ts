function isPrivateHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host === '::1' || host.endsWith('.local')) return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  return false;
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
  return mode === 'home' && url.protocol === 'http:' && isPrivateHost(url.hostname);
}
