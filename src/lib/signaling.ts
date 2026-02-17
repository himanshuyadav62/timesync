// Simple localStorage-based signaling for same-browser testing
// In production, you'd use a proper signaling server

const STORAGE_KEY_PREFIX = 'peerjs-room-';

export function registerPeer(roomId: string, peerId: string) {
  const key = `${STORAGE_KEY_PREFIX}${roomId}`;
  const peers = getPeersInRoom(roomId);
  
  if (!peers.includes(peerId)) {
    peers.push(peerId);
    localStorage.setItem(key, JSON.stringify(peers));
  }
  
  // Trigger storage event for other tabs
  window.dispatchEvent(new StorageEvent('storage', {
    key,
    newValue: JSON.stringify(peers),
  }));
}

export function unregisterPeer(roomId: string, peerId: string) {
  const key = `${STORAGE_KEY_PREFIX}${roomId}`;
  const peers = getPeersInRoom(roomId).filter(id => id !== peerId);
  
  if (peers.length > 0) {
    localStorage.setItem(key, JSON.stringify(peers));
  } else {
    localStorage.removeItem(key);
  }
}

export function getPeersInRoom(roomId: string): string[] {
  const key = `${STORAGE_KEY_PREFIX}${roomId}`;
  const data = localStorage.getItem(key);
  
  if (!data) return [];
  
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function onPeersChanged(roomId: string, callback: (peers: string[]) => void) {
  const key = `${STORAGE_KEY_PREFIX}${roomId}`;
  
  const handler = (e: StorageEvent) => {
    if (e.key === key) {
      callback(getPeersInRoom(roomId));
    }
  };
  
  window.addEventListener('storage', handler);
  
  return () => {
    window.removeEventListener('storage', handler);
  };
}
