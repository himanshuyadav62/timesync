# Collaborative Stopwatch

A real-time collaborative stopwatch application built with React, TypeScript, PeerJS, and shadcn/ui.

## Features

- **Home Screen**: Enter your name and room ID to join a collaborative session
- **Real-time Synchronization**: All users in the same room can control the stopwatch
- **Stopwatch Controls**: Start, Stop, and Reset buttons available to all participants
- **Activity Log**: Track which user performed which action with timestamps
- **Peer-to-Peer Connection**: Uses PeerJS for WebRTC-based P2P communication
- **Connected Users**: See how many users are currently in the room

## Tech Stack

- **React 19** with TypeScript
- **Vite** for fast development and building
- **PeerJS** for peer-to-peer WebRTC connections
- **shadcn/ui** for beautiful UI components
- **Tailwind CSS** for styling
- **Lucide React** for icons

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- pnpm package manager

### Installation

1. Install dependencies:
```bash
pnpm install
```

### Development

Run the development server:

```bash
pnpm dev
```

The app will be available at `http://localhost:5173`

### Build

Build for production:

```bash
pnpm build
```

The build output will be in the `dist/` directory.

Preview the production build:

```bash
pnpm preview
```

## How to Use

1. **Join a Room**:
   - Enter your name
   - Enter a room ID (users with the same room ID will be connected)
   - Click "Join Room"

2. **Connect with Other Users**:
   - **Option 1 (Automatic)**: Users who join with the same room ID prefix will attempt to discover each other
   - **Option 2 (Manual)**: 
     - Click "Copy ID" to copy your peer ID
     - Share your peer ID with another user (via chat, email, etc.)
     - The other user clicks "Connect" and pastes your peer ID
     - Both users will now be connected

3. **Control the Stopwatch**:
   - Click "Start" to begin the timer
   - Click "Stop" to pause the timer
   - Click "Reset" to reset the timer to 00:00:00.00
   - All actions are synchronized across all connected users

4. **View Activity**:
   - The Activity Log shows who performed which action and when
   - See the number of connected users in the top right

## Connection Tips

- **Same Browser Testing**: Open the app in multiple tabs with the same room ID - they will automatically discover each other via localStorage
- **Different Browsers/Devices**: Use the manual "Connect" button:
  1. User A clicks "Copy ID" and shares their peer ID
  2. User B clicks "Connect" and pastes User A's peer ID
  3. Both users are now connected
- For best results, have both users open the app at the same time
- The free PeerJS server (0.peerjs.com) may have limitations; for production use, consider running your own PeerServer

## How It Works

The application uses PeerJS to establish peer-to-peer connections between users in the same room. When a user performs an action (start, stop, or reset), the action is broadcast to all connected peers, ensuring everyone sees the same stopwatch state in real-time.

### Connection Mechanism

1. **localStorage Signaling**: For same-browser tabs, peers register themselves in localStorage with a heartbeat mechanism
2. **Stale Peer Cleanup**: Peers that haven't sent a heartbeat in 10 seconds are automatically removed
3. **Peer Discovery**: New peers automatically discover and connect to existing active peers
4. **Manual Connection**: Users can manually connect by sharing peer IDs across different browsers/devices

### Console Messages

You may see some console messages during connection:
- `"Could not connect to peer"` - Normal when trying to connect to a peer that just disconnected
- `"Connection is not open"` - Happens when trying to send before connection is ready (handled automatically)
- These are expected and don't affect functionality

## Project Structure

```
src/
├── components/
│   ├── ui/              # shadcn/ui components
│   ├── HomePage.tsx     # Entry screen for name and room ID
│   └── StopwatchRoom.tsx # Main stopwatch interface
├── lib/
│   └── utils.ts         # Utility functions
├── types/
│   └── index.ts         # TypeScript type definitions
├── App.tsx              # Main app component
├── main.tsx             # App entry point
└── index.css            # Global styles
```

## License

MIT
