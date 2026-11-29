import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';

console.log('================================================================');
console.log('  PHASE 8: FULL-STACK INTEGRATION & PERSISTENCE VERIFICATION   ');
console.log('================================================================');
console.log(`Connecting to backend at: ${BASE_URL}`);

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, extra = '') {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName}${extra ? ` (${extra})` : ''}`);
    failedTests++;
  }
}

class SessionClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = '';
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (this.cookies) {
      headers['Cookie'] = this.cookies;
    }

    const res = await fetch(url, {
      ...options,
      headers,
    });

    const setCookies = res.headers.getSetCookie?.() || [];
    if (setCookies.length > 0) {
      const parsed = setCookies.map((c) => c.split(';')[0]).join('; ');
      this.cookies = parsed;
    } else {
      const singleSetCookie = res.headers.get('set-cookie');
      if (singleSetCookie) {
        this.cookies = singleSetCookie.split(';')[0];
      }
    }

    let data = null;
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }

    return {
      status: res.status,
      ok: res.ok,
      data,
      headers: res.headers,
    };
  }

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  }

  post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  put(endpoint, body) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }
}

async function runTests() {
  const superAdmin = new SessionClient(BASE_URL);
  const deptAdmin = new SessionClient(BASE_URL);

  try {
    // -------------------------------------------------------------
    // TEST 1: Super Admin Authentication & Profile Hydration
    // -------------------------------------------------------------
    console.log('\n[1/6] Testing Super Admin Login & Session Hydration...');
    const loginRes = await superAdmin.post('/auth/login', {
      email: 'admin@smartcampus.edu',
      password: 'Admin@1234',
    });
    assert(loginRes.status === 200, 'Super Admin login returns 200');
    assert(loginRes.data?.data?.user?.role === 'Super Admin', 'User role is Super Admin');
    assert(!loginRes.data?.data?.user?.passwordHash, 'Password hash is excluded from response');

    const meRes = await superAdmin.get('/auth/me');
    assert(meRes.status === 200, 'GET /auth/me returns 200');
    assert(meRes.data?.data?.user?.email === 'admin@smartcampus.edu', 'Hydrated profile matches Super Admin');
    assert(Array.isArray(meRes.data?.data?.rbac?.permissions), 'RBAC permissions array returned');

    // -------------------------------------------------------------
    // TEST 2: All 10 Domain Services Data Loading (loadAllData)
    // -------------------------------------------------------------
    console.log('\n[2/6] Verifying All 10 Domain REST APIs for AppContext...');
    const [
      assetsRes,
      assignmentsRes,
      maintRes,
      noticesRes,
      screensRes,
      notifsRes,
      deptsRes,
      usersRes,
      historyRes,
      settingsRes,
    ] = await Promise.all([
      superAdmin.get('/assets?limit=100'),
      superAdmin.get('/assignments?limit=100'),
      superAdmin.get('/maintenance?limit=100'),
      superAdmin.get('/notices?limit=100'),
      superAdmin.get('/display-screens?limit=100'),
      superAdmin.get('/notifications?limit=100'),
      superAdmin.get('/departments?limit=100'),
      superAdmin.get('/users?limit=100'),
      superAdmin.get('/history?limit=100'),
      superAdmin.get('/settings'),
    ]);

    assert(assetsRes.data?.success && Array.isArray(assetsRes.data?.data), 'Assets API loads successfully');
    assert(assignmentsRes.data?.success && Array.isArray(assignmentsRes.data?.data), 'Assignments API loads successfully');
    assert(maintRes.data?.success && Array.isArray(maintRes.data?.data), 'Maintenance Tickets API loads successfully');
    assert(noticesRes.data?.success && Array.isArray(noticesRes.data?.data), 'Notices API loads successfully');
    assert(screensRes.data?.success && Array.isArray(screensRes.data?.data), 'Display Screens API loads successfully');
    assert(notifsRes.data?.success && Array.isArray(notifsRes.data?.data?.notifications), 'Notifications API loads successfully');
    assert(deptsRes.data?.success && Array.isArray(deptsRes.data?.data), 'Departments API loads successfully');
    assert(usersRes.data?.success && Array.isArray(usersRes.data?.data), 'Users API loads successfully');
    assert(historyRes.data?.success && Array.isArray(historyRes.data?.data), 'Asset History API loads successfully');
    assert(settingsRes.data?.success && settingsRes.data?.data?.institutionName, 'System Settings API loads successfully');

    console.log(`    -> Loaded: ${assetsRes.data.data.length} assets, ${assignmentsRes.data.data.length} assignments, ${deptsRes.data.data.length} depts, ${usersRes.data.data.length} users`);

    // -------------------------------------------------------------
    // TEST 3: Cross-Module Lifecycle & State Preservation Workflow
    // -------------------------------------------------------------
    console.log('\n[3/6] Testing End-to-End Asset Lifecycle Workflow...');
    const cseDept = deptsRes.data.data.find((d) => d.code === 'CSE') || deptsRes.data.data[0];
    const facultyUser = usersRes.data.data.find((u) => u.role === 'Faculty') || usersRes.data.data[1];

    // Step A: Create test asset
    const newAssetPayload = {
      assetCode: `AST-TEST-${Date.now().toString().slice(-4)}`,
      name: 'Integration Test Workstation',
      category: 'Desktops',
      department: cseDept._id,
      brand: 'Dell',
      model: 'Precision 3660',
      serialNumber: `SN-TEST-${Date.now()}`,
      status: 'Available',
      condition: 'New',
      location: { building: 'Academic Block A', room: 'Lab 305' },
    };
    const createAssetRes = await superAdmin.post('/assets', newAssetPayload);
    assert(createAssetRes.status === 201, 'Asset created with status 201', JSON.stringify(createAssetRes.data));
    const createdAssetId = createAssetRes.data?.data?._id;

    // Step B: Assign asset to faculty user
    const assignPayload = {
      assignmentCode: `ASN-TEST-${Date.now().toString().slice(-4)}`,
      asset: createdAssetId,
      assignedToUser: facultyUser._id,
      assignType: 'Faculty',
      purpose: 'End-to-End Integration Testing',
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
    };
    const assignRes = await superAdmin.post('/assignments', assignPayload);
    assert(assignRes.status === 201, 'Asset assigned successfully', JSON.stringify(assignRes.data));
    const createdAssignId = assignRes.data?.data?._id;

    // Verify asset transitioned to Assigned
    const assetAfterAssign = await superAdmin.get(`/assets/${createdAssetId}`);
    assert(assetAfterAssign.data?.data?.status === 'Assigned', 'Asset status transitioned to Assigned');

    // Step C: Log maintenance request for assigned asset
    const maintPayload = {
      ticketCode: `MNT-TEST-${Date.now().toString().slice(-4)}`,
      asset: createdAssetId,
      issue: 'Routine firmware calibration check',
      type: 'Preventive',
      priority: 'Low',
    };
    const maintTicketRes = await superAdmin.post('/maintenance', maintPayload);
    assert(maintTicketRes.status === 201, 'Maintenance ticket created', JSON.stringify(maintTicketRes.data));
    const createdTicketId = maintTicketRes.data?.data?._id;

    // Verify asset transitioned to Under Maintenance
    const assetUnderMaint = await superAdmin.get(`/assets/${createdAssetId}`);
    assert(assetUnderMaint.data?.data?.status === 'Under Maintenance', 'Asset status transitioned to Under Maintenance');

    // Step D: Complete maintenance ticket -> State Preservation: Reverts to Assigned because active assignment exists!
    const completeTicketRes = await superAdmin.post(`/maintenance/${createdTicketId}/complete`, {
      resolutionNotes: 'Calibration completed successfully',
      actualCost: 150,
    });
    assert(completeTicketRes.status === 200, 'Maintenance completed successfully');

    const assetAfterMaint = await superAdmin.get(`/assets/${createdAssetId}`);
    assert(
      assetAfterMaint.data?.data?.status === 'Assigned',
      'State Preservation: Asset reverted to Assigned because active assignment exists'
    );

    // Step E: Return the asset -> Should now transition to Available
    const returnRes = await superAdmin.post(`/assignments/${createdAssignId}/return`, {
      returnCondition: 'Good',
      returnNotes: 'Integration test return verified',
    });
    assert(returnRes.status === 200, 'Asset return processed');

    const assetAfterReturn = await superAdmin.get(`/assets/${createdAssetId}`);
    assert(assetAfterReturn.data?.data?.status === 'Available', 'Asset transitioned to Available after return');

    // Verify history events were automatically generated
    const historyCheck = await superAdmin.get(`/history?asset=${createdAssetId}`);
    assert(
      historyCheck.data?.data?.length >= 4,
      `Lifecycle history logged: ${historyCheck.data?.data?.length} automatic audit events`
    );

    // -------------------------------------------------------------
    // TEST 4: Notice to Display Screen Distribution
    // -------------------------------------------------------------
    console.log('\n[4/6] Testing Notice & Display Screen Integration...');
    const noticePayload = {
      noticeCode: `NTC-TEST-${Date.now().toString().slice(-4)}`,
      title: 'Integration Test Campus Notice',
      description: 'Testing live notice distribution to smart signage screens',
      category: 'Academic',
      priority: 'Urgent',
      status: 'Published',
      audience: 'All',
      department: cseDept._id,
      publishDate: new Date().toISOString(),
      expiryDate: new Date(Date.now() + 15 * 86400000).toISOString(),
    };
    const noticeRes = await superAdmin.post('/notices', noticePayload);
    assert(noticeRes.status === 201, 'Notice created successfully', JSON.stringify(noticeRes.data));
    const createdNoticeId = noticeRes.data?.data?._id;

    const screenPayload = {
      screenCode: `SCR-TEST-${Date.now().toString().slice(-4)}`,
      name: 'Integration Test Signage Display',
      building: 'Academic Block A',
      location: '1st Floor Atrium',
      department: cseDept._id,
      type: 'Smart TV',
      status: 'Online',
    };
    const screenRes = await superAdmin.post('/display-screens', screenPayload);
    assert(screenRes.status === 201, 'Display screen created successfully', JSON.stringify(screenRes.data));
    const createdScreenId = screenRes.data?.data?._id;

    // Update screen playlist with the notice
    const updatePlaylistRes = await superAdmin.put(`/display-screens/${createdScreenId}/playlist`, {
      playlist: [{ noticeId: createdNoticeId, durationSeconds: 20, order: 1 }],
    });
    assert(updatePlaylistRes.status === 200, 'Display screen playlist updated with notice');
    const playlistItems = updatePlaylistRes.data?.data?.playlist || updatePlaylistRes.data?.data?.assignedNotices || [];
    assert(
      playlistItems.some((n) => (n.noticeId?._id || n.noticeId) === createdNoticeId),
      'Assigned notice verified in screen playlist'
    );

    // Delete notice -> check cascade purge from screen playlist
    await superAdmin.delete(`/notices/${createdNoticeId}`);
    const screenAfterPurge = await superAdmin.get(`/display-screens/${createdScreenId}`);
    const purgedItems = screenAfterPurge.data?.data?.playlist || screenAfterPurge.data?.data?.assignedNotices || [];
    assert(
      !purgedItems.some((n) => (n.noticeId?._id || n.noticeId) === createdNoticeId),
      'Cascade purge: Notice automatically removed from screen playlist on deletion'
    );

    // -------------------------------------------------------------
    // TEST 5: Department Admin RBAC & Scope Isolation
    // -------------------------------------------------------------
    console.log('\n[5/6] Testing Department Admin RBAC Isolation...');
    const deptLoginRes = await deptAdmin.post('/auth/login', {
      email: 'ananya.kulkarni@smartcampus.edu',
      password: 'Admin@1234',
    });
    assert(deptLoginRes.status === 200, 'Department Admin login successful');

    const itDept = deptsRes.data.data.find((d) => d.code === 'IT');
    if (itDept) {
      const forbiddenRes = await deptAdmin.post('/assets', {
        assetCode: `AST-FORBIDDEN-${Date.now().toString().slice(-4)}`,
        name: 'Forbidden Cross-Department Asset',
        category: 'Desktops',
        department: itDept._id,
        brand: 'HP',
        model: 'EliteDesk',
        serialNumber: `SN-FORBID-${Date.now()}`,
        location: { building: 'Block B', room: 'IT Lab' },
      });
      assert(forbiddenRes.status === 403, 'RBAC Enforced: 403 Forbidden on cross-department asset creation');
    }

    // -------------------------------------------------------------
    // TEST 6: MongoDB Persistence Verification
    // -------------------------------------------------------------
    console.log('\n[6/6] Verifying Direct MongoDB Persistence...');
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_campus_ams';
    await mongoose.connect(mongoUri);

    const assetCollection = mongoose.connection.collection('assets');
    const persistedAsset = await assetCollection.findOne({ _id: new mongoose.Types.ObjectId(createdAssetId) });
    assert(persistedAsset !== null, 'Asset document verified directly in MongoDB collection');
    assert(persistedAsset?.status === 'Available', 'Persisted status matches MongoDB state (Available)');

    // Clean up test documents
    await superAdmin.delete(`/assets/${createdAssetId}`);
    await superAdmin.delete(`/display-screens/${createdScreenId}`);
    await mongoose.disconnect();

  } catch (err) {
    console.error('\nFatal Error in Integration Test Suite:');
    console.error(err.message, err.stack);
    failedTests++;
  }

  console.log('\n================================================================');
  console.log(`  VERIFICATION RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('================================================================');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
