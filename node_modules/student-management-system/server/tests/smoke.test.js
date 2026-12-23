import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-16-chars';

const { default: app } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { Student } = await import('../src/models/Student.js');
const { normalizeToUtcDay, formatDateKey } = await import('../src/utils/date.js');
const { extractDbNameFromUri, DEFAULT_DB_NAME } = await import('../src/config/db.js');

const origFindById = User.findById;
const origFindOne = User.findOne;
const origCreate = User.create;
const origStudentFindById = Student.findById;
const origStudentFindOne = Student.findOne;
const origStudentCreate = Student.create;

const TEST_PW_HASH = await bcrypt.hash('Password123', 4);

function makeFakeUser({
  id,
  name,
  email,
  role,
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

const ADMIN_ID = '507f1f77bcf86cd799439002';
const STUDENT_USER_ID = '507f1f77bcf86cd799439003';
const INACTIVE_ADMIN_ID = '507f1f77bcf86cd799439004';

const adminUser = makeFakeUser({
  id: ADMIN_ID,
  name: 'Academic Admin',
  email: 'admin@test.edu',
  role: 'admin',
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
  [ADMIN_ID, adminUser],
  [STUDENT_USER_ID, studentUser],
  [INACTIVE_ADMIN_ID, inactiveAdmin],
]);

const usersByEmail = new Map([
  [adminUser.email, adminUser],
  [studentUser.email, studentUser],
  [inactiveAdmin.email, inactiveAdmin],
]);

afterEach(() => {
  User.findById = origFindById;
  User.findOne = origFindOne;
  User.create = origCreate;
  Student.findById = origStudentFindById;
  Student.findOne = origStudentFindOne;
  Student.create = origStudentCreate;
});

function stubUsers() {
  User.findById = (id) => mockQuery(usersById.get(id?.toString()) || null);
  User.findOne = (filter) => mockQuery(usersByEmail.get(filter?.email) || null);
}

describe('Removed Superadmin Endpoints', () => {
  it('Removed superadmin & governance endpoints return 404', async () => {
    for (const [method, url] of [
      ['post', '/api/auth/superadmin/login'],
      ['post', '/api/auth/bootstrap/superadmin'],
      ['get', '/api/users'],
      ['patch', `/api/users/${ADMIN_ID}/approve`],
      ['patch', `/api/users/${ADMIN_ID}/role`],
      ['patch', `/api/users/${ADMIN_ID}/status`],
      ['delete', `/api/users/${ADMIN_ID}`],
    ]) {
      const res = await request(app)[method](url);
      assert.equal(res.status, 404, `${method.toUpperCase()} ${url} should return 404`);
    }
  });
});

describe('Public Self-Service Registration (Admin & Student Only)', () => {
  it('POST /api/auth/register/student ignores body role, creates role="student" and returns 201 + token', async () => {
    User.findOne = () => mockQuery(null);
    Student.findOne = () => mockQuery(null);

    let capturedPayload = null;
    const createdStudentUser = makeFakeUser({
      id: '507f1f77bcf86cd799439088',
      name: 'Self Registered Student',
      email: 'self.student@test.edu',
      role: 'student',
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
      role: 'admin', // Must be ignored
      rollNumber: '777001',
      registrationNumber: '1509777001',
      department: 'CST',
      semester: 6,
      session: '2022-23',
    });

    assert.equal(res.status, 201);
    assert.equal(capturedPayload.role, 'student');
    assert.equal(res.body.data.user.role, 'student');
    assert.ok(res.body.data.token);
  });

  it('POST /api/auth/register/admin ignores body role, creates active role="admin" and returns 201 + token', async () => {
    User.findOne = () => mockQuery(null);

    let capturedPayload = null;
    User.create = async (payload) => {
      capturedPayload = payload;
      return makeFakeUser({
        id: '507f1f77bcf86cd799439099',
        name: payload.name,
        email: payload.email,
        role: payload.role,
      });
    };

    const res = await request(app).post('/api/auth/register/admin').send({
      name: 'Teacher Admin',
      email: 'teacher@test.edu',
      password: 'StrongPassword123',
      role: 'superadmin', // Must be ignored
    });

    assert.equal(res.status, 201);
    assert.equal(capturedPayload.role, 'admin');
    assert.equal(res.body.data.user.role, 'admin');
    assert.equal(res.body.data.user.isActive, true);
    assert.ok(res.body.data.token);
  });
});

describe('Login & 2-Role RBAC Boundaries', () => {
  it('POST /api/auth/login succeeds for student and admin and blocks deactivated users (403)', async () => {
    stubUsers();

    for (const email of ['student@test.edu', 'admin@test.edu']) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'Password123' });
      assert.equal(res.status, 200, `${email} should log in`);
      assert.ok(res.body.data.token);
    }

    const disabledRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'disabled@test.edu', password: 'Password123' });
    assert.equal(disabledRes.status, 403);
    assert.match(disabledRes.body.message, /deactivated/i);
  });

  it('Protected routes return 401 without token and 403 for student on admin endpoints', async () => {
    stubUsers();
    const studentToken = signTestToken(studentUser);

    for (const [method, url, body] of [
      ['get', '/api/dashboard/summary', null],
      ['get', '/api/students', null],
      ['post', '/api/students', {}],
      ['post', '/api/courses', {}],
      ['post', '/api/enrollments', {}],
      ['post', '/api/attendance/bulk', {}],
    ]) {
      const unauth = await request(app)[method](url);
      assert.equal(unauth.status, 401, `Unauth ${method.toUpperCase()} ${url} must be 401`);

      const req = request(app)[method](url).set('Authorization', `Bearer ${studentToken}`);
      if (body) req.send(body);
      const forbidden = await req;
      assert.equal(forbidden.status, 403, `Student ${method.toUpperCase()} ${url} must be 403`);
    }
  });

  it('Deactivated user token is rejected by auth middleware (403)', async () => {
    stubUsers();
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${signTestToken(inactiveAdmin)}`);
    assert.equal(res.status, 403);
    assert.match(res.body.message, /deactivated/i);
  });
});

describe('Utilities & Default Database Name', () => {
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
