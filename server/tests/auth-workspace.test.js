import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

const sentEmails = [];
const sendMailMock = vi.fn(async (mailOptions) => {
  sentEmails.push(mailOptions);
  return { messageId: 'test-msg-id' };
});

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: sendMailMock,
    })),
  },
}));

vi.mock('../services/cloudinary.service.js', () => ({
  uploadAudioBuffer: vi.fn(),
  deleteAudioFromCloudinary: vi.fn(),
  uploadImageBuffer: vi.fn(async () => ({
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/avatar.png',
    publicId: 'meetflow/avatars/user1/avatar',
  })),
  deleteImageFromCloudinary: vi.fn(async () => {}),
}));

const { env } = await import('../config/env.js');
env.mailtrapUser = 'test-user';
env.mailtrapPass = 'test-pass';
const { createApp } = await import('../app.js');

let app;
const testDbUri = (() => {
  const base = env.mongodbUri;
  if (!base) return '';
  return base;
})();

describe('Auth & Workspace APIs', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await mongoose.connect(testDbUri, {
      dbName: 'meetflow_test_phase2',
      serverSelectionTimeoutMS: 10000,
    });
    await mongoose.connection.dropDatabase();
    app = createApp();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('registers owner, auto-creates workspace, protects routes, and manages members', async () => {
    const ownerAgent = request.agent(app);
    const memberAgent = request.agent(app);
    const outsiderAgent = request.agent(app);

    // 1. Unauthenticated /me fails
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    // 2. Register Owner
    const regOwner = await ownerAgent.post('/api/auth/register').send({
      name: 'Alice Owner',
      email: 'alice@example.com',
      password: 'Password123!',
      workspaceName: 'Acme Product',
    });
    expect(regOwner.status).toBe(201);
    expect(regOwner.body.data.user.email).toBe('alice@example.com');
    expect(regOwner.body.data.workspace.name).toBe('Acme Product');
    expect(regOwner.body.data.workspace.role).toBe('OWNER');

    // 3. Register Member (with empty workspaceName string) & Outsider
    const regMember = await memberAgent.post('/api/auth/register').send({
      name: 'Bob Member',
      email: 'bob@example.com',
      password: 'Password123!',
      workspaceName: '',
    });
    expect(regMember.status).toBe(201);
    expect(regMember.body.data.workspace.name).toBe("Bob Member's Workspace");
    const bobId = regMember.body.data.user.id;

    await outsiderAgent.post('/api/auth/register').send({
      name: 'Eve Outsider',
      email: 'eve@example.com',
      password: 'Password123!',
    });

    // 4. Add Bob to Alice's workspace
    const addRes = await ownerAgent
      .post('/api/workspaces/members')
      .send({ email: 'bob@example.com' });
    expect(addRes.status).toBe(201);
    expect(addRes.body.data.members.length).toBe(2);

    // 5. Bob switches to Alice's workspace & cannot rename (MEMBER only)
    const aliceWsId = regOwner.body.data.workspace.id;
    const switchRes = await memberAgent
      .post('/api/workspaces/switch')
      .send({ workspaceId: aliceWsId });
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.workspace.role).toBe('MEMBER');

    const memberRename = await memberAgent
      .patch('/api/workspaces/current')
      .send({ name: 'Hacked Name' });
    expect(memberRename.status).toBe(403);

    // 6. Outsider cannot access Alice's workspace even via x-workspace-id header
    const outsiderRes = await outsiderAgent
      .get('/api/workspaces/current')
      .set('x-workspace-id', aliceWsId);
    expect(outsiderRes.status).toBe(403);

    // 7. Owner renames workspace and removes member
    const ownerRename = await ownerAgent
      .patch('/api/workspaces/current')
      .send({ name: 'Acme Engineering' });
    expect(ownerRename.status).toBe(200);
    expect(ownerRename.body.data.workspace.name).toBe('Acme Engineering');

    const delRes = await ownerAgent.delete(`/api/workspaces/members/${bobId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.members.length).toBe(1);

    // 8. Logout clears session
    const logoutRes = await ownerAgent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    const afterLogout = await ownerAgent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);

    // 9. Login restores session
    const loginRes = await ownerAgent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.workspace.name).toBe('Acme Engineering');

    // 10. Upload & remove profile photo
    const badAvatarRes = await ownerAgent
      .post('/api/auth/profile/avatar')
      .attach('avatar', Buffer.from('not-an-image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(badAvatarRes.status).toBe(400);

    const avatarRes = await ownerAgent
      .post('/api/auth/profile/avatar')
      .attach('avatar', Buffer.from('fake-png-bytes'), {
        filename: 'photo.png',
        contentType: 'image/png',
      });
    expect(avatarRes.status).toBe(200);
    expect(avatarRes.body.data.user.profileImage).toBe(
      'https://res.cloudinary.com/demo/image/upload/avatar.png'
    );

    const removeAvatarRes = await ownerAgent.delete('/api/auth/profile/avatar');
    expect(removeAvatarRes.status).toBe(200);
    expect(removeAvatarRes.body.data.user.profileImage).toBeNull();

    // 11. Update password (wrong current -> 401, mismatch -> 400, valid -> 200 + login with new password)
    const wrongCurrentRes = await ownerAgent.patch('/api/auth/password').send({
      currentPassword: 'WrongPassword!',
      newPassword: 'NewPassword456!',
      confirmPassword: 'NewPassword456!',
    });
    expect(wrongCurrentRes.status).toBe(401);

    const mismatchRes = await ownerAgent.patch('/api/auth/password').send({
      currentPassword: 'Password123!',
      newPassword: 'NewPassword456!',
      confirmPassword: 'DifferentPassword!',
    });
    expect(mismatchRes.status).toBe(400);

    const changePwdRes = await ownerAgent.patch('/api/auth/password').send({
      currentPassword: 'Password123!',
      newPassword: 'NewPassword456!',
      confirmPassword: 'NewPassword456!',
    });
    expect(changePwdRes.status).toBe(200);

    await ownerAgent.post('/api/auth/logout');
    const oldPwdLogin = await ownerAgent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(oldPwdLogin.status).toBe(401);

    const newPwdLogin = await ownerAgent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'NewPassword456!',
    });
    expect(newPwdLogin.status).toBe(200);

    // 12. Forgot password & Reset password via Email class + nodemailer
    const unknownForgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'unknown.person@example.com' });
    expect(unknownForgot.status).toBe(200);
    expect(sentEmails.length).toBe(0);

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .set('origin', 'http://localhost:5173')
      .send({ email: 'alice@example.com' });
    expect(forgotRes.status).toBe(200);

    // Wait briefly for asynchronous setImmediate email dispatch
    for (let i = 0; i < 20 && sentEmails.length === 0; i += 1) {
      await new Promise((r) => setTimeout(r, 25));
    }
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe('alice@example.com');
    expect(sentEmails[0].subject).toContain('Password Reset');
    expect(sentEmails[0].html).toContain('Hi Alice');
    expect(sentEmails[0].text).toContain('/reset-password/');

    // Verify slow/failing SMTP does not block HTTP response or crash server
    let smtpSettled = false;
    sendMailMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) =>
          setTimeout(() => {
            smtpSettled = true;
            reject(new Error('SMTP connection timed out'));
          }, 800)
        )
    );
    const nonBlockingRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'bob@example.com' });
    expect(nonBlockingRes.status).toBe(200);
    expect(smtpSettled).toBe(false);
    await new Promise((r) => setTimeout(r, 900));
    expect(smtpSettled).toBe(true);

    const tokenMatch = sentEmails[0].text.match(/\/reset-password\/([a-f0-9]+)/i);
    expect(tokenMatch).toBeTruthy();
    const rawResetToken = tokenMatch[1];

    const invalidResetRes = await request(app)
      .post('/api/auth/reset-password/invalidtoken123')
      .send({
        password: 'ResetPassword789!',
        confirmPassword: 'ResetPassword789!',
      });
    expect(invalidResetRes.status).toBe(400);

    const resetRes = await request(app)
      .post(`/api/auth/reset-password/${rawResetToken}`)
      .send({
        password: 'ResetPassword789!',
        confirmPassword: 'ResetPassword789!',
      });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.user.email).toBe('alice@example.com');

    // Token is single-use
    const reuseRes = await request(app)
      .post(`/api/auth/reset-password/${rawResetToken}`)
      .send({
        password: 'AnotherPassword999!',
        confirmPassword: 'AnotherPassword999!',
      });
    expect(reuseRes.status).toBe(400);

    // Login works with reset password
    const afterResetLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'ResetPassword789!',
    });
    expect(afterResetLogin.status).toBe(200);
  });
});
