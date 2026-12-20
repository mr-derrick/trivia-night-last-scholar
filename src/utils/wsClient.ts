export function buildWsUrl(role: 'host' | 'player', roomCode: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const cleanRoom = encodeURIComponent(roomCode.trim().toUpperCase());
  return `${protocol}//${window.location.host}/ws?role=${role}&room=${cleanRoom}`;
}
