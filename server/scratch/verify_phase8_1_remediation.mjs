import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';

let passed = 0;
let failed = 0;

function assert(cond, label, info = '') {
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}${info ? ` -> ${info}` : ''}`);
    failed++;
  }
}

class Client {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookie = '';
  }

  async req(ep, opts = {}) {
    const res = await fetch(`${this.baseUrl}${ep}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...(opts.headers || {}),
      },
    });
    const setCookies = res.headers.getSetCookie?.() || [];
    if (setCookies.length > 0) {
      this.cookie = setCookies.map((c) => c.split(';')[0]).join('; ');
    } else {
      const single = res.headers.get('set-cookie');
      if (single) this.cookie = single.split(';')[0];
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  get(ep) { return this.req(ep, { method: 'GET' }); }
  post(ep, body) { return this.req(ep, { method: 'POST', body: JSON.stringify(body) }); }
  put(ep, body) { return this.req(ep, { method: 'PUT', body: JSON.stringify(body) }); }
  patch(ep, body) { return this.req(ep, { method: 'PATCH', body: JSON.stringify(body) }); }
  delete(ep) { return this.req(ep, { method: 'DELETE' }); }
}

async function run() {
  console.log('==================================================================');
  console.log('   PHASE 8.1 REMEDIATION: END-TO-END & 4-ROLE VERIFICATION SUITE  ');
  console.log('==================================================================');

  const superAdmin = new Client(BASE_URL);
  const deptAdmin = new Client(BASE_URL);
  const faculty = new Client(BASE_URL);
  const student = new Client(BASE_URL);

  try {
    // 1. Authenticate all 4 roles
    console.log('\n[1/9] Authenticating All 4 Roles...');
    const [saLog, daLog, facLog, stuLog] = await Promise.all([
      superAdmin.post('/auth/login', { email: 'admin@smartcampus.edu', password: 'Admin@1234' }),
      deptAdmin.post('/auth/login', { email: 'ananya.kulkarni@smartcampus.edu', password: 'Admin@1234' }),
      faculty.post('/auth/login', { email: 'neha.reddy@smartcampus.edu', password: 'Admin@1234' }),
      student.post('/auth/login', { email: 'priya.sharma23@smartcampus.edu', password: 'Admin@1234' }),
    ]);
    assert(saLog.status === 200 && saLog.data?.data?.user?.role === 'Super Admin', 'Super Admin logged in');
    assert(daLog.status === 200 && daLog.data?.data?.user?.role === 'Department Admin', 'Department Admin logged in');
    assert(facLog.status === 200 && facLog.data?.data?.user?.role === 'Faculty', 'Faculty logged in');
    assert(stuLog.status === 200 && stuLog.data?.data?.user?.role === 'Student', 'Student logged in');

    // 2. Backend Security Audit: GET /api/departments & GET /api/settings
    console.log('\n[2/9] Verifying Least-Privilege Projections (/departments & /settings)...');
    const [saDept, stuDept, facDept] = await Promise.all([
      superAdmin.get('/departments'),
      student.get('/departments'),
      faculty.get('/departments'),
    ]);
    const saHod = saDept.data?.data?.find((d) => d.hod)?.hod;
    const stuHod = stuDept.data?.data?.find((d) => d.hod)?.hod;
    const facHod = facDept.data?.data?.find((d) => d.hod)?.hod;
    assert(Boolean(saHod?.email), 'Super Admin receives HOD email in /departments');
    assert(stuHod && stuHod.email === undefined && stuHod.userCode === undefined, 'Student does NOT receive HOD email/userCode');
    assert(facHod && facHod.email === undefined && facHod.userCode === undefined, 'Faculty does NOT receive HOD email/userCode');

    const [saSet, daSet, facSet, stuSet] = await Promise.all([
      superAdmin.get('/settings'),
      deptAdmin.get('/settings'),
      faculty.get('/settings'),
      student.get('/settings'),
    ]);
    assert(Boolean(saSet.data?.data?.security), 'Super Admin receives full settings including security');
    assert(daSet.data?.data?.security === undefined && daSet.data?.data?.updatedBy === undefined, 'Department Admin does NOT receive security/updatedBy');
    assert(facSet.data?.data?.security === undefined && facSet.data?.data?.notificationPreferences === undefined, 'Faculty does NOT receive security/notificationPreferences');
    assert(stuSet.data?.data?.security === undefined && stuSet.data?.data?.requireCoordinatorApproval === undefined, 'Student does NOT receive security/approval config');

    // 3. User Management CRUD with valid role & ObjectId department
    console.log('\n[3/9] Testing User Management CRUD & Password Exclusion...');
    const cseDept = saDept.data.data.find((d) => d.code === 'CSE');
    const newUserRes = await superAdmin.post('/users', {
      name: 'Audit Test Faculty',
      email: `audit.fac.${Date.now()}@smartcampus.edu`,
      password: 'AuditUser@1234',
      role: 'Faculty',
      department: cseDept._id,
      status: 'Active',
    });
    assert(newUserRes.status === 201, 'User created with valid role & department ObjectId', JSON.stringify(newUserRes.data));
    assert(!newUserRes.data?.data?.passwordHash, 'passwordHash excluded on create');
    const testUserId = newUserRes.data?.data?._id;

    const updUserRes = await superAdmin.put(`/users/${testUserId}`, {
      role: 'Department Admin',
      status: 'Inactive',
    });
    assert(updUserRes.status === 200 && updUserRes.data?.data?.role === 'Department Admin', 'User updated role & status');

    // 4. Department Creation with HOD ObjectId
    console.log('\n[4/9] Testing Department Creation & Edit with HOD ObjectId...');
    const hodId = saHod._id;
    const newDeptRes = await superAdmin.post('/departments', {
      name: 'Audit Engineering Lab',
      code: `AUD${Date.now().toString().slice(-3)}`,
      hod: hodId,
      status: 'Active',
      description: 'Temporary audit verification department',
    });
    assert(newDeptRes.status === 201 && newDeptRes.data?.data?.hod?._id === hodId, 'Department created with HOD ObjectId', JSON.stringify(newDeptRes.data));
    const testDeptId = newDeptRes.data?.data?._id;

    // 5. QR Lookup, Scan Audit Persistence & Regenerate Persistence
    console.log('\n[5/9] Testing QR Lookup, Scan Persistence & Regenerate Persistence...');
    const assetsListRes = await superAdmin.get('/assets?limit=5');
    const targetAsset = assetsListRes.data?.data?.[0];
    const lookupRes = await superAdmin.get(`/assets/lookup/${targetAsset.assetCode}`);
    assert(lookupRes.status === 200 && lookupRes.data?.data?._id === targetAsset._id, 'QR lookup resolves by assetCode');

    const badLookup = await superAdmin.get('/assets/lookup/AST-NONEXISTENT-999');
    assert(badLookup.status === 404, 'Invalid/non-existent QR code returns 404');

    const scanRes = await superAdmin.post(`/assets/${targetAsset._id}/qr-scan`, { source: 'Audit Test Scan' });
    assert(scanRes.status === 200 && Boolean(scanRes.data?.data?.lastScannedAt), 'QR scan updates lastScannedAt in MongoDB');

    const regenRes = await superAdmin.post(`/assets/${targetAsset._id}/qr-regenerate`);
    assert(regenRes.status === 200 && regenRes.data?.data?.qrVersion === (targetAsset.qrVersion || 1) + 1, 'QR regenerate increments qrVersion');

    const histAfterQr = await superAdmin.get(`/history?asset=${targetAsset._id}&limit=10`);
    const actions = (histAfterQr.data?.data || []).map((h) => h.action);
    assert(actions.includes('QR Scanned') && actions.includes('QR Generated'), 'QR Scanned & QR Generated persisted in AssetHistory');

    // 6. Preventive Maintenance Schedules & Log Check Persistence
    console.log('\n[6/9] Testing Preventive Maintenance MongoDB Persistence...');
    const pmListRes = await faculty.get('/maintenance/preventive');
    assert(pmListRes.status === 200 && pmListRes.data?.data?.length >= 1, 'Preventive schedules fetched from MongoDB');
    const pmFirst = pmListRes.data?.data?.[0];
    const pmLogRes = await faculty.post(`/maintenance/preventive/${pmFirst._id}/log-check`, { notes: 'Audit check' });
    assert(pmLogRes.status === 200 && pmLogRes.data?.data?.badge === 'Logged Today', 'Preventive check persisted to MongoDB');

    // 7. Display Screen Playlist Reorder & Duration Persistence
    console.log('\n[7/9] Testing Display Screen Playlist Reorder & Duration Persistence...');
    const noticesRes = await superAdmin.get('/notices?limit=5');
    const nList = noticesRes.data?.data || [];
    const screensRes = await superAdmin.get('/display-screens?limit=5');
    const sFirst = screensRes.data?.data?.[0];
    if (sFirst && nList.length >= 2) {
      const origPlaylist = (sFirst.playlist || []).map((p, idx) => ({
        noticeId: p.noticeId?._id || p.noticeId,
        durationSeconds: p.durationSeconds || 15,
        order: idx + 1,
      }));
      const reorderedPayload = [
        { noticeId: nList[1]._id, durationSeconds: 25, order: 1 },
        { noticeId: nList[0]._id, durationSeconds: 30, order: 2 },
      ];
      const plRes = await superAdmin.put(`/display-screens/${sFirst._id}/playlist`, { playlist: reorderedPayload });
      assert(plRes.status === 200, 'Playlist reorder saved to backend');
      const verifyScreen = await superAdmin.get(`/display-screens/${sFirst._id}`);
      const verifiedPl = verifyScreen.data?.data?.playlist || [];
      assert(
        String(verifiedPl[0]?.noticeId?._id || verifiedPl[0]?.noticeId) === String(nList[1]._id) &&
          verifiedPl[0]?.durationSeconds === 25,
        'Reordered playlist and updated duration persisted after re-fetch'
      );
      await superAdmin.put(`/display-screens/${sFirst._id}/playlist`, { playlist: origPlaylist });
    }

    // 8. Notification Bulk Clear & Settings Permissions / Profile / Password
    console.log('\n[8/9] Testing Notification Clear-All & Auth Profile/Password/Settings RBAC...');
    const stuClearRes = await student.delete('/notifications/clear-all');
    assert(stuClearRes.status === 200, 'DELETE /api/notifications/clear-all succeeded for Student');

    const stuSettingsPut = await student.put('/settings', { institutionName: 'Hacked Name' });
    assert(stuSettingsPut.status === 403, 'RBAC: Student cannot PUT /api/settings (403)');

    const daSettingsPut = await deptAdmin.put('/settings', { institutionName: 'Dept Hacked' });
    assert(daSettingsPut.status === 403, 'RBAC: Department Admin cannot PUT /api/settings (403)');

    const origName = stuLog.data.data.user.name;
    const patchMeRes = await student.patch('/auth/me', { name: 'Priya Audit Updated', phone: '+91 90000 11111' });
    assert(patchMeRes.status === 200 && patchMeRes.data?.data?.user?.name === 'Priya Audit Updated', 'PATCH /api/auth/me updates own profile');
    await student.patch('/auth/me', { name: origName });

    const badPwRes = await student.post('/auth/change-password', { currentPassword: 'WrongPassword!', newPassword: 'NewPassword@123' });
    assert(badPwRes.status === 401, 'POST /api/auth/change-password rejects incorrect current password (401)');

    const goodPwRes = await student.post('/auth/change-password', { currentPassword: 'Admin@1234', newPassword: 'TempAudit@1234' });
    assert(goodPwRes.status === 200, 'POST /api/auth/change-password updates password in DB');
    await student.post('/auth/change-password', { currentPassword: 'TempAudit@1234', newPassword: 'Admin@1234' });

    // 9. Direct MongoDB Persistence Verification + Cleanup
    console.log('\n[9/9] Verifying Direct MongoDB Persistence & Cleaning Test Artifacts...');
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_campus_ams');
    const pmDoc = await mongoose.connection.collection('preventiveschedules').findOne({ _id: new mongoose.Types.ObjectId(pmFirst._id) });
    assert(pmDoc?.badge === 'Logged Today', 'Preventive check verified directly in MongoDB preventiveschedules');

    await superAdmin.delete(`/users/${testUserId}`);
    await superAdmin.delete(`/departments/${testDeptId}`);
    await mongoose.disconnect();
  } catch (err) {
    console.error('Fatal suite error:', err);
    failed++;
  }

  console.log('\n==================================================================');
  console.log(`  PHASE 8.1 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('==================================================================');
  process.exit(failed > 0 ? 1 : 0);
}

run();
