import { useState } from 'react';
import { HomePage } from '@/components/HomePage';
import { StopwatchRoom } from '@/components/StopwatchRoom';

function App() {
  const [roomData, setRoomData] = useState<{ userName: string; roomId: string } | null>(null);

  const handleJoinRoom = (userName: string, roomId: string) => {
    setRoomData({ userName, roomId });
  };

  return (
    <>
      {roomData ? (
        <StopwatchRoom userName={roomData.userName} roomId={roomData.roomId} />
      ) : (
        <HomePage onJoinRoom={handleJoinRoom} />
      )}
    </>
  );
}

export default App;
