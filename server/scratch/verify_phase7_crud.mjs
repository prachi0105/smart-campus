import http from 'node:http';
import path from 'node:path';
import dotenv from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/node_modules/dotenv/lib/main.js';
import mongoose from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/node_modules/mongoose/index.js';
import { connectDB } from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/config/db.js';
import { createApp } from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/server.js';
import {
  Department,
  User,
  Asset,
  Assignment,
  MaintenanceTicket,
  AssetHistory,
  Notice,
  DisplayScreen,
  Notification,
  SystemSettings,
  RevokedToken,
} from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/models/index.js';
import { signAccessToken } from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/services/tokenService.js';
import { ROLES } from 'file:///c:/Users/palak/Desktop/Smart%20Campus%20%26%20Asset%20Management%20System/server/config/rbac.js';

const projectRoot = 'c:/Users/palak/Desktop/Smart Campus & Asset Management System';
dotenv.config({ path: path.join(projectRoot, 'server', '.env') });

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function api(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const runId = Date.now();
const testIds = {
  departments: [],
  users: [],
  assets: [],
  assignments: [],
  tickets: [],
  notices: [],
  screens: [],
  notifications: [],
};

async function main() {
  console.log('Connecting to MongoDB...');
  await connectDB(process.env.MONGO_URI);

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  console.log(`Test server running at ${baseUrl}`);

  try {
    // ----------------------------------------------------
    // SETUP: Test Departments & Users for Multi-Role Tests
    // ----------------------------------------------------
    const deptA = await Department.create({
      code: `DPTA${runId}`.slice(0, 12),
      name: `Dept A ${runId}`,
    });
    const deptB = await Department.create({
      code: `DPTB${runId}`.slice(0, 12),
      name: `Dept B ${runId}`,
    });
    testIds.departments.push(deptA._id, deptB._id);

    const superAdmin = await User.create({
      name: `Super Admin ${runId}`,
      email: `super.${runId}@test.edu`,
      passwordHash: 'Password123!',
      role: ROLES.SUPER_ADMIN,
    });
    const adminA = await User.create({
      name: `Admin A ${runId}`,
      email: `admin.a.${runId}@test.edu`,
      passwordHash: 'Password123!',
      role: ROLES.DEPARTMENT_ADMIN,
      department: deptA._id,
    });
    const adminB = await User.create({
      name: `Admin B ${runId}`,
      email: `admin.b.${runId}@test.edu`,
      passwordHash: 'Password123!',
      role: ROLES.DEPARTMENT_ADMIN,
      department: deptB._id,
    });
    const facultyA = await User.create({
      name: `Faculty A ${runId}`,
      email: `faculty.a.${runId}@test.edu`,
      passwordHash: 'Password123!',
      role: ROLES.FACULTY,
      department: deptA._id,
    });
    const studentA = await User.create({
      name: `Student A ${runId}`,
      email: `student.a.${runId}@test.edu`,
      passwordHash: 'Password123!',
      role: ROLES.STUDENT,
      department: deptA._id,
    });
    testIds.users.push(superAdmin._id, adminA._id, adminB._id, facultyA._id, studentA._id);

    const superToken = signAccessToken(superAdmin);
    const adminAToken = signAccessToken(adminA);
    const adminBToken = signAccessToken(adminB);
    const facultyAToken = signAccessToken(facultyA);
    const studentAToken = signAccessToken(studentA);

    console.log('\n--- 1. Testing Authentication & Authorization Guards ---');
    const unauth = await api(baseUrl, '/api/assets');
    assert(unauth.status === 401, 'Unauthenticated request must return 401');

    const studentCreateDept = await api(baseUrl, '/api/departments', {
      method: 'POST',
      body: { code: 'NOPE', name: 'Nope' },
      token: studentAToken,
    });
    assert(studentCreateDept.status === 403, 'Student creating department must return 403');

    console.log('\n--- 2. Testing Department CRUD & Safe Deletion ---');
    const deptList = await api(baseUrl, '/api/departments', { token: adminAToken });
    assert(deptList.status === 200, 'Department list returned 200');
    assert(Array.isArray(deptList.data.data), 'Department data is array');

    const updateDeptA = await api(baseUrl, `/api/departments/${deptA._id}`, {
      method: 'PUT',
      body: { building: 'Science Block', floor: '3rd Floor' },
      token: adminAToken,
    });
    assert(updateDeptA.status === 200, 'Admin A updating own dept succeeded');
    assert(updateDeptA.data.data.building === 'Science Block', 'Building updated');

    const crossDeptUpdate = await api(baseUrl, `/api/departments/${deptB._id}`, {
      method: 'PUT',
      body: { building: 'Hacked' },
      token: adminAToken,
    });
    assert(crossDeptUpdate.status === 403, 'Admin A updating Dept B returned 403');

    // Safe deletion: deptA has users, cannot delete
    const deleteBlocked = await api(baseUrl, `/api/departments/${deptA._id}`, {
      method: 'DELETE',
      token: superToken,
    });
    assert(deleteBlocked.status === 400, 'Deleting department with users returned 400');

    console.log('\n--- 3. Testing User CRUD & Password Hash Exclusion ---');
    const usersList = await api(baseUrl, '/api/users', { token: adminAToken });
    assert(usersList.status === 200, 'User list returned 200');
    assert(usersList.data.data.every((u) => u.passwordHash === undefined), 'passwordHash must never be exposed');

    const deptAdminCreateUser = await api(baseUrl, '/api/users', {
      method: 'POST',
      body: {
        name: 'New Faculty',
        email: `newfac.${runId}@test.edu`,
        password: 'Password123!',
        role: ROLES.FACULTY,
      },
      token: adminAToken,
    });
    assert(deptAdminCreateUser.status === 201, 'Dept Admin created Faculty');
    testIds.users.push(deptAdminCreateUser.data.data._id);

    const deptAdminEscalate = await api(baseUrl, '/api/users', {
      method: 'POST',
      body: {
        name: 'Illegal Admin',
        email: `illegal.${runId}@test.edu`,
        password: 'Password123!',
        role: ROLES.SUPER_ADMIN,
      },
      token: adminAToken,
    });
    assert(deptAdminEscalate.status === 403, 'Dept Admin attempting privilege escalation returned 403');

    console.log('\n--- 4. Testing Asset CRUD, Uniqueness & Filters ---');
    const assetCodeA = `AST-${runId}`.slice(0, 15);
    const createAssetRes = await api(baseUrl, '/api/assets', {
      method: 'POST',
      body: {
        assetCode: assetCodeA,
        name: 'Dell Precision 3660',
        category: 'Desktops',
        brand: 'Dell',
        model: 'Precision 3660',
        department: String(deptA._id),
        location: { building: 'Lab Block', room: 'Lab 101' },
        status: 'Available',
      },
      token: adminAToken,
    });
    assert(createAssetRes.status === 201, 'Asset created');
    const assetA = createAssetRes.data.data;
    testIds.assets.push(assetA._id);

    // Duplicate assetCode
    const dupAsset = await api(baseUrl, '/api/assets', {
      method: 'POST',
      body: {
        assetCode: assetCodeA,
        name: 'Duplicate Laptop',
        category: 'Laptops',
        department: String(deptA._id),
        location: { building: 'Lab Block', room: 'Lab 102' },
      },
      token: adminAToken,
    });
    assert(dupAsset.status === 409, 'Duplicate asset code returned 409');

    // Cross-department access: Admin B should not be able to update Asset A
    const crossAssetUpdate = await api(baseUrl, `/api/assets/${assetA._id}`, {
      method: 'PUT',
      body: { name: 'Hacked Asset' },
      token: adminBToken,
    });
    assert(crossAssetUpdate.status === 403, 'Cross-department asset update returned 403');

    console.log('\n--- 5. Testing Assignment Workflows & Duplicate Active Prevention ---');
    const assignRes = await api(baseUrl, '/api/assignments', {
      method: 'POST',
      body: {
        asset: String(assetA._id),
        assignedToUser: String(facultyA._id),
        assignType: 'Faculty',
        purpose: 'Research AI project',
      },
      token: adminAToken,
    });
    assert(assignRes.status === 201, 'Assignment created');
    const assignmentA = assignRes.data.data;
    testIds.assignments.push(assignmentA._id);

    // Asset status should now be 'Assigned'
    const fetchedAssetAfterAssign = await api(baseUrl, `/api/assets/${assetA._id}`, { token: adminAToken });
    assert(fetchedAssetAfterAssign.data.data.status === 'Assigned', 'Asset status moved to Assigned');

    // Duplicate active assignment on same asset must be blocked (409)
    const dupAssign = await api(baseUrl, '/api/assignments', {
      method: 'POST',
      body: {
        asset: String(assetA._id),
        assignedToUser: String(studentA._id),
        assignType: 'Student',
      },
      token: adminAToken,
    });
    assert(dupAssign.status === 409, 'Duplicate active assignment on same asset returned 409');

    // Safe deletion: cannot delete asset with active assignment
    const deleteAssetBlocked = await api(baseUrl, `/api/assets/${assetA._id}`, {
      method: 'DELETE',
      token: adminAToken,
    });
    assert(deleteAssetBlocked.status === 400, 'Deleting actively assigned asset returned 400');

    console.log('\n--- 6. Testing Maintenance Workflows & Assignment State Preservation ---');
    // Log maintenance on Asset A (which is currently Assigned)
    const ticketRes = await api(baseUrl, '/api/maintenance', {
      method: 'POST',
      body: {
        asset: String(assetA._id),
        issue: 'GPU cooling fan noisy',
        priority: 'High',
      },
      token: facultyAToken,
    });
    assert(ticketRes.status === 201, 'Maintenance ticket logged');
    const ticketA = ticketRes.data.data;
    testIds.tickets.push(ticketA._id);

    // Asset should now be 'Under Maintenance'
    const assetUnderMaint = await api(baseUrl, `/api/assets/${assetA._id}`, { token: adminAToken });
    assert(assetUnderMaint.data.data.status === 'Under Maintenance', 'Asset moved to Under Maintenance');

    // Cannot create new assignment on asset under maintenance
    const assignUnderMaint = await api(baseUrl, '/api/assignments', {
      method: 'POST',
      body: { asset: String(assetA._id), assignedToUser: String(studentA._id) },
      token: adminAToken,
    });
    assert(assignUnderMaint.status === 400, 'Assigning asset under maintenance returned 400');

    // Complete maintenance -> MUST PRESERVE Assigned state because active assignment exists!
    const completeMaintRes = await api(baseUrl, `/api/maintenance/${ticketA._id}/complete`, {
      method: 'POST',
      body: { repairCost: 1500, notes: 'Replaced bearing' },
      token: adminAToken,
    });
    assert(completeMaintRes.status === 200, 'Maintenance completed');
    const assetAfterMaint = await api(baseUrl, `/api/assets/${assetA._id}`, { token: adminAToken });
    assert(assetAfterMaint.data.data.status === 'Assigned', 'Asset preserved Assigned status after maintenance');

    // Return the asset
    const returnRes = await api(baseUrl, `/api/assignments/${assignmentA._id}/return`, {
      method: 'POST',
      body: { notes: 'Returned in clean condition' },
      token: adminAToken,
    });
    assert(returnRes.status === 200, 'Asset returned successfully');
    const assetAfterReturn = await api(baseUrl, `/api/assets/${assetA._id}`, { token: adminAToken });
    assert(assetAfterReturn.data.data.status === 'Available', 'Asset returned to Available status');

    console.log('\n--- 7. Testing Asset History Audit Logs ---');
    const historyList = await api(baseUrl, `/api/history?asset=${assetA._id}`, { token: adminAToken });
    assert(historyList.status === 200, 'History fetched');
    const actions = historyList.data.data.map((h) => h.action);
    assert(actions.includes('Asset Created'), 'History logged Asset Created');
    assert(actions.includes('Asset Assigned'), 'History logged Asset Assigned');
    assert(actions.includes('Maintenance Started'), 'History logged Maintenance Started');
    assert(actions.includes('Maintenance Completed'), 'History logged Maintenance Completed');
    assert(actions.includes('Asset Returned'), 'History logged Asset Returned');

    console.log('\n--- 8. Testing Notice & Display Screen Workflows ---');
    // Invalid notice dates (expiry < publish)
    const badNotice = await api(baseUrl, '/api/notices', {
      method: 'POST',
      body: {
        title: 'Bad Dates Notice',
        description: 'Expiry is before publish',
        publishDate: '2026-12-10',
        expiryDate: '2026-12-01',
      },
      token: adminAToken,
    });
    assert(badNotice.status === 400, 'Notice with expiry < publish returned 400');

    // Valid Notice
    const goodNotice = await api(baseUrl, '/api/notices', {
      method: 'POST',
      body: {
        title: `Campus Hackathon ${runId}`,
        description: 'Register in Lab Block',
        category: 'Events',
        publishDate: '2026-11-20',
        expiryDate: '2026-12-30',
        status: 'Published',
      },
      token: adminAToken,
    });
    assert(goodNotice.status === 201, 'Notice created');
    const noticeA = goodNotice.data.data;
    testIds.notices.push(noticeA._id);

    // Create Display Screen
    const screenRes = await api(baseUrl, '/api/display-screens', {
      method: 'POST',
      body: {
        screenCode: `SCR-${runId}`.slice(0, 15),
        name: 'Main Foyer LED',
        building: 'Main Block',
        location: 'Ground Floor Foyer',
      },
      token: superToken,
    });
    assert(screenRes.status === 201, 'Screen created');
    const screenA = screenRes.data.data;
    testIds.screens.push(screenA._id);

    // Update screen playlist with notice
    const playlistRes = await api(baseUrl, `/api/display-screens/${screenA._id}/playlist`, {
      method: 'PUT',
      body: {
        playlist: [{ noticeId: String(noticeA._id), durationSeconds: 20, order: 1 }],
      },
      token: superToken,
    });
    assert(playlistRes.status === 200, 'Playlist updated with notice');
    assert(playlistRes.data.data.playlist.length === 1, 'Playlist has 1 item');

    // Delete notice -> must automatically purge from all screen playlists!
    const deleteNoticeRes = await api(baseUrl, `/api/notices/${noticeA._id}`, {
      method: 'DELETE',
      token: adminAToken,
    });
    assert(deleteNoticeRes.status === 200, 'Notice deleted');
    const screenAfterNoticeDelete = await api(baseUrl, `/api/display-screens/${screenA._id}`, { token: superToken });
    assert(screenAfterNoticeDelete.data.data.playlist.length === 0, 'Notice automatically purged from screen playlist');

    console.log('\n--- 9. Testing Notification & System Settings ---');
    // Notifications should have been generated for maintenance & assignment
    const notifRes = await api(baseUrl, '/api/notifications', { token: facultyAToken });
    assert(notifRes.status === 200, 'Notifications fetched');
    assert(Array.isArray(notifRes.data.data.notifications), 'Notifications array returned');

    // Mark all as read
    const markReadRes = await api(baseUrl, '/api/notifications/read-all', {
      method: 'PATCH',
      token: facultyAToken,
    });
    assert(markReadRes.status === 200, 'Mark all notifications read succeeded');

    // System Settings (Super Admin only for update)
    const getSettings = await api(baseUrl, '/api/settings', { token: adminAToken });
    assert(getSettings.status === 200, 'Settings retrieved');

    const updateSettingsForbidden = await api(baseUrl, '/api/settings', {
      method: 'PUT',
      body: { institutionName: 'Hacked Campus' },
      token: adminAToken,
    });
    assert(updateSettingsForbidden.status === 403, 'Dept Admin updating settings returned 403');

    const updateSettingsOk = await api(baseUrl, '/api/settings', {
      method: 'PUT',
      body: { institutionName: 'Smart Campus Institute' },
      token: superToken,
    });
    assert(updateSettingsOk.status === 200, 'Super Admin updating settings succeeded');
    assert(updateSettingsOk.data.data.institutionName === 'Smart Campus Institute', 'Institution name saved');

    console.log('\n======================================================');
    console.log('ALL PHASE 7 DOMAIN CRUD API INTEGRATION TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    console.log('Cleaning up test documents from database...');
    await Promise.all([
      Department.deleteMany({ _id: { $in: testIds.departments } }),
      User.deleteMany({ _id: { $in: testIds.users } }),
      Asset.deleteMany({ _id: { $in: testIds.assets } }),
      Assignment.deleteMany({ _id: { $in: testIds.assignments } }),
      MaintenanceTicket.deleteMany({ _id: { $in: testIds.tickets } }),
      Notice.deleteMany({ _id: { $in: testIds.notices } }),
      DisplayScreen.deleteMany({ _id: { $in: testIds.screens } }),
      AssetHistory.deleteMany({ asset: { $in: testIds.assets } }),
      Notification.deleteMany({ recipientDepartment: { $in: testIds.departments } }),
    ]);
    server.close();
    await mongoose.disconnect();
    console.log('Cleanup finished.');
  }
}

main().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
