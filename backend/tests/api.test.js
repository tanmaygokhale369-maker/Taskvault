import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.JWT_SECRET = 'test_jwt_secret_for_automated_suite';
process.env.NODE_ENV = 'test';

import app from '../src/app.js';
import User from '../src/models/User.js';
import Task from '../src/models/Task.js';

let mongoServer;

before(async () => {
  if (process.env.TEST_MONGODB_URI) {
    await mongoose.connect(process.env.TEST_MONGODB_URI);
  } else {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await User.deleteMany({});
  await Task.deleteMany({});
});

async function registerUser(overrides = {}) {
  const payload = {
    name: 'Alice Tester',
    email: 'alice@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { res, token: res.body.token, user: res.body.user };
}

describe('Personal To-Do App API', () => {
  describe('Authentication & Accounts', () => {
    it('registers a user, returns token, prevents duplicates, logs in, and logs out', async () => {
      const { res, token, user } = await registerUser();
      assert.equal(res.status, 201);
      assert.ok(token);
      assert.equal(user.email, 'alice@example.com');
      assert.equal(user.password, undefined);

      // Duplicate email rejected
      const dup = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'alice@example.com',
        password: 'password123',
      });
      assert.equal(dup.status, 409);

      // Wrong password rejected
      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'wrongpassword',
      });
      assert.equal(badLogin.status, 401);

      // Valid login
      const goodLogin = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'password123',
      });
      assert.equal(goodLogin.status, 200);
      assert.ok(goodLogin.body.token);

      // Me endpoint
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${goodLogin.body.token}`);
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.user.email, 'alice@example.com');

      // Logout
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${goodLogin.body.token}`);
      assert.equal(logoutRes.status, 200);
    });

    it('rejects unauthenticated access to protected routes', async () => {
      const res = await request(app).get('/api/tasks');
      assert.equal(res.status, 401);
    });
  });

  describe('Task CRUD, Overview, Search & Filters', () => {
    it('creates, views, edits, completes, reopens, filters, and deletes tasks', async () => {
      const { token } = await registerUser();

      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const create1 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Overdue report',
          description: 'Finish Q4 report',
          priority: 'high',
          dueDate: pastDate,
        });
      assert.equal(create1.status, 201);

      const create2 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Upcoming call',
          description: 'Sync with mentor',
          priority: 'low',
          dueDate: futureDate,
        });
      assert.equal(create2.status, 201);

      // Overview check: 2 total, 2 pending, 1 overdue, 1 upcoming, 0 completed
      const listRes = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.tasks.length, 2);
      assert.deepEqual(listRes.body.overview, {
        total: 2,
        pending: 2,
        completed: 0,
        overdue: 1,
        upcoming: 1,
      });

      // Filter overdue
      const overdueRes = await request(app)
        .get('/api/tasks?status=overdue')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(overdueRes.body.tasks.length, 1);
      assert.equal(overdueRes.body.tasks[0].title, 'Overdue report');

      // Filter upcoming + search
      const searchRes = await request(app)
        .get('/api/tasks?status=upcoming&search=mentor')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(searchRes.body.tasks.length, 1);
      assert.equal(searchRes.body.tasks[0].title, 'Upcoming call');

      // Edit task
      const taskId = create1.body.task._id;
      const editRes = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Overdue report updated', priority: 'medium' });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.body.task.title, 'Overdue report updated');
      assert.equal(editRes.body.task.priority, 'medium');

      // Complete task
      const completeRes = await request(app)
        .patch(`/api/tasks/${taskId}/toggle`)
        .set('Authorization', `Bearer ${token}`);
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.body.task.completed, true);

      // Reopen task
      const reopenRes = await request(app)
        .patch(`/api/tasks/${taskId}/toggle`)
        .set('Authorization', `Bearer ${token}`);
      assert.equal(reopenRes.status, 200);
      assert.equal(reopenRes.body.task.completed, false);

      // Delete task
      const delRes = await request(app)
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`);
      assert.equal(delRes.status, 200);

      const afterDel = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`);
      assert.equal(afterDel.status, 404);
    });
  });

  describe('User Privacy Isolation (Backend Enforcement)', () => {
    it('prevents User B from viewing, editing, completing, or deleting User A tasks', async () => {
      const alice = await registerUser({ email: 'alice@example.com' });
      const bob = await registerUser({ name: 'Bob Privacy', email: 'bob@example.com' });

      const futureDate = new Date(Date.now() + 3600_000).toISOString();
      const aliceCreate = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          title: 'Alice secret task',
          description: 'Private details',
          priority: 'high',
          dueDate: futureDate,
        });
      const aliceTaskId = aliceCreate.body.task._id;

      // Bob tries to spoof user ID in body when creating his own task
      const bobSpoof = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${bob.token}`)
        .send({
          user: alice.user._id,
          title: 'Bob task',
          priority: 'low',
          dueDate: futureDate,
        });
      assert.equal(bobSpoof.status, 201);
      assert.equal(bobSpoof.body.task.user, bob.user._id);

      // Bob's list only contains Bob's task
      const bobList = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${bob.token}`);
      assert.equal(bobList.body.tasks.length, 1);
      assert.equal(bobList.body.tasks[0].title, 'Bob task');

      // Bob cannot view Alice's task by ID
      const bobGet = await request(app)
        .get(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${bob.token}`);
      assert.equal(bobGet.status, 404);

      // Bob cannot edit Alice's task
      const bobEdit = await request(app)
        .put(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ title: 'Hacked by Bob' });
      assert.equal(bobEdit.status, 404);

      // Bob cannot complete Alice's task
      const bobToggle = await request(app)
        .patch(`/api/tasks/${aliceTaskId}/toggle`)
        .set('Authorization', `Bearer ${bob.token}`);
      assert.equal(bobToggle.status, 404);

      // Bob cannot delete Alice's task
      const bobDelete = await request(app)
        .delete(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${bob.token}`);
      assert.equal(bobDelete.status, 404);

      // Verify Alice's task is completely untouched
      const aliceCheck = await request(app)
        .get(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${alice.token}`);
      assert.equal(aliceCheck.status, 200);
      assert.equal(aliceCheck.body.task.title, 'Alice secret task');
      assert.equal(aliceCheck.body.task.completed, false);
    });
  });

  describe('Profile & Password Management', () => {
    it('views and updates profile details and changes password securely', async () => {
      const { token } = await registerUser();

      const updateRes = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Alice Updated',
          email: 'alice.new@example.com',
          bio: 'Full-stack intern',
        });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.user.name, 'Alice Updated');
      assert.equal(updateRes.body.user.email, 'alice.new@example.com');
      assert.equal(updateRes.body.user.bio, 'Full-stack intern');

      // Wrong current password rejected
      const badPwd = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'wrong',
          newPassword: 'newpassword123',
        });
      assert.equal(badPwd.status, 401);

      // Correct password change
      const goodPwd = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'password123',
          newPassword: 'newpassword123',
        });
      assert.equal(goodPwd.status, 200);

      // Login with new password succeeds
      const loginNew = await request(app).post('/api/auth/login').send({
        email: 'alice.new@example.com',
        password: 'newpassword123',
      });
      assert.equal(loginNew.status, 200);
    });
  });
});
