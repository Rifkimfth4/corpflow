import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { authenticate, authorizeRoles, AuthRequest } from './middleware/auth';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'corpflow_super_secret_2026';

app.use(cors());
app.use(express.json());

// ==================== HEALTH & AUTH ====================

app.get('/api/health', (_req, res) => {
  res.json({ status: 'OK', service: 'CorpFlow API', timestamp: new Date().toISOString() });
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { department: true },
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Email atau kata sandi tidak valid.' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role, departmentId: user.departmentId },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department.name,
      },
    });
  } catch {
    res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
  }
});

app.post('/api/auth/demo-login', async (req, res) => {
  try {
    const { role } = req.body;
    const user = await prisma.user.findFirst({
      where: { role: String(role).toUpperCase() },
      include: { department: true },
    });

    if (!user) {
      return res.status(404).json({ message: 'Akun demo untuk peran tersebut tidak ditemukan.' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role, departmentId: user.departmentId },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department.name,
      },
    });
  } catch {
    res.status(500).json({ message: 'Gagal memproses login demo.' });
  }
});

// ==================== DASHBOARD SUMMARY ====================

app.get('/api/dashboard/summary', authenticate, async (req: AuthRequest, res) => {
  try {
    const isStaff = req.user?.role === 'STAFF';
    const ticketFilter = isStaff ? { requesterId: req.user?.userId } : {};
    const procFilter = isStaff ? { requesterId: req.user?.userId } : {};

    const [tickets, procurements, recentLogs] = await Promise.all([
      prisma.ticket.findMany({ where: ticketFilter }),
      prisma.procurementRequest.findMany({ where: procFilter }),
      prisma.auditLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { name: true, role: true } } },
      }),
    ]);

    const approvedBudget = procurements
      .filter((p) => p.status === 'APPROVED' || p.status === 'COMPLETED')
      .reduce((sum, item) => sum + item.estimatedPrice * item.quantity, 0);

    res.json({
      tickets: {
        total: tickets.length,
        open: tickets.filter((t) => t.status === 'OPEN').length,
        inProgress: tickets.filter((t) => t.status === 'IN_PROGRESS').length,
        resolved: tickets.filter((t) => t.status === 'RESOLVED').length,
      },
      procurements: {
        total: procurements.length,
        pending: procurements.filter((p) => p.status === 'PENDING').length,
        approved: procurements.filter((p) => p.status === 'APPROVED').length,
        completed: procurements.filter((p) => p.status === 'COMPLETED').length,
        rejected: procurements.filter((p) => p.status === 'REJECTED').length,
        approvedBudget,
      },
      recentLogs,
    });
  } catch {
    res.status(500).json({ message: 'Gagal memuat ringkasan dashboard.' });
  }
});

// ==================== IT HELPDESK TICKETS ====================

app.get('/api/tickets', authenticate, async (req: AuthRequest, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const priority = typeof req.query.priority === 'string' ? req.query.priority : undefined;

    const whereClause: Record<string, unknown> = {};
    if (req.user?.role === 'STAFF') {
      whereClause.requesterId = req.user.userId;
    }
    if (status && status !== 'ALL') whereClause.status = status;
    if (priority && priority !== 'ALL') whereClause.priority = priority;

    const tickets = await prisma.ticket.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        requester: { select: { name: true, email: true, department: { select: { name: true } } } },
        assignee: { select: { name: true } },
      },
    });

    res.json(tickets);
  } catch {
    res.status(500).json({ message: 'Gagal mengambil daftar tiket.' });
  }
});

app.post('/api/tickets', authenticate, async (req: AuthRequest, res) => {
  try {
    const { title, description, category, priority } = req.body;
    if (!title || !description || !category) {
      return res.status(400).json({ message: 'Judul, deskripsi, dan kategori wajib diisi.' });
    }

    const count = await prisma.ticket.count();
    const ticketCode = `TCK-2026-${String(count + 1).padStart(3, '0')}`;

    const ticket = await prisma.ticket.create({
      data: {
        ticketCode,
        title,
        description,
        category: String(category).toUpperCase(),
        priority: priority ? String(priority).toUpperCase() : 'MEDIUM',
        status: 'OPEN',
        requesterId: req.user!.userId,
      },
      include: {
        requester: { select: { name: true, email: true, department: { select: { name: true } } } },
      },
    });

    await prisma.auditLog.create({
      data: {
        entityType: 'TICKET',
        entityId: ticket.id,
        action: 'CREATED',
        notes: `Tiket ${ticketCode} dibuat dengan prioritas ${ticket.priority}`,
        actorId: req.user!.userId,
      },
    });

    res.status(201).json(ticket);
  } catch {
    res.status(500).json({ message: 'Gagal membuat tiket baru.' });
  }
});

app.patch(
  '/api/tickets/:id/status',
  authenticate,
  authorizeRoles('ADMIN'),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { status, notes } = req.body;
      const normalizedStatus = String(status).toUpperCase();

      if (!['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(normalizedStatus)) {
        return res.status(400).json({ message: 'Status tiket tidak valid.' });
      }

      const updated = await prisma.ticket.update({
        where: { id },
        data: {
          status: normalizedStatus,
          assigneeId: req.user!.userId,
          resolvedAt: normalizedStatus === 'RESOLVED' ? new Date() : null,
        },
        include: {
          requester: { select: { name: true, department: { select: { name: true } } } },
          assignee: { select: { name: true } },
        },
      });

      await prisma.auditLog.create({
        data: {
          entityType: 'TICKET',
          entityId: updated.id,
          action: `STATUS_${normalizedStatus}`,
          notes: notes || `Status tiket diubah menjadi ${normalizedStatus}`,
          actorId: req.user!.userId,
        },
      });

      res.json(updated);
    } catch {
      res.status(500).json({ message: 'Gagal memperbarui status tiket.' });
    }
  }
);

app.get('/api/tickets/:id/logs', authenticate, async (req, res) => {
  try {
    const id = String(req.params.id);
    const logs = await prisma.auditLog.findMany({
      where: { entityType: 'TICKET', entityId: id },
      orderBy: { createdAt: 'asc' },
      include: { actor: { select: { name: true, role: true } } },
    });
    res.json(logs);
  } catch {
    res.status(500).json({ message: 'Gagal memuat riwayat tiket.' });
  }
});

// ==================== PROCUREMENT APPROVAL WORKFLOW ====================

app.get('/api/procurements', authenticate, async (req: AuthRequest, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const whereClause: Record<string, unknown> = {};

    if (req.user?.role === 'STAFF') {
      whereClause.requesterId = req.user.userId;
    } else if (req.user?.role === 'MANAGER') {
      whereClause.requester = { departmentId: req.user.departmentId };
    }

    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    const requests = await prisma.procurementRequest.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        requester: { select: { name: true, email: true, department: { select: { name: true } } } },
        approvedBy: { select: { name: true } },
      },
    });

    res.json(requests);
  } catch {
    res.status(500).json({ message: 'Gagal mengambil data pengajuan pengadaan.' });
  }
});

app.post('/api/procurements', authenticate, async (req: AuthRequest, res) => {
  try {
    const { itemName, quantity, estimatedPrice, justification } = req.body;
    if (!itemName || !quantity || !estimatedPrice || !justification) {
      return res.status(400).json({ message: 'Semua kolom pengajuan pengadaan wajib diisi.' });
    }

    const count = await prisma.procurementRequest.count();
    const requestCode = `PRC-2026-${String(count + 1).padStart(3, '0')}`;

    const created = await prisma.procurementRequest.create({
      data: {
        requestCode,
        itemName,
        quantity: Number(quantity),
        estimatedPrice: Number(estimatedPrice),
        justification,
        status: 'PENDING',
        requesterId: req.user!.userId,
      },
      include: {
        requester: { select: { name: true, department: { select: { name: true } } } },
      },
    });

    await prisma.auditLog.create({
      data: {
        entityType: 'PROCUREMENT',
        entityId: created.id,
        action: 'SUBMITTED',
        notes: `Pengajuan ${requestCode} (${created.itemName} x${created.quantity}) menunggu persetujuan Manager`,
        actorId: req.user!.userId,
      },
    });

    res.status(201).json(created);
  } catch {
    res.status(500).json({ message: 'Gagal membuat pengajuan pengadaan.' });
  }
});

app.patch(
  '/api/procurements/:id/decision',
  authenticate,
  authorizeRoles('MANAGER'),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { decision, notes } = req.body;
      const normalizedDecision = String(decision).toUpperCase();

      if (!['APPROVED', 'REJECTED'].includes(normalizedDecision)) {
        return res.status(400).json({ message: 'Keputusan harus APPROVED atau REJECTED.' });
      }

      const existing = await prisma.procurementRequest.findUnique({ where: { id } });
      if (!existing || existing.status !== 'PENDING') {
        return res.status(400).json({ message: 'Hanya pengajuan berstatus PENDING yang dapat diputuskan.' });
      }

      const updated = await prisma.procurementRequest.update({
        where: { id },
        data: {
          status: normalizedDecision,
          approvedById: req.user!.userId,
          rejectionNote: normalizedDecision === 'REJECTED' ? notes || 'Ditolak oleh Manager' : null,
        },
        include: {
          requester: { select: { name: true, department: { select: { name: true } } } },
          approvedBy: { select: { name: true } },
        },
      });

      await prisma.auditLog.create({
        data: {
          entityType: 'PROCUREMENT',
          entityId: updated.id,
          action: normalizedDecision,
          notes:
            notes ||
            (normalizedDecision === 'APPROVED'
              ? 'Disetujui oleh Manager, diteruskan ke Admin IT/GA'
              : 'Pengajuan ditolak oleh Manager'),
          actorId: req.user!.userId,
        },
      });

      res.json(updated);
    } catch {
      res.status(500).json({ message: 'Gagal memproses persetujuan pengadaan.' });
    }
  }
);

app.patch(
  '/api/procurements/:id/complete',
  authenticate,
  authorizeRoles('ADMIN'),
  async (req: AuthRequest, res) => {
    try {
      const id = String(req.params.id);
      const { notes } = req.body;

      const existing = await prisma.procurementRequest.findUnique({ where: { id } });
      if (!existing || existing.status !== 'APPROVED') {
        return res.status(400).json({
          message: 'Pengadaan hanya dapat diselesaikan setelah berstatus APPROVED oleh Manager.',
        });
      }

      const updated = await prisma.procurementRequest.update({
        where: { id },
        data: { status: 'COMPLETED' },
        include: {
          requester: { select: { name: true, department: { select: { name: true } } } },
          approvedBy: { select: { name: true } },
        },
      });

      await prisma.auditLog.create({
        data: {
          entityType: 'PROCUREMENT',
          entityId: updated.id,
          action: 'COMPLETED',
          notes: notes || 'Barang/lisensi telah dibeli dan diserahkan oleh Admin IT/GA',
          actorId: req.user!.userId,
        },
      });

      res.json(updated);
    } catch {
      res.status(500).json({ message: 'Gagal menyelesaikan pengadaan.' });
    }
  }
);

app.get('/api/procurements/:id/logs', authenticate, async (req, res) => {
  try {
    const id = String(req.params.id);
    const logs = await prisma.auditLog.findMany({
      where: { entityType: 'PROCUREMENT', entityId: id },
      orderBy: { createdAt: 'asc' },
      include: { actor: { select: { name: true, role: true } } },
    });
    res.json(logs);
  } catch {
    res.status(500).json({ message: 'Gagal memuat riwayat pengadaan.' });
  }
});

app.listen(PORT, () => {
  console.log(`CorpFlow Backend berjalan di http://localhost:${PORT}`);
});