import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface HomePageProps {
  readonly onJoinRoom: (userName: string, roomId: string) => void;
}

export function HomePage({ onJoinRoom }: HomePageProps) {
  const [userName, setUserName] = useState('');
  const [roomId, setRoomId] = useState('');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (userName.trim() && roomId.trim()) {
      onJoinRoom(userName.trim(), roomId.trim());
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Collaborative Stopwatch</CardTitle>
          <CardDescription>Enter your name and room ID to join</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="userName" className="text-sm font-medium">
                Your Name
              </label>
              <Input
                id="userName"
                type="text"
                placeholder="Enter your name"
                value={userName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUserName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="roomId" className="text-sm font-medium">
                Room ID
              </label>
              <Input
                id="roomId"
                type="text"
                placeholder="Enter room ID"
                value={roomId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRoomId(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              Join Room
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
