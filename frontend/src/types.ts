export type Role = 'STAFF' | 'MANAGER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
}

export interface Ticket {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  category: 'HARDWARE' | 'SOFTWARE' | 'NETWORK' | 'ACCESS';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
  resolvedAt?: string | null;
  requester: {
    name: string;
    email?: string;
    department: { name: string };
  };
  assignee?: { name: string } | null;
}

export interface ProcurementRequest {
  id: string;
  requestCode: string;
  itemName: string;
  quantity: number;
  estimatedPrice: number;
  justification: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
  rejectionNote?: string | null;
  createdAt: string;
  requester: {
    name: string;
    email?: string;
    department: { name: string };
  };
  approvedBy?: { name: string } | null;
}

export interface AuditLog {
  id: string;
  entityType: 'TICKET' | 'PROCUREMENT';
  entityId: string;
  action: string;
  notes?: string | null;
  createdAt: string;
  actor: {
    name: string;
    role: Role;
  };
}

export interface DashboardSummary {
  tickets: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
  };
  procurements: {
    total: number;
    pending: number;
    approved: number;
    completed: number;
    rejected: number;
    approvedBudget: number;
  };
  recentLogs: AuditLog[];
}