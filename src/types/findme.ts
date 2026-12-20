export interface GroupInfo {
  id: string;
  code: string;
  title: string;
  meetingNote: string;
  pinLength: number;
  usesIndividualPins?: boolean;
  sharedPin?: string;
  creatorName: string;
  creatorPhone: string;
  status: 'active' | 'deleted';
  deletedAt: number | null;
  deletedBy: string | null;
  deletedByPhone: string | null;
  deleteReason: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface MemberInfo {
  id: string;
  groupId: string;
  name: string;
  phone: string;
  phoneNorm: string;
  memberPin?: string;
  isCreator: boolean;
  addedAt: number;
  lastSeenAt: number | null;
  online?: boolean;
}

export interface ChatMessage {
  id: string;
  groupId: string;
  memberId: string | null;
  senderName: string;
  senderPhone: string;
  isSystem: boolean;
  content: string;
  imageUrl?: string | null;
  createdAt: number;
}

export interface ChatSessionState {
  token: string;
  group: GroupInfo;
  member: MemberInfo;
  members: MemberInfo[];
  messages: ChatMessage[];
  createdPin?: string;
}

export interface RestorableRecordInfo {
  id: string;
  code: string;
  title: string;
  creatorName: string;
  creatorPhone: string;
  memberCount: number;
  deletedAt: number;
  expiresAt: number;
  daysLeft: number;
}

export interface AdminGroupSummary extends GroupInfo {
  memberCount: number;
  messageCount: number;
  onlineCount: number;
  members: MemberInfo[];
}

export interface AuditLogItem {
  id: string;
  eventType: string;
  groupId: string | null;
  groupCode: string | null;
  actorName: string | null;
  actorPhone: string | null;
  details: string;
  createdAt: number;
}

export interface AdminDashboardPayload {
  username: string;
  stats: {
    activeGroups: number;
    deletedGroups: number;
    totalActiveMembers: number;
    totalMessages: number;
    liveOnlineUsers: number;
    liveSockets: number;
    uptimeSeconds: number;
    mongoMode: string;
  };
  activeGroups: AdminGroupSummary[];
  binGroups: AdminGroupSummary[];
  auditLogs: AuditLogItem[];
}
