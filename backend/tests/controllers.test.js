import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.JWT_SECRET = 'unit_test_jwt_secret';
process.env.NODE_ENV = 'test';

import app from '../src/app.js';
import User from '../src/models/User.js';
import Task from '../src/models/Task.js';
import { generateToken } from '../src/middleware/auth.js';

const ALICE_ID = new mongoose.Types.ObjectId();
const BOB_ID = new mongoose.Types.ObjectId();

function makeUserDoc(id, name, email) {
  const doc = new User({
    _id: id,
    name,
    email,
    password: 'hashed_password_placeholder',
    bio: 'Personal user',
  });
  return doc;
}

describe('Backend API Routes, Validation & User Privacy (Controller + Middleware Suite)', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('Auth & Protected Route Guards', () => {
    it('rejects missing or invalid Bearer tokens with 401', async () => {
      const noToken = await request(app).get('/api/tasks');
      assert.equal(noToken.status, 401);

      const badToken = await request(app)
        .get('/api/tasks')
        .set('Authorization', 'Bearer not-a-valid-jwt');
      assert.equal(badToken.status, 401);
    });

    it('registers a user and returns JWT + safe user (no password)', async () => {
      mock.method(User, 'findOne', async () => null);
      mock.method(User, 'create', async (payload) => makeUserDoc(ALICE_ID, payload.name, payload.email));

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      assert.equal(res.status, 201);
      assert.ok(res.body.token);
      assert.equal(res.body.user.email, 'alice@example.com');
      assert.equal(res.body.user.password, undefined);
    });

    it('rejects duplicate registration email with 409', async () => {
      mock.method(User, 'findOne', async () => makeUserDoc(ALICE_ID, 'Alice', 'alice@example.com'));

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'alice@example.com',
        password: 'password123',
      });

      assert.equal(res.status, 409);
    });

    it('returns health check ok', async () => {
      const res = await request(app).get('/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.status, 'ok');
    });
  });

  describe('Strict User Privacy Enforcement on Tasks', () => {
    let bobToken;
    let aliceTaskId;

    beforeEach(() => {
      bobToken = generateToken(BOB_ID.toString());
      aliceTaskId = new mongoose.Types.ObjectId();

      mock.method(User, 'findById', async (id) => {
        if (String(id) === String(BOB_ID)) {
          return makeUserDoc(BOB_ID, 'Bob', 'bob@example.com');
        }
        return null;
      });
    });

    it('always binds created tasks to req.user._id even if body spoofs another user', async () => {
      let capturedCreateArg = null;
      mock.method(Task, 'create', async (payload) => {
        capturedCreateArg = payload;
        return new Task({ ...payload, _id: new mongoose.Types.ObjectId() });
      });

      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          user: ALICE_ID.toString(),
          title: 'Bob own task',
          description: 'Test spoofing prevention',
          priority: 'high',
          dueDate: new Date(Date.now() + 3600_000).toISOString(),
        });

      assert.equal(res.status, 201);
      assert.equal(String(capturedCreateArg.user), String(BOB_ID));
      assert.equal(res.body.task.user, BOB_ID.toString());
    });

    it('scopes GET /api/tasks and overview counts strictly to req.user._id', async () => {
      const findFilters = [];
      const countFilters = [];

      mock.method(Task, 'find', (filter) => {
        findFilters.push(filter);
        return {
          sort: async () => [],
        };
      });
      mock.method(Task, 'countDocuments', async (filter) => {
        countFilters.push(filter);
        return 0;
      });

      const res = await request(app)
        .get('/api/tasks?status=overdue&priority=high&search=urgent')
        .set('Authorization', `Bearer ${bobToken}`);

      assert.equal(res.status, 200);
      assert.equal(findFilters.length, 1);
      assert.equal(String(findFilters[0].user), String(BOB_ID));
      assert.equal(findFilters[0].priority, 'high');
      assert.equal(findFilters[0].completed, false);
      assert.ok(findFilters[0].dueDate.$lt instanceof Date);
      assert.ok(Array.isArray(findFilters[0].$or));

      assert.equal(countFilters.length, 5);
      for (const cf of countFilters) {
        assert.equal(String(cf.user), String(BOB_ID));
      }
    });

    it('scopes GET, PUT, PATCH toggle, and DELETE by { _id, user: req.user._id } and returns 404 when not owned', async () => {
      const queriedFilters = [];

      mock.method(Task, 'findOne', async (filter) => {
        queriedFilters.push(filter);
        return null; // Simulates task belonging to Alice, not Bob
      });
      mock.method(Task, 'findOneAndDelete', async (filter) => {
        queriedFilters.push(filter);
        return null;
      });

      const getRes = await request(app)
        .get(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(getRes.status, 404);

      const putRes = await request(app)
        .put(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ title: 'Tampered title' });
      assert.equal(putRes.status, 404);

      const toggleRes = await request(app)
        .patch(`/api/tasks/${aliceTaskId}/toggle`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(toggleRes.status, 404);

      const delRes = await request(app)
        .delete(`/api/tasks/${aliceTaskId}`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(delRes.status, 404);

      assert.equal(queriedFilters.length, 4);
      for (const f of queriedFilters) {
        assert.equal(String(f._id), String(aliceTaskId));
        assert.equal(String(f.user), String(BOB_ID));
      }
    });

    it('allows owner to toggle completion and delete their own task', async () => {
      const ownTaskId = new mongoose.Types.ObjectId();
      const ownTask = new Task({
        _id: ownTaskId,
        user: BOB_ID,
        title: 'Bob task',
        priority: 'medium',
        dueDate: new Date(Date.now() + 3600_000),
        completed: false,
      });
      ownTask.save = async () => ownTask;

      mock.method(Task, 'findOne', async (filter) => {
        if (String(filter._id) === String(ownTaskId) && String(filter.user) === String(BOB_ID)) {
          return ownTask;
        }
        return null;
      });
      mock.method(Task, 'findOneAndDelete', async (filter) => {
        if (String(filter._id) === String(ownTaskId) && String(filter.user) === String(BOB_ID)) {
          return ownTask;
        }
        return null;
      });

      const completeRes = await request(app)
        .patch(`/api/tasks/${ownTaskId}/toggle`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.body.task.completed, true);
      assert.ok(completeRes.body.task.completedAt);

      const reopenRes = await request(app)
        .patch(`/api/tasks/${ownTaskId}/toggle`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(reopenRes.status, 200);
      assert.equal(reopenRes.body.task.completed, false);
      assert.equal(reopenRes.body.task.completedAt, null);

      const delRes = await request(app)
        .delete(`/api/tasks/${ownTaskId}`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(delRes.status, 200);
    });
  });

  describe('Profile Update & Password Change', () => {
    it('updates profile fields and enforces current password check on password change', async () => {
      const bobToken = generateToken(BOB_ID.toString());
      const bobDoc = makeUserDoc(BOB_ID, 'Bob', 'bob@example.com');
      bobDoc.save = async () => bobDoc;

      mock.method(User, 'findById', (id) => {
        if (String(id) !== String(BOB_ID)) return null;
        return {
          ...bobDoc,
          select: async () => bobDoc,
          then: (resolve) => resolve(bobDoc),
        };
      });
      mock.method(User, 'findOne', async () => null);

      const profileRes = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ name: 'Bob Updated', email: 'bob.new@example.com', bio: 'Updated bio' });

      assert.equal(profileRes.status, 200);
      assert.equal(profileRes.body.user.name, 'Bob Updated');
      assert.equal(profileRes.body.user.email, 'bob.new@example.com');
      assert.equal(profileRes.body.user.bio, 'Updated bio');

      // Wrong current password
      bobDoc.comparePassword = async () => false;
      const wrongPwd = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ currentPassword: 'wrong', newPassword: 'newpassword123' });
      assert.equal(wrongPwd.status, 401);

      // Correct current password
      bobDoc.comparePassword = async () => true;
      const rightPwd = await request(app)
        .put('/api/profile/password')
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ currentPassword: 'oldpassword123', newPassword: 'newpassword123' });
      assert.equal(rightPwd.status, 200);
    });
  });
});
