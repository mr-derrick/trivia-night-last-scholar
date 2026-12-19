const RELAY_STORAGE_KEY = 'tmp_relay_url';

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isIosNative(): boolean {
  try {
    const cap = (window as any).Capacitor;
    if (cap?.getPlatform?.() === 'ios') return true;
    return window.location.protocol === 'capacitor:';
  } catch {
    return false;
  }
}

export function getRelayBaseUrl(): string {
  try {
    const stored = window.localStorage.getItem(RELAY_STORAGE_KEY);
    if (stored && stored.trim()) return normalizeBaseUrl(stored);
  } catch {
    // ignore storage errors
  }
  const envUrl = (import.meta as any).env?.VITE_SERVER_URL;
  return typeof envUrl === 'string' && envUrl.trim() ? normalizeBaseUrl(envUrl) : '';
}

export function setRelayBaseUrl(raw: string): string {
  const normalized = normalizeBaseUrl(raw);
  try {
    if (normalized) {
      window.localStorage.setItem(RELAY_STORAGE_KEY, normalized);
    } else {
      window.localStorage.removeItem(RELAY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function getApiBaseUrl(): string {
  const relay = getRelayBaseUrl();
  if (relay) return relay;
  return isIosNative() ? 'http://127.0.0.1:3000' : '';
}

export function buildWsUrl(role: 'host' | 'player', roomCode: string): string {
  const cleanRoom = encodeURIComponent(roomCode.trim().toUpperCase());
  const relay = getRelayBaseUrl();
  if (relay) {
    const wsBase = relay.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}/ws?role=${role}&room=${cleanRoom}`;
  }
  if (isIosNative()) {
    return `ws://127.0.0.1:3000/ws?role=${role}&room=${cleanRoom}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?role=${role}&room=${cleanRoom}`;
}
