import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Ticket as TicketIcon,
  ShoppingCart,
  LayoutDashboard,
  LogOut,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  FileSpreadsheet,
  FileText,
  History,
  ShieldCheck,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import type {
  User,
  Role,
  Ticket,
  ProcurementRequest,
  AuditLog,
  DashboardSummary,
} from './types';
import {
  formatIDR,
  exportTicketsExcel,
  exportTicketsPDF,
  exportProcurementsExcel,
  exportProcurementsPDF,
} from './utils/exportReports';

const API_BASE = 'http://localhost:5000/api';

export function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('corpflow_token'));
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('corpflow_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [email, setEmail] = useState('staff@corpflow.id');
  const [password, setPassword] = useState('demo123');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'overview' | 'tickets' | 'procurements'>('overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [procurements, setProcurements] = useState<ProcurementRequest[]>([]);

  // Filter states
  const [ticketStatusFilter, setTicketStatusFilter] = useState('ALL');
  const [procStatusFilter, setProcStatusFilter] = useState('ALL');

  // Form modals
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [newTicket, setNewTicket] = useState({
    title: '',
    description: '',
    category: 'SOFTWARE',
    priority: 'MEDIUM',
  });

  const [showProcModal, setShowProcModal] = useState(false);
  const [newProc, setNewProc] = useState({
    itemName: '',
    quantity: 1,
    estimatedPrice: 500000,
    justification: '',
  });

  // Audit Log Modal
  const [auditModalTitle, setAuditModalTitle] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const handleAuthSuccess = (newToken: string, newUser: User) => {
    localStorage.setItem('corpflow_token', newToken);
    localStorage.setItem('corpflow_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setAuthError('');
  };

  const handleLogout = () => {
    localStorage.removeItem('corpflow_token');
    localStorage.removeItem('corpflow_user');
    setToken(null);
    setUser(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login gagal');
      handleAuthSuccess(data.token, data.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: Role) => {
    setLoading(true);
    setAuthError('');
    try {
      const res = await fetch(`${API_BASE}/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Demo login gagal');
      handleAuthSuccess(data.token, data.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllData = useCallback(async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [sumRes, tckRes, prcRes] = await Promise.all([
        fetch(`${API_BASE}/dashboard/summary`, { headers }),
        fetch(`${API_BASE}/tickets?status=${ticketStatusFilter}`, { headers }),
        fetch(`${API_BASE}/procurements?status=${procStatusFilter}`, { headers }),
      ]);

      if (sumRes.status === 401) {
        handleLogout();
        return;
      }

      const [sumData, tckData, prcData] = await Promise.all([
        sumRes.json(),
        tckRes.json(),
        prcRes.json(),
      ]);

      setSummary(sumData);
      setTickets(Array.isArray(tckData) ? tckData : []);
      setProcurements(Array.isArray(prcData) ? prcData : []);
    } catch (err) {
      console.error('Gagal memuat data dashboard:', err);
    }
  }, [token, ticketStatusFilter, procStatusFilter]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await fetch(`${API_BASE}/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newTicket),
    });
    setShowTicketModal(false);
    setNewTicket({ title: '', description: '', category: 'SOFTWARE', priority: 'MEDIUM' });
    fetchAllData();
  };

  const handleUpdateTicketStatus = async (id: string, status: string) => {
    if (!token) return;
    await fetch(`${API_BASE}/tickets/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    fetchAllData();
  };

  const handleCreateProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await fetch(`${API_BASE}/procurements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newProc),
    });
    setShowProcModal(false);
    setNewProc({ itemName: '', quantity: 1, estimatedPrice: 500000, justification: '' });
    fetchAllData();
  };

  const handleProcurementDecision = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    if (!token) return;
    const notes =
      decision === 'REJECTED'
        ? window.prompt('Masukkan alasan penolakan (opsional):') || 'Ditolak oleh Manager'
        : 'Disetujui oleh Manager untuk segera diproses Admin';

    await fetch(`${API_BASE}/procurements/${id}/decision`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ decision, notes }),
    });
    fetchAllData();
  };

  const handleCompleteProcurement = async (id: string) => {
    if (!token) return;
    await fetch(`${API_BASE}/procurements/${id}/complete`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ notes: 'Pengadaan selesai dan barang telah diserahterimakan.' }),
    });
    fetchAllData();
  };

  const openAuditModal = async (type: 'tickets' | 'procurements', id: string, code: string) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/${type}/${id}/logs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const logs = await res.json();
    setAuditLogs(Array.isArray(logs) ? logs : []);
    setAuditModalTitle(`Audit Trail — ${code}`);
  };

  const getBadgeColor = (value: string) => {
    switch (value) {
      case 'URGENT':
      case 'REJECTED':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'HIGH':
      case 'PENDING':
      case 'OPEN':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'IN_PROGRESS':
      case 'APPROVED':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'RESOLVED':
      case 'COMPLETED':
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  // ==================== LOGIN SCREEN ====================
  if (!token || !user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-4xl w-full grid md:grid-cols-2 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
          {/* Left Panel: 1-Click Demo Roles */}
          <div className="p-8 bg-linear-to-br from-blue-950 via-slate-900 to-slate-900 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 text-blue-400 font-bold text-xl mb-3">
                <Building2 className="w-7 h-7" />
                <span>CorpFlow Enterprise</span>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed mb-6">
                Internal IT Helpdesk & Multi-Level Procurement Approval System with Role-Based
                Access Control (RBAC) and Immutable Audit Trails.
              </p>

              <div className="text-xs font-semibold uppercase tracking-wider text-blue-400 mb-3">
                1-Click Recruiter Demo Access
              </div>
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('STAFF')}
                  className="w-full text-left p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 transition flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <UserCheck className="w-5 h-5 text-sky-400" />
                    <div>
                      <div className="font-semibold text-sm text-white">Login as Staff</div>
                      <div className="text-xs text-slate-400">
                        Budi Santoso • Submit tickets & requests
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-sky-400 group-hover:translate-x-0.5 transition">
                    Masuk →
                  </span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('MANAGER')}
                  className="w-full text-left p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 transition flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="font-semibold text-sm text-white">Login as Manager</div>
                      <div className="text-xs text-slate-400">
                        Rina Wijaya • Approve / Reject budgets
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-amber-400 group-hover:translate-x-0.5 transition">
                    Masuk →
                  </span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('ADMIN')}
                  className="w-full text-left p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 transition flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <Wrench className="w-5 h-5 text-emerald-400" />
                    <div>
                      <div className="font-semibold text-sm text-white">Login as Admin IT/GA</div>
                      <div className="text-xs text-slate-400">
                        Andi Pratama • Resolve tickets & fulfill orders
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-emerald-400 group-hover:translate-x-0.5 transition">
                    Masuk →
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 text-xs text-slate-500">
              Tip: Ajukan pengadaan di akun Staff, lalu pindah ke akun Manager untuk menyetujuinya.
            </div>
          </div>

          {/* Right Panel: Standard Credential Login */}
          <div className="p-8 flex flex-col justify-center">
            <h2 className="text-xl font-bold text-white mb-1">Sign In to Workspace</h2>
            <p className="text-sm text-slate-400 mb-6">
              Gunakan kredensial akun perusahaan atau tombol demo di samping.
            </p>

            {authError && (
              <div className="mb-4 p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-300 text-xs">
                {authError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Corporate Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold text-sm text-white transition"
              >
                {loading ? 'Authenticating...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN WORKSPACE DASHBOARD ====================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-lg">CorpFlow</span>
              <span className="hidden sm:inline-block ml-2 text-xs text-slate-400">
                Enterprise Operations Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold">{user.name}</div>
              <div className="text-xs text-slate-400">
                {user.department} •{' '}
                <span className="text-blue-400 font-semibold">{user.role}</span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
              title="Switch Role / Logout"
            >
              <LogOut className="w-4 h-4" />
              <span>Switch Role</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-6 text-sm">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 border-b-2 font-medium flex items-center gap-2 transition ${
              activeTab === 'overview'
                ? 'border-blue-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Overview</span>
          </button>
          <button
            onClick={() => setActiveTab('tickets')}
            className={`py-3 border-b-2 font-medium flex items-center gap-2 transition ${
              activeTab === 'tickets'
                ? 'border-blue-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <TicketIcon className="w-4 h-4" />
            <span>IT Helpdesk ({tickets.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('procurements')}
            className={`py-3 border-b-2 font-medium flex items-center gap-2 transition ${
              activeTab === 'procurements'
                ? 'border-blue-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Procurement ({procurements.length})</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && summary && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold uppercase text-slate-500">Open IT Tickets</div>
                <div className="mt-2 text-3xl font-bold text-amber-600">{summary.tickets.open}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {summary.tickets.inProgress} in progress • {summary.tickets.resolved} resolved
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Pending Approvals
                </div>
                <div className="mt-2 text-3xl font-bold text-blue-600">
                  {summary.procurements.pending}
                </div>
                <div className="mt-1 text-xs text-slate-500">Awaiting Manager review</div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Approved & Fulfilled
                </div>
                <div className="mt-2 text-3xl font-bold text-emerald-600">
                  {summary.procurements.approved + summary.procurements.completed}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {summary.procurements.completed} completed by IT/GA
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Approved Spend
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">
                  {formatIDR(summary.procurements.approvedBudget)}
                </div>
                <div className="mt-1 text-xs text-slate-500">Total authorized procurement</div>
              </div>
            </div>

            {/* Recent System Audit Logs */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-blue-600" />
                  <span>Recent System Audit Trail</span>
                </h3>
                <span className="text-xs text-slate-500">Real-time compliance log</span>
              </div>
              <div className="divide-y divide-slate-100">
                {summary.recentLogs.map((log) => (
                  <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-800">{log.notes}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Actor: <span className="font-semibold">{log.actor.name}</span> (
                        {log.actor.role}) • Action:{' '}
                        <span className="font-mono text-blue-700">{log.action}</span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('id-ID')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: IT HELPDESK TICKETS */}
        {activeTab === 'tickets' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  value={ticketStatusFilter}
                  onChange={(e) => setTicketStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>

                <button
                  onClick={() => exportTicketsExcel(tickets)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Excel</span>
                </button>
                <button
                  onClick={() => exportTicketsPDF(tickets)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                >
                  <FileText className="w-4 h-4" />
                  <span>PDF</span>
                </button>
              </div>

              <button
                onClick={() => setShowTicketModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>New IT Ticket</span>
              </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Issue</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Requester</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {tickets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-blue-700">
                        {t.ticketCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500">{t.description}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getBadgeColor(
                            t.priority
                          )}`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getBadgeColor(
                            t.status
                          )}`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-medium text-slate-800">{t.requester.name}</div>
                        <div className="text-slate-500">{t.requester.department.name}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        {user.role === 'ADMIN' && t.status === 'OPEN' && (
                          <button
                            onClick={() => handleUpdateTicketStatus(t.id, 'IN_PROGRESS')}
                            className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-500"
                          >
                            Start Work
                          </button>
                        )}
                        {user.role === 'ADMIN' && t.status !== 'RESOLVED' && (
                          <button
                            onClick={() => handleUpdateTicketStatus(t.id, 'RESOLVED')}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500"
                          >
                            Resolve
                          </button>
                        )}
                        <button
                          onClick={() => openAuditModal('tickets', t.id, t.ticketCode)}
                          className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-100"
                        >
                          Logs
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: PROCUREMENT APPROVAL WORKFLOW */}
        {activeTab === 'procurements' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  value={procStatusFilter}
                  onChange={(e) => setProcStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>

                <button
                  onClick={() => exportProcurementsExcel(procurements)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Excel</span>
                </button>
                <button
                  onClick={() => exportProcurementsPDF(procurements)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                >
                  <FileText className="w-4 h-4" />
                  <span>PDF</span>
                </button>
              </div>

              <button
                onClick={() => setShowProcModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Request Procurement</span>
              </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Item & Justification</th>
                    <th className="py-3 px-4">Total Estimate</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Requester</th>
                    <th className="py-3 px-4 text-right">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {procurements.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-blue-700">
                        {p.requestCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {p.itemName} <span className="text-slate-500">(x{p.quantity})</span>
                        </div>
                        <div className="text-xs text-slate-500">{p.justification}</div>
                        {p.rejectionNote && (
                          <div className="text-xs text-red-600 mt-1">Note: {p.rejectionNote}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                        {formatIDR(p.estimatedPrice * p.quantity)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getBadgeColor(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-medium text-slate-800">{p.requester.name}</div>
                        <div className="text-slate-500">{p.requester.department.name}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        {user.role === 'MANAGER' && p.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleProcurementDecision(p.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => handleProcurementDecision(p.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-500"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        {user.role === 'ADMIN' && p.status === 'APPROVED' && (
                          <button
                            onClick={() => handleCompleteProcurement(p.id)}
                            className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-500"
                          >
                            Mark Completed
                          </button>
                        )}
                        <button
                          onClick={() => openAuditModal('procurements', p.id, p.requestCode)}
                          className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-100"
                        >
                          Logs
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* MODAL: NEW IT TICKET */}
      {showTicketModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-30">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">Create IT Helpdesk Ticket</h3>
              <button onClick={() => setShowTicketModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Issue Title</label>
                <input
                  required
                  placeholder="Contoh: Printer Divisi Finance Paper Jam"
                  value={newTicket.title}
                  onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={newTicket.category}
                    onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="HARDWARE">HARDWARE</option>
                    <option value="SOFTWARE">SOFTWARE</option>
                    <option value="NETWORK">NETWORK</option>
                    <option value="ACCESS">ACCESS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Priority</label>
                  <select
                    value={newTicket.priority}
                    onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Jelaskan detail kendala teknis yang dialami..."
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTicketModal(false)}
                  className="px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold"
                >
                  Submit Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NEW PROCUREMENT REQUEST */}
      {showProcModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-30">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">Request Item Procurement</h3>
              <button onClick={() => setShowProcModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateProcurement} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Item / License Name</label>
                <input
                  required
                  placeholder="Contoh: Lisensi Figma Professional 1 Tahun"
                  value={newProc.itemName}
                  onChange={(e) => setNewProc({ ...newProc, itemName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newProc.quantity}
                    onChange={(e) => setNewProc({ ...newProc, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit Price (IDR)</label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={newProc.estimatedPrice}
                    onChange={(e) =>
                      setNewProc({ ...newProc, estimatedPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Business Justification</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Jelaskan urgensi dan manfaat pengadaan untuk divisi..."
                  value={newProc.justification}
                  onChange={(e) => setNewProc({ ...newProc, justification: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProcModal(false)}
                  className="px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold"
                >
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AUDIT TRAIL TIMELINE */}
      {auditModalTitle && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-30">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>{auditModalTitle}</span>
              </h3>
              <button onClick={() => setAuditModalTitle(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono font-bold text-blue-700">{log.action}</span>
                    <span className="text-slate-400">
                      {new Date(log.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="text-sm text-slate-800">{log.notes}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    By {log.actor.name} ({log.actor.role})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;