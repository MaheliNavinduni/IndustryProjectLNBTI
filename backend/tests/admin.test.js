// System Administrator module
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { PASSWORD, app, prisma, request, resetDatabase, signIn } from './helpers.js';

let admin;
beforeAll(async () => {
  await resetDatabase();
  admin = await signIn('SYSTEM_ADMIN');
});
afterAll(() => prisma.$disconnect());

const person = {
  name: 'New Customer', email: 'New@Example.com', phone: '077 123 4567', dateOfBirth: '1995-05-05', ageConfirmed: true, password: 'Secret123',
};

describe('Registration and sign-in', () => {
  test('a customer can register and is signed in', async () => {
    const client = request.agent(app);
    const response = await client.post('/api/auth/register').send(person).expect(201);
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    const { body } = await client.get('/api/auth/me').expect(200);
    expect(body.data).toMatchObject({ email: 'new@example.com', role: 'CUSTOMER' });
    expect(JSON.stringify(body)).not.toMatch(/passwordHash/);
  });

  test('nobody can register as staff', async () => {
    await request(app).post('/api/auth/register').send({ ...person, email: 'x@example.com', role: 'SYSTEM_ADMIN', roleId: 5 }).expect(201);
    const user = await prisma.user.findUnique({ where: { email: 'x@example.com' }, include: { role: true } });
    expect(user.role.code).toBe('CUSTOMER');
  });

  test('people under 21 cannot register', async () => {
    const year = new Date().getFullYear() - 20;
    const { body } = await request(app).post('/api/auth/register')
      .send({ ...person, email: 'young@example.com', dateOfBirth: `${year}-01-01` }).expect(400);
    expect(body.error.details.dateOfBirth).toMatch(/21/);
  });

  test('five wrong passwords lock the account, and an administrator can unlock it', async () => {
    const { user } = await signIn('SALES_STAFF');
    const attempt = (password) => request(app).post('/api/auth/login').send({ email: user.email, password });
    for (let i = 0; i < 4; i += 1) await attempt('wrong').expect(401);
    await attempt('wrong').expect(423);
    await attempt(PASSWORD).expect(423);
    await admin.post(`/api/admin/users/${user.id}/unlock`).expect(200);
    await attempt(PASSWORD).expect(200);
  });

  test('signing out ends the session', async () => {
    const client = await signIn('SALES_STAFF');
    await client.get('/api/sales/dashboard').expect(200);
    await client.post('/api/auth/logout').expect(200);
    await client.get('/api/sales/dashboard').expect(401);
  });

  test('a staff session ends after 30 minutes without activity', async () => {
    const client = await signIn('SALES_STAFF');
    const back = (minutes) => prisma.session.updateMany({
      where: { userId: client.user.id }, data: { lastSeenAt: new Date(Date.now() - minutes * 60000) },
    });
    await back(29);
    await client.get('/api/sales/dashboard').expect(200);
    await back(31);
    const { body } = await client.get('/api/sales/dashboard').expect(401);
    expect(body.error.code).toBe('SESSION_EXPIRED');
  });

  test('asking for a password reset never reveals whether an email exists', async () => {
    const known = await request(app).post('/api/auth/forgot-password').send({ email: person.email }).expect(200);
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
    expect(known.body).toEqual(unknown.body);
  });

  test('a reset link works once and signs the user out everywhere', async () => {
    const { sha256 } = await import('../src/core/crypto.js');
    const client = await signIn('CUSTOMER');
    const token = 'a'.repeat(64);
    await prisma.passwordResetToken.create({
      data: { userId: client.user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60000) },
    });
    await request(app).post('/api/auth/reset-password').send({ token, password: 'Changed123' }).expect(200);
    await request(app).post('/api/auth/reset-password').send({ token, password: 'Changed456' }).expect(400);
    await client.get('/api/cart').expect(401);
    await request(app).post('/api/auth/login').send({ email: client.user.email, password: 'Changed123' }).expect(200);
  });
});

describe('Roles and permissions', () => {
  const PROTECTED = {
    '/api/admin/users': 'SYSTEM_ADMIN',
    '/api/admin/audit-logs': 'SYSTEM_ADMIN',
    '/api/admin/settings': 'SYSTEM_ADMIN',
    '/api/admin/backups': 'SYSTEM_ADMIN',
    '/api/inventory/stock': 'INVENTORY_MANAGER',
    '/api/inventory/suppliers': 'INVENTORY_MANAGER',
    '/api/sales/orders': 'SALES_STAFF',
    '/api/sales/payments': 'SALES_STAFF',
    '/api/business/dashboard': 'BUSINESS_MANAGER',
    '/api/business/imports': 'BUSINESS_MANAGER',
    '/api/business/predictions': 'BUSINESS_MANAGER',
    '/api/cart': 'CUSTOMER',
    '/api/orders': 'CUSTOMER',
  };

  test.each(['CUSTOMER', 'SALES_STAFF', 'INVENTORY_MANAGER', 'BUSINESS_MANAGER', 'SYSTEM_ADMIN'])(
    '%s can open only the APIs of that role', async (role) => {
      const client = await signIn(role);
      for (const [address, owner] of Object.entries(PROTECTED)) {
        const response = await client.get(address);
        expect([address, response.status]).toEqual([address, owner === role ? 200 : 403]);
      }
    },
  );

  test('guests are asked to sign in', async () => {
    for (const address of Object.keys(PROTECTED)) await request(app).get(address).expect(401);
  });

  test('a changed permission works immediately', async () => {
    const client = await signIn('SALES_STAFF');
    const { body } = await admin.get('/api/admin/roles').expect(200);
    const role = body.data.roles.find((row) => row.code === 'SALES_STAFF');
    const change = (permissions) => admin.put(`/api/admin/roles/${role.id}/permissions`).send({ permissions }).expect(200);
    await change(role.permissions.filter((code) => code !== 'orders.view'));
    await client.get('/api/sales/orders').expect(403);
    await change(role.permissions);
    await client.get('/api/sales/orders').expect(200);
  });

  test('the administrator role cannot lock itself out', async () => {
    const role = await prisma.role.findUnique({ where: { code: 'SYSTEM_ADMIN' } });
    await admin.put(`/api/admin/roles/${role.id}/permissions`).send({ permissions: ['audit.view'] }).expect(400);
  });
});

describe('Accounts', () => {
  test('a staff account can be created, suspended and activated', async () => {
    const { body } = await admin.post('/api/admin/users')
      .send({ name: 'New Staff', email: 'staff@example.com', phone: '0771234567', role: 'SALES_STAFF' }).expect(201);
    expect(body.data.role.code).toBe('SALES_STAFF');

    const client = await signIn('INVENTORY_MANAGER');
    await admin.put(`/api/admin/users/${client.user.id}/status`).send({ status: 'SUSPENDED' }).expect(400); // reason is missing
    await admin.put(`/api/admin/users/${client.user.id}/status`).send({ status: 'SUSPENDED', reason: 'Left the business' }).expect(200);
    await client.get('/api/inventory/stock').expect(401);
    await request(app).post('/api/auth/login').send({ email: client.user.email, password: PASSWORD }).expect(403);
    await admin.put(`/api/admin/users/${client.user.id}/status`).send({ status: 'ACTIVE' }).expect(200);
    await request(app).post('/api/auth/login').send({ email: client.user.email, password: PASSWORD }).expect(200);
  });

  test('administrators cannot suspend themselves', async () => {
    await admin.put(`/api/admin/users/${admin.user.id}/status`).send({ status: 'SUSPENDED', reason: 'Test' }).expect(400);
  });
});

describe('Settings and audit log', () => {
  test('changes are saved with old and new values', async () => {
    await admin.put('/api/admin/settings').send({ 'bank.bankName': 'Test Bank' }).expect(200);
    const { body } = await admin.get('/api/admin/audit-logs?action=SETTINGS_CHANGED').expect(200);
    expect(body.data[0].newValues).toEqual({ 'bank.bankName': 'Test Bank' });
    expect(body.data[0].user.id).toBe(admin.user.id);
  });

  test('unknown settings and the gateway secret cannot be changed here', async () => {
    await admin.put('/api/admin/settings').send({ 'vintpay.webhookSecret': 'hack' }).expect(400);
  });

  test('the gateway secret is stored encrypted and is never listed', async () => {
    const { body } = await admin.post('/api/admin/settings/vintpay-secret').expect(200);
    const row = await prisma.systemSetting.findUnique({ where: { key: 'vintpay.webhookSecret' } });
    expect(row.value).not.toContain(body.data.secret);
    const settings = await admin.get('/api/admin/settings').expect(200);
    const logs = await admin.get('/api/admin/audit-logs').expect(200);
    expect(JSON.stringify([settings.body, logs.body])).not.toContain(body.data.secret);
  });

  test('requests from another website are refused', async () => {
    await admin.put('/api/admin/settings').set('Origin', 'https://evil.example').send({ 'bank.bankName': 'X' }).expect(403);
  });

  test('a backup name cannot point outside the backup folder', async () => {
    await admin.get('/api/admin/backups/..%2F..%2F.env').expect(404);
  });
});
