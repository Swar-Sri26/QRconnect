import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import endpointsReducer from './endpointsSlice';
import chatReducer from './chatSlice';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    endpoints: endpointsReducer,
    chat: chatReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
