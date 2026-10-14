import { io, Socket } from 'socket.io-client';
import { getSessionId, getToken } from './api';

const SOCKET_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';

let socket: Socket | null = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
    });
  }
  return socket;
};

export const connectOwnerSocket = () => {
  const token = getToken();
  if (!token) return;
  const s = getSocket();
  s.auth = { token };
  if (s.disconnected) {
    s.connect();
  }
};

export const connectVisitorSocket = (conversationId: string) => {
  const sessionId = getSessionId();
  if (!sessionId) return;
  const s = getSocket();
  s.auth = { sessionId, conversationId };
  if (s.connected || s.active) s.disconnect();
  s.connect();
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
