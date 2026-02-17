# Changelog

## Latest Changes

### Fixed: Stopwatch Reset on New User Join

**Problem**: When a new user joined the room, the stopwatch would reset for all existing users.

**Root Cause**: Both peers were sending their state to each other when connecting. The new user (with a reset state) would overwrite the existing user's active stopwatch state.

**Solution**:
1. **Directional Sync**: Implemented a directional sync mechanism where:
   - The peer who **receives** the connection (existing user) sends their state
   - The peer who **initiates** the connection (new user) requests and receives state
   
2. **Smart State Acceptance**: New users only accept sync if:
   - They have a reset state (elapsedTime = 0 and not running)
   - OR the remote state has more progress
   
3. **Request-Sync Pattern**: Added a new message type `request-sync` so new users can explicitly request the current state from existing users

**Technical Changes**:
- Modified `setupConnection()` to accept an `isInitiator` parameter
- Added `request-sync` message type to PeerMessage interface
- Implemented conditional state syncing based on connection direction
- Updated all `setupConnection()` calls to specify if they're initiating or receiving

**Result**: New users now join and sync to the existing stopwatch state without disrupting ongoing sessions.

## Previous Improvements

### Connection Stability
- Added localStorage-based signaling for same-browser peer discovery
- Implemented heartbeat mechanism to detect and remove stale peers
- Improved error handling to reduce console noise
- Added automatic cleanup of disconnected peers

### User Experience
- Added "Copy ID" and "Connect" buttons for manual peer connection
- Display peer ID and connection count
- Activity log shows all user actions with timestamps
- Real-time synchronization of stopwatch controls
