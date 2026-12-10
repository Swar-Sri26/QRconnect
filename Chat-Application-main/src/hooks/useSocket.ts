import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useDispatch, useSelector } from 'react-redux';
import {
  addMessage,
  addConversation,
  updateConversation,
  fetchConversations,
  normalizeConversation,
  normalizeMessage,
} from '../store/chatSlice';
import { RootState, AppDispatch } from '../store/store';

const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace('/api', '')
  : 'http://localhost:5000';

let globalSocket: Socket | null = null;
let globalToken: string | null = null;

export function useOwnerSocket() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!user || !token) {
      if (globalSocket) {
        globalSocket.disconnect();
        globalSocket = null;
        globalToken = null;
      }
      socketRef.current = null;
      return;
    }

    // Reuse existing socket only if it belongs to the same auth token
    if (globalSocket && globalToken === token) {
      socketRef.current = globalSocket;
      return;
    }

    if (globalSocket) {
      globalSocket.disconnect();
      globalSocket = null;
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
    socket.on('new_conversation', (data: { conversation: any; endpointName?: string }) => {
      if (data.conversation) {
        const normalized = normalizeConversation(data.conversation);
        if (data.endpointName && !normalized.endpointName) {
          normalized.endpointName = data.endpointName;
        }
        dispatch(addConversation(normalized));
      }
      dispatch(fetchConversations());
    });

    // Conversation approved/declined/blocked
    socket.on('conversation_updated', (data: { conversation: any }) => {
      if (data.conversation) {
        dispatch(updateConversation(normalizeConversation(data.conversation)));
      }
      dispatch(fetchConversations());
    });

    // New message from visitor or owner
    socket.on('new_message', (data: { message?: any; conversationId?: string }) => {
      const raw = data.message || data;
      const conversationId = data.conversationId || raw.conversation;
      if (!conversationId) return;
      dispatch(
        addMessage({
          conversationId,
          message: normalizeMessage(raw, user.id),
        })
      );
      dispatch(fetchConversations());
    });

    // Files uploaded to file_drop
    socket.on('files_uploaded', (data: any) => {
      console.log('[Socket] Files uploaded:', data);
    });

    globalSocket = socket;
    globalToken = token;
    socketRef.current = socket;

    return () => {
      // Disconnected cleanly above when user/token becomes null/changed
    };
  }, [user, token, dispatch]);

  const joinConversation = useCallback((conversationId: string) => {
    (socketRef.current || globalSocket)?.emit('join_conversation', conversationId);
  }, []);

  const leaveConversation = useCallback((conversationId: string) => {
    (socketRef.current || globalSocket)?.emit('leave_conversation', conversationId);
  }, []);

  const emitTyping = useCallback((conversationId: string) => {
    (socketRef.current || globalSocket)?.emit('typing', { conversationId });
  }, []);

  const emitStopTyping = useCallback((conversationId: string) => {
    (socketRef.current || globalSocket)?.emit('stop_typing', { conversationId });
  }, []);

  const markRead = useCallback((conversationId: string) => {
    (socketRef.current || globalSocket)?.emit('mark_read', { conversationId });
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
  const onMessageRef = useRef(onMessage);
  const onTypingRef = useRef(onTyping);
  onMessageRef.current = onMessage;
  onTypingRef.current = onTyping;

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
      onMessageRef.current(msg);
    });

    socket.on('user_typing', () => onTypingRef.current?.(true));
    socket.on('user_stop_typing', () => onTypingRef.current?.(false));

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
