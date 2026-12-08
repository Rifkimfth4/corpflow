import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('demo123', 10);

  const itDept = await prisma.department.upsert({
    where: { name: 'IT & Infrastructure' },
    update: {},
    create: { name: 'IT & Infrastructure' },
  });

  const opsDept = await prisma.department.upsert({
    where: { name: 'Operations & Design' },
    update: {},
    create: { name: 'Operations & Design' },
  });

  const staff = await prisma.user.upsert({
    where: { email: 'staff@corpflow.id' },
    update: {},
    create: {
      name: 'Budi Santoso',
      email: 'staff@corpflow.id',
      passwordHash,
      role: 'STAFF',
      departmentId: opsDept.id,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager@corpflow.id' },
    update: {},
    create: {
      name: 'Rina Wijaya',
      email: 'manager@corpflow.id',
      passwordHash,
      role: 'MANAGER',
      departmentId: opsDept.id,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@corpflow.id' },
    update: {},
    create: {
      name: 'Andi Pratama',
      email: 'admin@corpflow.id',
      passwordHash,
      role: 'ADMIN',
      departmentId: itDept.id,
    },
  });

  const sampleTicket = await prisma.ticket.upsert({
    where: { ticketCode: 'TCK-2026-001' },
    update: {},
    create: {
      ticketCode: 'TCK-2026-001',
      title: 'Koneksi VPN Kantor Terputus Berkala',
      description: 'Tidak bisa mengakses server staging internal sejak pukul 09.00 WIB.',
      category: 'NETWORK',
      priority: 'HIGH',
      status: 'OPEN',
      requesterId: staff.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      entityType: 'TICKET',
      entityId: sampleTicket.id,
      action: 'CREATED',
      notes: 'Tiket kendala jaringan dibuat oleh Budi Santoso (Staff)',
      actorId: staff.id,
    },
  });

  const sampleProc = await prisma.procurementRequest.upsert({
    where: { requestCode: 'PRC-2026-001' },
    update: {},
    create: {
      requestCode: 'PRC-2026-001',
      itemName: 'Monitor Eksternal 24 Inch IPS',
      quantity: 1,
      estimatedPrice: 1850000,
      justification: 'Kebutuhan tampilan ganda untuk pengujian antarmuka dashboard operasional.',
      status: 'PENDING',
      requesterId: staff.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      entityType: 'PROCUREMENT',
      entityId: sampleProc.id,
      action: 'SUBMITTED',
      notes: 'Pengajuan pengadaan barang diajukan oleh Budi Santoso (Menunggu persetujuan Manager)',
      actorId: staff.id,
    },
  });

  console.log('Seed data CorpFlow berhasil dibuat:', {
    staff: staff.email,
    manager: manager.email,
    admin: admin.email,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });