import { useState, useEffect, useRef } from 'react';
import Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Play, Pause, RotateCcw, Users } from 'lucide-react';
import type { StopwatchAction, StopwatchState, PeerMessage } from '@/types';
import { registerPeer, unregisterPeer, getPeersInRoom, onPeersChanged, startHeartbeat } from '@/lib/signaling';

interface StopwatchRoomProps {
  readonly userName: string;
  readonly roomId: string;
}

export function StopwatchRoom({ userName, roomId }: StopwatchRoomProps) {
  const [state, setState] = useState<StopwatchState>({
    isRunning: false,
    elapsedTime: 0,
    lastStartTime: null,
  });
  const [displayTime, setDisplayTime] = useState(0);
  const [logs, setLogs] = useState<StopwatchAction[]>([]);
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [myPeerId, setMyPeerId] = useState<string>('');
  
  const peerRef = useRef<Peer | null>(null);
  const connectionsRef = useRef<Map<string, DataConnection>>(new Map());
  const intervalRef = useRef<number | null>(null);
  const roomPeersRef = useRef<Set<string>>(new Set());

  const setupConnection = (conn: DataConnection, isInitiator: boolean = false) => {
    // Prevent duplicate connections
    if (connectionsRef.current.has(conn.peer)) {
      console.log('Already connected to:', conn.peer);
      return;
    }

    conn.on('open', () => {
      console.log('Connected to:', conn.peer);
      connectionsRef.current.set(conn.peer, conn);
      setConnectedPeers(Array.from(connectionsRef.current.keys()));
      
      // Send join message with my peer ID
      const joinMessage: PeerMessage = {
        type: 'join',
        data: { userName, peerId: peerRef.current?.id || '' },
      };
      conn.send(joinMessage);

      // Only send state if we're NOT the initiator (we're receiving the connection)
      // This means existing users send their state to new users, not vice versa
      if (!isInitiator) {
        const syncMessage: PeerMessage = {
          type: 'sync',
          data: state,
        };
        conn.send(syncMessage);
      } else {
        // If we're the initiator (new user), request sync
        const requestSyncMessage: PeerMessage = {
          type: 'request-sync',
          data: {},
        };
        conn.send(requestSyncMessage);
      }

      // Send peer list
      const peerListMessage: PeerMessage = {
        type: 'peer-list',
        data: { peers: Array.from(roomPeersRef.current) },
      };
      conn.send(peerListMessage);
    });

    conn.on('data', (data) => {
      const message = data as PeerMessage;
      
      if (message.type === 'action') {
        const action = message.data as StopwatchAction;
        handleRemoteAction(action);
      } else if (message.type === 'sync') {
        const remoteState = message.data as StopwatchState;
        // If we're the initiator (new user), always accept sync from existing users
        if (isInitiator) {
          console.log('New user accepting sync from existing user');
          setState(remoteState);
        } else {
          // If we're receiving the connection, only accept if remote has more progress
          if (remoteState.elapsedTime > state.elapsedTime || remoteState.isRunning) {
            console.log('Accepting sync with more progress');
            setState(remoteState);
          }
        }
      } else if (message.type === 'request-sync') {
        // Send our current state when requested
        const syncMessage: PeerMessage = {
          type: 'sync',
          data: state,
        };
        conn.send(syncMessage);
      } else if (message.type === 'join') {
        const joinData = message.data as { userName: string; peerId: string };
        // Add the new peer to our room peers list
        if (joinData.peerId && !roomPeersRef.current.has(joinData.peerId)) {
          roomPeersRef.current.add(joinData.peerId);
          // Try to connect back if not already connected
          if (!connectionsRef.current.has(joinData.peerId) && joinData.peerId !== peerRef.current?.id) {
            setTimeout(() => {
              const newConn = peerRef.current?.connect(joinData.peerId);
              if (newConn) setupConnection(newConn, true);
            }, 100);
          }
        }
      } else if (message.type === 'peer-list') {
        const peerList = message.data as { peers: string[] };
        // Connect to all peers in the list
        peerList.peers.forEach(peerId => {
          if (peerId !== peerRef.current?.id && !connectionsRef.current.has(peerId)) {
            roomPeersRef.current.add(peerId);
            setTimeout(() => {
              const newConn = peerRef.current?.connect(peerId);
              if (newConn) setupConnection(newConn, true);
            }, 100);
          }
        });
      }
    });

    conn.on('close', () => {
      console.log('Connection closed:', conn.peer);
      connectionsRef.current.delete(conn.peer);
      roomPeersRef.current.delete(conn.peer);
      setConnectedPeers(Array.from(connectionsRef.current.keys()));
    });

    conn.on('error', (err) => {
      console.log('Connection error with', conn.peer, ':', err.type);
      connectionsRef.current.delete(conn.peer);
      roomPeersRef.current.delete(conn.peer);
      setConnectedPeers(Array.from(connectionsRef.current.keys()));
    });
  };

  useEffect(() => {
    // Use room ID as the peer ID prefix for easier discovery
    const peerId = `${roomId}-${Date.now()}`;
    const peer = new Peer(peerId, {
      debug: 1, // Reduce debug verbosity
    });
    peerRef.current = peer;

    peer.on('open', (id) => {
      console.log('My peer ID:', id);
      setMyPeerId(id);
      roomPeersRef.current.add(id);
      
      // Register this peer in localStorage for same-browser discovery
      registerPeer(roomId, id);
      
      // Start heartbeat to keep peer alive in localStorage
      const stopHeartbeat = startHeartbeat(id);
      
      // Store cleanup function on peer instance
      (peer as unknown as { _stopHeartbeat?: () => void })._stopHeartbeat = stopHeartbeat;
      
      // Clean up stale peers and connect to active ones
      const existingPeers = getPeersInRoom(roomId).filter(p => p !== id);
      console.log('Found existing peers:', existingPeers);
      
      existingPeers.forEach(existingPeerId => {
        if (!connectionsRef.current.has(existingPeerId)) {
          console.log('Attempting to connect to:', existingPeerId);
          setTimeout(() => {
            const conn = peer.connect(existingPeerId);
            if (conn) {
              setupConnection(conn, true); // We're initiating the connection
              
              // Set a timeout to remove stale peers
              setTimeout(() => {
                if (!connectionsRef.current.has(existingPeerId)) {
                  console.log('Failed to connect to stale peer, removing:', existingPeerId);
                  unregisterPeer(roomId, existingPeerId);
                }
              }, 5000);
            }
          }, 100);
        }
      });
      
      // Broadcast to all potential peers in the room
      setTimeout(() => {
        broadcastPeerList();
      }, 500);
    });

    peer.on('connection', (conn) => {
      console.log('Incoming connection from:', conn.peer);
      setupConnection(conn, false); // We're receiving the connection
    });

    peer.on('error', (err) => {
      // Only log non-connection errors
      if (err.type !== 'peer-unavailable' && err.type !== 'network') {
        console.error('Peer error:', err.type);
      }
    });

    // Listen for new peers joining via localStorage
    const unsubscribe = onPeersChanged(roomId, (peers) => {
      const myId = peer.id;
      peers.forEach(peerId => {
        if (peerId !== myId && !connectionsRef.current.has(peerId)) {
          console.log('New peer detected via signaling:', peerId);
          setTimeout(() => {
            const conn = peer.connect(peerId);
            if (conn) setupConnection(conn, true); // We're initiating
          }, 100);
        }
      });
    });

    // Try to reconnect if disconnected
    const connectInterval = setInterval(() => {
      if (peer.disconnected) {
        console.log('Peer disconnected, attempting to reconnect...');
        peer.reconnect();
      }
    }, 10000);

    return () => {
      clearInterval(connectInterval);
      unsubscribe();
      if (intervalRef.current) clearInterval(intervalRef.current);
      const connections = connectionsRef.current;
      connections.forEach(conn => conn.close());
      if (peer.id) {
        unregisterPeer(roomId, peer.id);
      }
      // Stop heartbeat
      const peerWithHeartbeat = peer as unknown as { _stopHeartbeat?: () => void };
      if (peerWithHeartbeat._stopHeartbeat) {
        peerWithHeartbeat._stopHeartbeat();
      }
      peer.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const broadcastPeerList = () => {
    const peerListMessage: PeerMessage = {
      type: 'peer-list',
      data: { peers: Array.from(roomPeersRef.current) },
    };
    connectionsRef.current.forEach(conn => {
      try {
        conn.send(peerListMessage);
      } catch (e) {
        console.error('Error broadcasting peer list:', e);
      }
    });
  };

  useEffect(() => {
    if (state.isRunning) {
      intervalRef.current = globalThis.setInterval(() => {
        setDisplayTime(Date.now() - (state.lastStartTime || Date.now()) + state.elapsedTime);
      }, 10);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setDisplayTime(state.elapsedTime);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [state.isRunning, state.lastStartTime, state.elapsedTime]);

  const broadcastAction = (action: StopwatchAction) => {
    const message: PeerMessage = {
      type: 'action',
      data: action,
    };
    connectionsRef.current.forEach(conn => {
      try {
        conn.send(message);
      } catch (e) {
        console.error('Error broadcasting action:', e);
      }
    });
  };

  const handleRemoteAction = (action: StopwatchAction) => {
    setLogs((prev: StopwatchAction[]) => [action, ...prev]);
    applyAction(action);
  };

  const applyAction = (action: StopwatchAction) => {
    setState((prev: StopwatchState) => {
      switch (action.type) {
        case 'start':
          return {
            ...prev,
            isRunning: true,
            lastStartTime: action.timestamp,
          };
        case 'stop':
          return {
            ...prev,
            isRunning: false,
            elapsedTime: prev.elapsedTime + (action.timestamp - (prev.lastStartTime || action.timestamp)),
            lastStartTime: null,
          };
        case 'reset':
          return {
            isRunning: false,
            elapsedTime: 0,
            lastStartTime: null,
          };
        default:
          return prev;
      }
    });
  };

  const handleAction = (type: 'start' | 'stop' | 'reset') => {
    const action: StopwatchAction = {
      type,
      timestamp: Date.now(),
      userName,
    };
    
    setLogs((prev: StopwatchAction[]) => [action, ...prev]);
    applyAction(action);
    broadcastAction(action);
  };

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const milliseconds = Math.floor((ms % 1000) / 10);

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
  };

  const copyPeerId = () => {
    navigator.clipboard.writeText(myPeerId);
  };

  const connectToPeer = () => {
    const peerIdInput = prompt('Enter peer ID to connect:');
    if (peerIdInput && peerIdInput !== myPeerId) {
      const conn = peerRef.current?.connect(peerIdInput);
      if (conn) {
        setupConnection(conn, true); // We're initiating
        roomPeersRef.current.add(peerIdInput);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Room: {roomId}</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Your ID: {myPeerId.substring(0, 20)}...
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span>{connectedPeers.length + 1} connected</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={copyPeerId}>
                    Copy ID
                  </Button>
                  <Button size="sm" variant="outline" onClick={connectToPeer}>
                    Connect
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center space-y-6">
              <div className="text-6xl font-mono font-bold">
                {formatTime(displayTime)}
              </div>
              <div className="flex gap-3 justify-center">
                {state.isRunning ? (
                  <Button
                    size="lg"
                    onClick={() => handleAction('stop')}
                    variant="secondary"
                    className="gap-2"
                  >
                    <Pause className="w-5 h-5" />
                    Stop
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    onClick={() => handleAction('start')}
                    className="gap-2"
                  >
                    <Play className="w-5 h-5" />
                    Start
                  </Button>
                )}
                <Button
                  size="lg"
                  onClick={() => handleAction('reset')}
                  variant="outline"
                  className="gap-2"
                >
                  <RotateCcw className="w-5 h-5" />
                  Reset
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity Log</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No actions yet
                </p>
              ) : (
                logs.map((log) => (
                  <div
                    key={`${log.timestamp}-${log.userName}`}
                    className="flex items-center justify-between text-sm p-2 rounded bg-muted/50"
                  >
                    <span>
                      <span className="font-medium">{log.userName}</span> {log.type}ed the stopwatch
                    </span>
                    <span className="text-muted-foreground">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
