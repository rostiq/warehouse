import 'dotenv/config';
import type { LocationType, UserRole } from '@warehouse/shared';
import { hashPassword } from '../lib/crypto.js';
import { db } from './db.js';

async function ensureAdminUser() {
  const email = 'admin@warehouse.local';
  const existing = await db.orm.public.User.select(
    'id',
    'email',
    'name',
    'role',
    'isActive',
  )
    .where({ email })
    .first();

  if (existing) {
    return existing;
  }

  const role: UserRole = 'admin';
  return db.orm.public.User.select('id', 'email', 'name', 'role', 'isActive').create({
    email,
    name: 'Warehouse Admin',
    passwordHash: await hashPassword('Admin12345!'),
    role,
    isActive: true,
  });
}

async function ensureLocation(input: {
  code: string;
  name: string;
  type: LocationType;
  parentId: string | null;
}) {
  const existing = await db.orm.public.Location.select(
    'id',
    'code',
    'name',
    'type',
    'parentId',
  )
    .where({ code: input.code })
    .first();

  if (existing) {
    return existing;
  }

  return db.orm.public.Location.select(
    'id',
    'code',
    'name',
    'type',
    'parentId',
  ).create(input);
}

async function ensureItem(input: {
  sku: string;
  name: string;
  unit: string;
  quantity: number;
  locationId: string;
  parentItemId: string | null;
  createdById: string;
}) {
  const existing = await db.orm.public.Item.select(
    'id',
    'sku',
    'name',
    'unit',
    'quantity',
    'locationId',
    'parentItemId',
  )
    .where({ sku: input.sku })
    .first();

  if (existing) {
    return existing;
  }

  return db.orm.public.Item.select(
    'id',
    'sku',
    'name',
    'unit',
    'quantity',
    'locationId',
    'parentItemId',
  ).create(input);
}

async function seed(): Promise<void> {
  const admin = await ensureAdminUser();

  const warehouse = await ensureLocation({
    code: 'WH-01',
    name: 'Головний склад',
    type: 'warehouse',
    parentId: null,
  });

  const rack = await ensureLocation({
    code: 'RACK-A',
    name: 'Стелаж A',
    type: 'rack',
    parentId: warehouse.id,
  });

  const bin = await ensureLocation({
    code: 'BIN-A1',
    name: 'Комірка A1',
    type: 'bin',
    parentId: rack.id,
  });

  const pallet = await ensureItem({
    sku: 'PALLET-001',
    name: 'Палета #1',
    unit: 'pallet',
    quantity: 1,
    locationId: bin.id,
    parentItemId: null,
    createdById: admin.id,
  });

  const sensorBox = await ensureItem({
    sku: 'BOX-SENSORS-001',
    name: 'Коробка датчиків',
    unit: 'box',
    quantity: 10,
    locationId: bin.id,
    parentItemId: pallet.id,
    createdById: admin.id,
  });

  console.log('Seed completed:', {
    adminEmail: admin.email,
    locations: [warehouse.code, rack.code, bin.code],
    items: [
      { sku: pallet.sku, parentItemId: pallet.parentItemId },
      { sku: sensorBox.sku, parentItemId: sensorBox.parentItemId },
    ],
  });
}

async function main(): Promise<void> {
  try {
    await seed();
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
