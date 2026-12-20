import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-16-chars';
process.env.BOOTSTRAP_SETUP_KEY = 'one-time-bootstrap-secret';

const { default: app } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { Student } = await import('../src/models/Student.js');
const { normalizeToUtcDay, formatDateKey } = await import('../src/utils/date.js');
const { extractDbNameFromUri, DEFAULT_DB_NAME } = await import('../src/config/db.js');

const origFindById = User.findById;
const origFindOne = User.findOne;
const origCreate = User.create;
const origCount = User.countDocuments;
const origStudentFindById = Student.findById;
const origStudentFindOne = Student.findOne;
const origStudentCreate = Student.create;

const TEST_PW_HASH = await bcrypt.hash('Password123', 4);

function makeFakeUser({
  id,
  name,
  email,
  role,
  status = 'approved',
  isApproved = true,
  isActive = true,
  passwordHash = TEST_PW_HASH,
}) {
  const objId = new mongoose.Types.ObjectId(id);
  return {
    _id: objId,
    id: objId.toString(),
    name,
    email,
    role,
    status,
    isApproved,
    isActive,
    passwordHash,
    studentProfile: null,
    createdBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    toSafeObject() {
      return {
        id: objId.toString(),
        name: this.name,
        email: this.email,
        role: this.role,
        status: this.status,
        isApproved: this.isApproved,
        studentProfile: this.studentProfile,
        createdBy: this.createdBy,
        isActive: this.isActive,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
      };
    },
    async save() {
      return this;
    },
  };
}

function signTestToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function mockQuery(result) {
  const chain = {
    select() { return chain; },
    populate() { return chain; },
    sort() { return chain; },
    skip() { return chain; },
    limit() { return chain; },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return chain;
}

const SUPERADMIN_ID = '507f1f77bcf86cd799439001';
const ADMIN_ID = '507f1f77bcf86cd799439002';
const PENDING_ADMIN_ID = '507f1f77bcf86cd799439005';
const STUDENT_USER_ID = '507f1f77bcf86cd799439003';
const INACTIVE_ADMIN_ID = '507f1f77bcf86cd799439004';

const superadminUser = makeFakeUser({
  id: SUPERADMIN_ID,
  name: 'Root Superadmin',
  email: 'superadmin@test.edu',
  role: 'superadmin',
});
const approvedAdmin = makeFakeUser({
  id: ADMIN_ID,
  name: 'Approved Admin',
  email: 'admin@test.edu',
  role: 'admin',
  status: 'approved',
  isApproved: true,
});
const pendingAdmin = makeFakeUser({
  id: PENDING_ADMIN_ID,
  name: 'Pending Teacher',
  email: 'pending@test.edu',
  role: 'admin',
  status: 'pending',
  isApproved: false,
});
const studentUser = makeFakeUser({
  id: STUDENT_USER_ID,
  name: 'Demo Student',
  email: 'student@test.edu',
  role: 'student',
});
const inactiveAdmin = makeFakeUser({
  id: INACTIVE_ADMIN_ID,
  name: 'Disabled Admin',
  email: 'disabled@test.edu',
  role: 'admin',
  isActive: false,
});

const usersById = new Map([
  [SUPERADMIN_ID, superadminUser],
  [ADMIN_ID, approvedAdmin],
  [PENDING_ADMIN_ID, pendingAdmin],
  [STUDENT_USER_ID, studentUser],
  [INACTIVE_ADMIN_ID, inactiveAdmin],
]);

const usersByEmail = new Map([
  [superadminUser.email, superadminUser],
  [approvedAdmin.email, approvedAdmin],
  [pendingAdmin.email, pendingAdmin],
  [studentUser.email, studentUser],
  [inactiveAdmin.email, inactiveAdmin],
]);

afterEach(() => {
  User.findById = origFindById;
  User.findOne = origFindOne;
  User.create = origCreate;
  User.countDocuments = origCount;
  Student.findById = origStudentFindById;
  Student.findOne = origStudentFindOne;
  Student.create = origStudentCreate;
  // Reset mutable test fixture fields
  pendingAdmin.status = 'pending';
  pendingAdmin.isApproved = false;
});

function stubUsers() {
  User.findById = (id) => mockQuery(usersById.get(id?.toString()) || null);
  User.findOne = (filter) => mockQuery(usersByEmail.get(filter?.email) || null);
}

describe('Public Self-Service Registration', () => {
  it('POST /api/auth/register/student is public, ignores body role, creates role="student" and returns 201 + token', async () => {
    User.findOne = () => mockQuery(null);
    Student.findOne = () => mockQuery(null);

    let capturedPayload = null;
    const createdStudentUser = makeFakeUser({
      id: '507f1f77bcf86cd799439088',
      name: 'Self Registered Student',
      email: 'self.student@test.edu',
      role: 'student',
      status: 'approved',
      isApproved: true,
    });
    const createdProfile = {
      _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439089'),
      rollNumber: '777001',
      registrationNumber: '1509777001',
      fullName: 'Self Registered Student',
      email: 'self.student@test.edu',
      user: null,
      async save() { return this; },
    };

    Student.create = async () => createdProfile;
    User.create = async (payload) => {
      capturedPayload = payload;
      return createdStudentUser;
    };
    User.findById = () => mockQuery(createdStudentUser);

    const res = await request(app).post('/api/auth/register/student').send({
      name: 'Self Registered Student',
      email: 'self.student@test.edu',
      password: 'Password123',
      role: 'superadmin', // Attempt privilege escalation — MUST be ignored
      rollNumber: '777001',
      registrationNumber: '1509777001',
      department: 'CST',
      semester: 6,
      session: '2022-23',
    });

    assert.equal(res.status, 201);
    assert.equal(capturedPayload.role, 'student');
    assert.equal(res.body.data.user.role, 'student');
    assert.equal(res.body.data.user.isApproved, true);
    assert.ok(res.body.data.token);
  });

  it('POST /api/auth/register/admin is public, ignores body role, creates pending admin (isApproved: false) without token', async () => {
    User.findOne = () => mockQuery(null);

    let capturedPayload = null;
    User.create = async (payload) => {
      capturedPayload = payload;
      return makeFakeUser({
        id: '507f1f77bcf86cd799439099',
        name: payload.name,
        email: payload.email,
        role: payload.role,
        status: payload.status,
        isApproved: payload.isApproved,
      });
    };

    const res = await request(app).post('/api/auth/register/admin').send({
      name: 'Teacher Applicant',
      email: 'teacher@test.edu',
      password: 'StrongPassword123',
      role: 'superadmin', // Attempt privilege escalation — MUST be ignored
    });

    assert.equal(res.status, 201);
    assert.equal(capturedPayload.role, 'admin');
    assert.equal(capturedPayload.status, 'pending');
    assert.equal(capturedPayload.isApproved, false);
    assert.equal(res.body.data.user.role, 'admin');
    assert.equal(res.body.data.user.status, 'pending');
    assert.equal(res.body.data.user.isApproved, false);
    assert.equal(res.body.data.token, undefined);
  });
});

describe('Separate Login Routes & Approval Enforcement', () => {
  it('POST /api/auth/login succeeds for approved student and approved admin', async () => {
    stubUsers();

    for (const email of ['student@test.edu', 'admin@test.edu']) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'Password123' });
      assert.equal(res.status, 200, `${email} should log in via /api/auth/login`);
      assert.ok(res.body.data.token);
    }
  });

  it('POST /api/auth/login blocks pending admin (403) and blocks superadmin (403)', async () => {
    stubUsers();

    const pendingRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pending@test.edu', password: 'Password123' });
    assert.equal(pendingRes.status, 403);
    assert.match(pendingRes.body.message, /pending/i);

    const superRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'superadmin@test.edu', password: 'Password123' });
    assert.equal(superRes.status, 403);
    assert.match(superRes.body.message, /superadmin login/i);
  });

  it('POST /api/auth/superadmin/login returns 403 for student/admin and 200 for superadmin', async () => {
    stubUsers();

    const studentRes = await request(app)
      .post('/api/auth/superadmin/login')
      .send({ email: 'student@test.edu', password: 'Password123' });
    assert.equal(studentRes.status, 403);

    const adminRes = await request(app)
      .post('/api/auth/superadmin/login')
      .send({ email: 'admin@test.edu', password: 'Password123' });
    assert.equal(adminRes.status, 403);

    const okRes = await request(app)
      .post('/api/auth/superadmin/login')
      .send({ email: 'superadmin@test.edu', password: 'Password123' });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.data.user.role, 'superadmin');
    assert.ok(okRes.body.data.token);
  });

  it('Pending admin token is blocked by auth middleware (403) on protected routes', async () => {
    stubUsers();
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${signTestToken(pendingAdmin)}`);
    assert.equal(res.status, 403);
    assert.match(res.body.message, /pending/i);
  });
});

describe('Superadmin Governance Routes (401, 403, 200)', () => {
  it('All /api/users routes return 401 when unauthenticated', async () => {
    for (const [method, url] of [
      ['get', '/api/users'],
      ['patch', `/api/users/${PENDING_ADMIN_ID}/approve`],
      ['patch', `/api/users/${ADMIN_ID}/role`],
      ['patch', `/api/users/${ADMIN_ID}/status`],
      ['delete', `/api/users/${ADMIN_ID}`],
    ]) {
      const res = await request(app)[method](url);
      assert.equal(res.status, 401, `${method.toUpperCase()} ${url} should return 401`);
    }
  });

  it('admin and student get 403 on all /api/users governance endpoints including /approve', async () => {
    stubUsers();
    for (const actor of [approvedAdmin, studentUser]) {
      const token = signTestToken(actor);
      for (const [method, url, body] of [
        ['get', '/api/users', null],
        ['patch', `/api/users/${PENDING_ADMIN_ID}/approve`, { isApproved: true }],
        ['patch', `/api/users/${ADMIN_ID}/role`, { role: 'superadmin' }],
        ['patch', `/api/users/${ADMIN_ID}/status`, { isActive: false }],
        ['delete', `/api/users/${ADMIN_ID}`, null],
      ]) {
        const req = request(app)[method](url).set('Authorization', `Bearer ${token}`);
        if (body) req.send(body);
        const res = await req;
        assert.equal(res.status, 403, `${actor.role} ${method.toUpperCase()} ${url} must be 403`);
      }
    }
  });

  it('superadmin can approve a pending admin via PATCH /api/users/:id/approve', async () => {
    stubUsers();
    const res = await request(app)
      .patch(`/api/users/${PENDING_ADMIN_ID}/approve`)
      .set('Authorization', `Bearer ${signTestToken(superadminUser)}`)
      .send({ isApproved: true });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.isApproved, true);
    assert.equal(res.body.data.user.status, 'approved');
  });

  it('normalizeToUtcDay normalizes ISO dates to UTC midnight', () => {
    const d = normalizeToUtcDay('2026-12-19T18:45:00+06:00');
    assert.equal(d.toISOString(), '2026-12-19T00:00:00.000Z');
    assert.equal(formatDateKey(d), '2026-12-19');
  });

  it('extractDbNameFromUri detects missing database names and defaults to management', () => {
    assert.equal(DEFAULT_DB_NAME, 'management');
    assert.equal(
      extractDbNameFromUri(
        'mongodb://user:pass@h1:27017,h2:27017/?ssl=true&replicaSet=rs0&authSource=admin'
      ),
      ''
    );
    assert.equal(
      extractDbNameFromUri(
        'mongodb://user:pass@h1:27017,h2:27017/custom_db?ssl=true&authSource=admin'
      ),
      'custom_db'
    );
    assert.equal(extractDbNameFromUri('mongodb+srv://user:pass@cluster.mongodb.net'), '');
    assert.equal(extractDbNameFromUri('mongodb+srv://user:pass@cluster.mongodb.net/sms_prod'), 'sms_prod');
  });
});
