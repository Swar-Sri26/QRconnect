export type EndpointType = 'permanent' | 'temporary' | 'file_drop';

export interface User {
  id: string;
  name: string;
  username: string;
  phone: string;
  avatarUrl?: string;
  storageUsedBytes?: number;
  storageMaxBytes?: number;
  notificationPreferences?: {
    connectionRequests: boolean;
    newMessages: boolean;
    fileUploads: boolean;
    expirationWarnings: boolean;
  };
}

export interface AccessControl {
  isPublic: boolean;
  requiresPassword: boolean;
  requiresApproval: boolean;
}

export interface Endpoint {
  id: string;
  name: string;
  type: EndpointType;
  ownerId: string;
  owner?: {
    id?: string;
    name: string;
    username: string;
    avatarUrl?: string;
  };
  status: 'active' | 'disabled' | 'expired';
  createdAt: string;
  expiresAt?: string;
  retentionDays?: number;
  scans: number;
  activeChats: number;
  filesCount: number;
  participants: Participant[];
  // Real backend fields
  token?: string;
  qrDataUrl?: string;
  requiresPassword?: boolean;
  requiresApproval?: boolean;
  accessControl?: AccessControl;
}

export interface Participant {
  id: string;
  name: string;
  status: 'active' | 'blocked';
  joinedAt: string;
}

export interface Conversation {
  id: string;
  endpointId: string;
  endpointName?: string;
  endpointType?: EndpointType;
  visitorId: string;
  visitorName: string;
  status: 'active' | 'expired' | 'pending' | 'blocked';
  approvalStatus?: 'pending' | 'approved' | 'declined';
  createdAt?: string;
  lastActivity: string;
  expiresAt?: string;
  unreadCount: number;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  text?: string;
  file?: FileAttachment;
  createdAt: string;
  status: 'sent' | 'delivered' | 'read';
}

export interface FileAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
}

export interface ConnectionRequest {
  id: string;
  endpointId: string;
  requesterId: string;
  requesterName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface AnalyticsData {
  totalScans: number;
  uniqueVisitors: number;
  activeConversations: number;
  filesReceived: number;
  storageUsedBytes: number;
  storageMaxBytes: number;
}
