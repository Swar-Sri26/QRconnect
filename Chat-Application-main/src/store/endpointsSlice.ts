import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Endpoint } from '../types';
import { endpointsApi } from '../lib/api';

interface EndpointsState {
  items: Endpoint[];
  isLoading: boolean;
  error: string | null;
}

const initialState: EndpointsState = {
  items: [],
  isLoading: false,
  error: null,
};

// Async thunks
export const fetchEndpoints = createAsyncThunk(
  'endpoints/fetchAll',
  async (params: { type?: string; status?: string; search?: string } | void = {}, { rejectWithValue }) => {
    try {
      const data = await endpointsApi.list(params || undefined);
      return data.endpoints;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch endpoints');
    }
  }
);

export const createEndpoint = createAsyncThunk(
  'endpoints/create',
  async (
    payload: {
      name: string;
      type: string;
      retentionDays?: number;
      accessControl?: {
        isPublic?: boolean;
        requiresPassword?: boolean;
        password?: string;
        requiresApproval?: boolean;
      };
    },
    { rejectWithValue }
  ) => {
    try {
      const data = await endpointsApi.create(payload);
      return data.endpoint;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to create endpoint');
    }
  }
);

export const deleteEndpointThunk = createAsyncThunk(
  'endpoints/delete',
  async (id: string, { rejectWithValue }) => {
    try {
      await endpointsApi.delete(id);
      return id;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to delete endpoint');
    }
  }
);

export const updateEndpointThunk = createAsyncThunk(
  'endpoints/update',
  async ({ id, data }: { id: string; data: Partial<Endpoint> }, { rejectWithValue }) => {
    try {
      const result = await endpointsApi.update(id, data);
      return result.endpoint;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update endpoint');
    }
  }
);

const endpointsSlice = createSlice({
  name: 'endpoints',
  initialState,
  reducers: {
    addEndpoint: (state, action: PayloadAction<Endpoint>) => {
      state.items.unshift(action.payload);
    },
    updateEndpoint: (state, action: PayloadAction<Endpoint>) => {
      const index = state.items.findIndex((e) => e.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    },
    deleteEndpoint: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((e) => e.id !== action.payload);
    },
    blockParticipant: (
      state,
      action: PayloadAction<{ endpointId: string; participantId: string }>
    ) => {
      const endpoint = state.items.find((e) => e.id === action.payload.endpointId);
      if (endpoint) {
        const participant = endpoint.participants.find(
          (p) => p.id === action.payload.participantId
        );
        if (participant) {
          participant.status = 'blocked';
        }
      }
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEndpoints.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchEndpoints.fulfilled, (state, action) => {
        state.isLoading = false;
        // Normalize: map backend format to frontend Endpoint type
        state.items = action.payload.map(normalizeEndpoint);
      })
      .addCase(fetchEndpoints.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    builder
      .addCase(createEndpoint.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createEndpoint.fulfilled, (state, action) => {
        state.isLoading = false;
        state.items.unshift(normalizeEndpoint(action.payload));
      })
      .addCase(createEndpoint.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    builder
      .addCase(deleteEndpointThunk.fulfilled, (state, action) => {
        state.items = state.items.filter((e) => e.id !== action.payload);
      });

    builder
      .addCase(updateEndpointThunk.fulfilled, (state, action) => {
        const index = state.items.findIndex((e) => e.id === action.payload.id);
        if (index !== -1) {
          state.items[index] = normalizeEndpoint(action.payload);
        }
      });
  },
});

// Normalize backend endpoint to frontend Endpoint type
function normalizeEndpoint(ep: any): Endpoint {
  return {
    id: ep.id || ep._id,
    name: ep.name,
    type: ep.type,
    ownerId: ep.owner?._id || ep.owner || ep.ownerId,
    status: ep.status,
    createdAt: ep.createdAt,
    expiresAt: ep.expiresAt,
    retentionDays: ep.retentionDays,
    scans: ep.stats?.scans ?? ep.scans ?? 0,
    activeChats: ep.stats?.activeChats ?? ep.activeChats ?? 0,
    filesCount: ep.stats?.filesCount ?? ep.filesCount ?? 0,
    participants: ep.participants || [],
    token: ep.token,
    qrDataUrl: ep.qrDataUrl,
    accessControl: ep.accessControl,
  } as Endpoint & { token?: string; qrDataUrl?: string; accessControl?: any };
}

export const {
  addEndpoint,
  updateEndpoint,
  deleteEndpoint,
  blockParticipant,
  clearError,
} = endpointsSlice.actions;
export default endpointsSlice.reducer;
