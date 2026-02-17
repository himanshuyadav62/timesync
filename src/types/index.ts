export interface StopwatchAction {
  type: 'start' | 'stop' | 'reset';
  timestamp: number;
  userName: string;
}

export interface StopwatchState {
  isRunning: boolean;
  elapsedTime: number;
  lastStartTime: number | null;
}

export interface PeerMessage {
  type: 'action' | 'sync' | 'join' | 'peer-list' | 'request-sync';
  data: StopwatchAction | StopwatchState | { userName: string; peerId?: string } | { peers: string[] } | Record<string, never>;
}
