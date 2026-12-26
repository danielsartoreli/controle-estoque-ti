import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const adminName = process.env.ADMIN_NAME?.trim();
const adminUsername = process.env.ADMIN_USERNAME?.trim();
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminName || !adminUsername || !adminPassword || adminPassword.length < 12) {
  throw new Error('Set ADMIN_NAME, ADMIN_USERNAME, and an ADMIN_PASSWORD with at least 12 characters.');
}

const prisma = new PrismaClient();

try {
  const password = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { username: adminUsername },
    update: { nome: adminName, password, role: 'admin', ativo: true },
    create: { nome: adminName, username: adminUsername, password, role: 'admin' },
  });

  console.log('Administrator account provisioned.');
} finally {
  await prisma.$disconnect();
}
