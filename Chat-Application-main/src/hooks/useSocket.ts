import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useDispatch, useSelector } from 'react-redux';
import { addMessage, addConversation, updateConversationLastActivity, fetchConversations } from '../store/chatSlice';
import { RootState, AppDispatch } from '../store/store';

const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace('/api', '')
  : 'http://localhost:5000';

let globalSocket: Socket | null = null;

export function useOwnerSocket() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!user || !token) return;

    // Reuse existing socket if already connected
    if (globalSocket) {
      socketRef.current = globalSocket;
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      console.log('[Socket] Owner connected:', socket.id);
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket] Connection error:', err.message);
    });

    // New conversation started by a visitor
    socket.on('new_conversation', (data: { conversation: any; endpointName: string }) => {
      dispatch(
        addConversation({
          id: data.conversation.id,
          endpointId: data.conversation.endpoint,
          visitorId: data.conversation.visitor?.sessionId || data.conversation.id,
          visitorName: data.conversation.visitor?.name || 'Visitor',
          status: data.conversation.status,
          lastActivity: data.conversation.lastActivity,
          expiresAt: data.conversation.expiresAt,
          unreadCount: 0,
        })
      );
      dispatch(fetchConversations());
    });

    // New message from visitor
    socket.on('new_message', (data: { message: any; conversationId: string }) => {
      const msg = data.message || data;
      const conversationId = data.conversationId || msg.conversation;
      dispatch(fetchConversations());
      dispatch(
        addMessage({
          conversationId,
          message: {
            id: msg.id,
            conversationId,
            senderId: msg.senderSessionId || msg.senderId || 'visitor',
            text: msg.text,
            file: msg.file
              ? {
                  id: msg.id,
                  name: msg.file.originalName,
                  size: msg.file.size,
                  type: msg.file.mimeType,
                  url: msg.file.url,
                }
              : undefined,
            createdAt: msg.createdAt,
            status: msg.status || 'sent',
          },
        })
      );
    });

    // Files uploaded to file_drop
    socket.on('files_uploaded', (data: any) => {
      console.log('[Socket] Files uploaded:', data);
    });

    globalSocket = socket;
    socketRef.current = socket;

    return () => {
      // Don't disconnect on unmount — keep alive for the session
    };
  }, [user, token, dispatch]);

  const joinConversation = useCallback((conversationId: string) => {
    socketRef.current?.emit('join_conversation', conversationId);
  }, []);

  const leaveConversation = useCallback((conversationId: string) => {
    socketRef.current?.emit('leave_conversation', conversationId);
  }, []);

  const emitTyping = useCallback((conversationId: string) => {
    socketRef.current?.emit('typing', { conversationId });
  }, []);

  const emitStopTyping = useCallback((conversationId: string) => {
    socketRef.current?.emit('stop_typing', { conversationId });
  }, []);

  const markRead = useCallback((conversationId: string) => {
    socketRef.current?.emit('mark_read', { conversationId });
  }, []);

  return { joinConversation, leaveConversation, emitTyping, emitStopTyping, markRead };
}

// Visitor socket (no JWT — uses sessionId)
let visitorSocket: Socket | null = null;

export function useVisitorSocket(
  conversationId: string | null,
  onMessage: (msg: any) => void,
  onTyping?: (typing: boolean) => void
) {
  const socketRef = useRef<Socket | null>(null);
  const sessionId = typeof window !== 'undefined'
    ? localStorage.getItem('visitorSessionId') || ''
    : '';

  useEffect(() => {
    if (!conversationId || !sessionId) return;

    const socket = io(SOCKET_URL, {
      auth: { sessionId },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => {
      socket.emit('join_conversation', conversationId);
    });

    socket.on('new_message', (msg: any) => {
      onMessage(msg);
    });

    socket.on('user_typing', () => onTyping?.(true));
    socket.on('user_stop_typing', () => onTyping?.(false));

    visitorSocket = socket;
    socketRef.current = socket;

    return () => {
      socket.emit('leave_conversation', conversationId);
      socket.disconnect();
      visitorSocket = null;
    };
  }, [conversationId, sessionId]);

  const sendTyping = useCallback(() => {
    if (conversationId) visitorSocket?.emit('typing', { conversationId });
  }, [conversationId]);

  const sendStopTyping = useCallback(() => {
    if (conversationId) visitorSocket?.emit('stop_typing', { conversationId });
  }, [conversationId]);

  return { sendTyping, sendStopTyping };
}
