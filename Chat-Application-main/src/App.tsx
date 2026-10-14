import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from './components/ui/toaster';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMeThunk } from './store/authSlice';
import { addMessage, addConversation } from './store/chatSlice';
import { AppDispatch, RootState } from './store/store';
import { connectOwnerSocket, disconnectSocket, getSocket } from './lib/socket';

import Landing from './pages/Landing';
import Login from './pages/Login';
import DashboardLayout from './components/layout/DashboardLayout';
import DashboardOverview from './pages/DashboardOverview';
import EndpointsPage from './pages/EndpointsPage';
import ChatPage from './pages/ChatPage';
import AnalyticsPage from './pages/AnalyticsPage';
import PrivacyPage from './pages/PrivacyPage';
import SettingsPage from './pages/SettingsPage';
import VisitorView from './pages/VisitorView';
import FilesPage from './pages/FilesPage';

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    // If there's a stored token, try to restore the session
    const token = localStorage.getItem('token');
    if (token) {
      dispatch(fetchMeThunk());
    }
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated) {
      connectOwnerSocket();
      const socket = getSocket();
      
      const handleNewMessage = (data: any) => {
        dispatch(addMessage({ conversationId: data.conversationId, message: data.message }));
      };
      const handleNewConversation = (data: any) => {
        dispatch(addConversation(data.conversation));
      };

      socket.on('new_message', handleNewMessage);
      socket.on('new_conversation', handleNewConversation);

      return () => {
        socket.off('new_message', handleNewMessage);
        socket.off('new_conversation', handleNewConversation);
      };
    } else {
      disconnectSocket();
    }
  }, [isAuthenticated, dispatch]);

  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />}
        />

        {/* Visitor Route (QR Scan Target) - public, no auth needed */}
        <Route path="/t/:token" element={<VisitorView />} />

        {/* Protected Dashboard Routes */}
        <Route
          path="/dashboard"
          element={
            <DashboardLayout>
              <DashboardOverview />
            </DashboardLayout>
          }
        />
        <Route
          path="/dashboard/endpoints"
          element={
            <DashboardLayout>
              <EndpointsPage />
            </DashboardLayout>
          }
        />
        <Route
          path="/dashboard/conversations"
          element={
            <DashboardLayout>
              <ChatPage />
            </DashboardLayout>
          }
        />
        <Route
          path="/dashboard/analytics"
          element={
            <DashboardLayout>
              <AnalyticsPage />
            </DashboardLayout>
          }
        />
        <Route
          path="/dashboard/privacy"
          element={
            <DashboardLayout>
              <PrivacyPage />
            </DashboardLayout>
          }
        />
        <Route
          path="/dashboard/files"
          element={
            <DashboardLayout>
              <FilesPage />
            </DashboardLayout>
          }
        />
        <Route
          path="/dashboard/settings"
          element={
            <DashboardLayout>
              <SettingsPage />
            </DashboardLayout>
          }
        />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </Router>
  );
}

export default App;
