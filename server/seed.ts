import { db } from './db';
import { users, roles, companySettings, contracts, clients, templates } from '@shared/schema';
import bcrypt from 'bcrypt';

async function seed() {
  console.log('🌱 Starting database seed...');

  // Clear existing data (in correct order due to foreign keys)
  console.log('Clearing existing data...');
  await db.delete(contracts);
  await db.delete(templates);
  await db.delete(clients);
  await db.delete(users);
  await db.delete(roles);
  await db.delete(companySettings);

  // Create roles
  console.log('Creating roles...');
  const [adminRole] = await db.insert(roles).values({
    name: 'Admin',
    permissions: {
      canManageSettings: true,
      canManageUsers: true,
      seeAllContracts: true,
    },
  }).returning();

  const [managerRole] = await db.insert(roles).values({
    name: 'Manager',
    permissions: {
      canManageSettings: true,
      canManageUsers: true,
      seeAllContracts: true,
    },
  }).returning();

  const [handlowiecRole] = await db.insert(roles).values({
    name: 'Handlowiec',
    permissions: {
      canManageSettings: false,
      canManageUsers: false,
      seeAllContracts: false,
    },
  }).returning();

  console.log('✅ Roles created:', { adminRole: adminRole.id, managerRole: managerRole.id, handlowiecRole: handlowiecRole.id });

  // Create users
  console.log('Creating users...');
  const adminPassword = await bcrypt.hash('admin123', 10);
  const [adminUser] = await db.insert(users).values({
    email: 'admin@serwis.pl',
    passwordHash: adminPassword,
    fullName: 'Administrator Serwisu',
    roleId: adminRole.id,
    isActive: true,
  }).returning();

  const managerPassword = await bcrypt.hash('klient123', 10);
  const [managerUser] = await db.insert(users).values({
    email: 'jan.kowalski@firma.pl',
    passwordHash: managerPassword,
    fullName: 'Jan Kowalski',
    roleId: managerRole.id,
    isActive: true,
  }).returning();

  console.log('✅ Users created:', { admin: adminUser.email, manager: managerUser.email });

  // Create company settings
  console.log('Creating company settings...');
  const [company] = await db.insert(companySettings).values({
    companyName: 'Moja Firma Sp. z o.o.',
    companyNip: '1234567890',
    companyRegon: '123456789',
    companyKrs: '0000123456',
    companyZip: '00-000',
    companyCity: 'Warszawa',
    companyStreet: 'ul. Przykładowa 123',
    companyBankAccount: '12 3456 7890 1234 5678 9012 3456',
    activeModules: {
      team: true,
      crm: true,
      planner: true,
    },
  }).returning();

  console.log('✅ Company settings created');

  console.log('\n🎉 Seed completed successfully!');
  console.log('\n📝 Test credentials:');
  console.log('Admin: admin@serwis.pl / admin123');
  console.log('Manager: jan.kowalski@firma.pl / klient123');
  
  process.exit(0);
}

seed().catch((error) => {
  console.error('❌ Seed failed:', error);
  process.exit(1);
});
