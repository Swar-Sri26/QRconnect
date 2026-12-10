import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Conversation, Message } from '../types';
import { conversationsApi } from '../lib/api';

interface ChatState {
  conversations: Conversation[];
  messages: Record<string, Message[]>;
  activeConversationId: string | null;
  isLoading: boolean;
  isLoadingMessages: boolean;
  error: string | null;
}

const initialState: ChatState = {
  conversations: [],
  messages: {},
  activeConversationId: null,
  isLoading: false,
  isLoadingMessages: false,
  error: null,
};

// Async thunks
export const fetchConversations = createAsyncThunk(
  'chat/fetchConversations',
  async (params: { endpointId?: string; status?: string; search?: string } | void = {}, { rejectWithValue }) => {
    try {
      const data = await conversationsApi.list(params || undefined);
      return data.conversations;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch conversations');
    }
  }
);

export const fetchMessages = createAsyncThunk(
  'chat/fetchMessages',
  async (conversationId: string, { rejectWithValue }) => {
    try {
      const data = await conversationsApi.getMessages(conversationId);
      return { conversationId, messages: data.messages };
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch messages');
    }
  }
);

export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ conversationId, text }: { conversationId: string; text: string }, { rejectWithValue }) => {
    try {
      const data = await conversationsApi.sendMessage(conversationId, text);
      return { conversationId, message: data.message };
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to send message');
    }
  }
);

export const sendFile = createAsyncThunk(
  'chat/sendFile',
  async ({ conversationId, file }: { conversationId: string; file: File }, { rejectWithValue }) => {
    try {
      const data = await conversationsApi.sendFile(conversationId, file);
      return { conversationId, message: data.message };
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to send file');
    }
  }
);

export function normalizeConversation(c: any): Conversation {
  return {
    id: c.id || c._id,
    endpointId: c.endpoint?.id || c.endpoint?._id || c.endpoint || c.endpointId,
    endpointName: c.endpoint?.name || c.endpointName,
    endpointType: c.endpoint?.type || c.endpointType,
    visitorId: c.visitor?.sessionId || c.visitorId || c.id,
    visitorName: c.visitor?.name || c.visitorName || 'Visitor',
    status: c.status || 'active',
    approvalStatus: c.approvalStatus,
    createdAt: c.createdAt,
    lastActivity: c.lastActivity || c.updatedAt,
    expiresAt: c.expiresAt,
    unreadCount: c.unreadCountOwner ?? c.unreadCount ?? 0,
  };
}

export function normalizeMessage(m: any, currentUserId?: string): Message {
  return {
    id: m.id || m._id,
    conversationId: m.conversation || m.conversationId,
    senderId: m.senderType === 'owner' ? (m.senderId || currentUserId || 'owner') : (m.senderSessionId || 'visitor'),
    text: m.text || undefined,
    file: m.file
      ? {
          id: m.id || m._id,
          name: m.file.originalName || m.file.name,
          size: m.file.size,
          type: m.file.mimeType || m.file.type,
          url: m.file.url,
        }
      : undefined,
    createdAt: m.createdAt,
    status: m.status || 'sent',
  };
}

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveConversation: (state, action: PayloadAction<string | null>) => {
      state.activeConversationId = action.payload;
      if (action.payload) {
        const conv = state.conversations.find((c) => c.id === action.payload);
        if (conv) {
          conv.unreadCount = 0;
        }
      }
    },
    addMessage: (state, action: PayloadAction<{ conversationId: string; message: Message }>) => {
      const { conversationId, message } = action.payload;
      if (!state.messages[conversationId]) {
        state.messages[conversationId] = [];
      }
      // Avoid duplicates
      const exists = state.messages[conversationId].some((m) => m.id === message.id);
      if (!exists) {
        state.messages[conversationId].push(message);
      }

      const conv = state.conversations.find((c) => c.id === conversationId);
      if (conv) {
        conv.lastActivity = message.createdAt;
        // Increment unread if not currently viewing this conversation
        // (this will be handled by the socket hook)
      }
    },
    addConversation: (state, action: PayloadAction<Conversation>) => {
      const exists = state.conversations.some((c) => c.id === action.payload.id);
      if (!exists) {
        state.conversations.unshift(action.payload);
        state.messages[action.payload.id] = [];
      }
    },
    updateConversation: (state, action: PayloadAction<Conversation>) => {
      const idx = state.conversations.findIndex((c) => c.id === action.payload.id);
      if (idx !== -1) {
        state.conversations[idx] = { ...state.conversations[idx], ...action.payload };
      }
    },
    updateConversationLastActivity: (
      state,
      action: PayloadAction<{ conversationId: string; lastActivity: string }>
    ) => {
      const conv = state.conversations.find((c) => c.id === action.payload.conversationId);
      if (conv) {
        conv.lastActivity = action.payload.lastActivity;
      }
    },
    clearMessages: (state, action: PayloadAction<string>) => {
      state.messages[action.payload] = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchConversations.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.isLoading = false;
        state.conversations = action.payload.map(normalizeConversation);
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    builder
      .addCase(fetchMessages.pending, (state) => {
        state.isLoadingMessages = true;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.isLoadingMessages = false;
        const { conversationId, messages } = action.payload;
        state.messages[conversationId] = messages.map((m: any) => normalizeMessage(m));
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.isLoadingMessages = false;
        state.error = action.payload as string;
      });

    builder
      .addCase(sendMessage.fulfilled, (state, action) => {
        const { conversationId, message } = action.payload;
        if (!state.messages[conversationId]) state.messages[conversationId] = [];
        const normalized = normalizeMessage(message);
        const exists = state.messages[conversationId].some((m) => m.id === normalized.id);
        if (!exists) state.messages[conversationId].push(normalized);

        const conv = state.conversations.find((c) => c.id === conversationId);
        if (conv) conv.lastActivity = message.createdAt;
      });

    builder
      .addCase(sendFile.fulfilled, (state, action) => {
        const { conversationId, message } = action.payload;
        if (!state.messages[conversationId]) state.messages[conversationId] = [];
        const normalized = normalizeMessage(message);
        const exists = state.messages[conversationId].some((m) => m.id === normalized.id);
        if (!exists) state.messages[conversationId].push(normalized);
      });
  },
});

export const {
  setActiveConversation,
  addMessage,
  addConversation,
  updateConversation,
  updateConversationLastActivity,
  clearMessages,
} = chatSlice.actions;
export default chatSlice.reducer;
