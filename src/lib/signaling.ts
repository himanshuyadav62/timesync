// Simple localStorage-based signaling for same-browser testing
// In production, you'd use a proper signaling server

const STORAGE_KEY_PREFIX = 'peerjs-room-';
const HEARTBEAT_KEY_PREFIX = 'peerjs-heartbeat-';
const HEARTBEAT_INTERVAL = 3000; // 3 seconds
const HEARTBEAT_TIMEOUT = 10000; // 10 seconds

export function registerPeer(roomId: string, peerId: string) {
  const key = `${STORAGE_KEY_PREFIX}${roomId}`;
  const peers = getPeersInRoom(roomId);
  
  if (!peers.includes(peerId)) {
    peers.push(peerId);
    localStorage.setItem(key, JSON.stringify(peers));
  }
  
  // Set heartbeat
  updateHeartbeat(peerId);
  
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
  
  // Remove heartbeat
  localStorage.removeItem(`${HEARTBEAT_KEY_PREFIX}${peerId}`);
}

export function getPeersInRoom(roomId: string): string[] {
  const key = `${STORAGE_KEY_PREFIX}${roomId}`;
  const data = localStorage.getItem(key);
  
  if (!data) return [];
  
  try {
    const peers = JSON.parse(data);
    // Filter out stale peers based on heartbeat
    const activePeers = peers.filter((peerId: string) => {
      const heartbeatKey = `${HEARTBEAT_KEY_PREFIX}${peerId}`;
      const heartbeat = localStorage.getItem(heartbeatKey);
      if (!heartbeat) return false;
      
      const lastSeen = parseInt(heartbeat, 10);
      return Date.now() - lastSeen < HEARTBEAT_TIMEOUT;
    });
    
    // Update the room with only active peers
    if (activePeers.length !== peers.length) {
      localStorage.setItem(key, JSON.stringify(activePeers));
    }
    
    return activePeers;
  } catch {
    return [];
  }
}

function updateHeartbeat(peerId: string) {
  const heartbeatKey = `${HEARTBEAT_KEY_PREFIX}${peerId}`;
  localStorage.setItem(heartbeatKey, Date.now().toString());
}

export function startHeartbeat(peerId: string): () => void {
  updateHeartbeat(peerId);
  
  const interval = setInterval(() => {
    updateHeartbeat(peerId);
  }, HEARTBEAT_INTERVAL);
  
  return () => {
    clearInterval(interval);
    localStorage.removeItem(`${HEARTBEAT_KEY_PREFIX}${peerId}`);
  };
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
