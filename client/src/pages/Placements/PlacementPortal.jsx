import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import placementService from '../../services/placementService';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import SearchBar from '../../components/common/SearchBar';

function fmtDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PlacementPortal() {
  const { currentUser, departments, users, myStudentProfile } = useAppState();
  const toast = useToast();

  const role = currentUser?.role;
  const isStudent = role === 'Student';
  const isSuperAdmin = role === 'Super Admin';
  const isDeptAdmin = role === 'Department Admin';
  const canCreateDrive = isSuperAdmin || isDeptAdmin;
  const canTrackDrives = !isStudent;

  const [loading, setLoading] = useState(true);
  const [opportunities, setOpportunities] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState('all');

  // Modals
  const [detailOpp, setDetailOpp] = useState(null);
  const [applyOpp, setApplyOpp] = useState(null);
  const [applyAnswers, setApplyAnswers] = useState({});
  const [applySubmitting, setApplySubmitting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [oppForm, setOppForm] = useState({
    companyName: '',
    jobRole: '',
    description: '',
    opportunityType: 'Full-time',
    location: '',
    workMode: 'On-site',
    eligibleDepartments: [],
    eligibleBranches: '',
    eligibleSemesters: 'VII, VIII',
    minimumCGPA: '0',
    maxBacklogs: '0',
    requiredSkills: '',
    salary: '',
    stipend: '',
    selectionProcess: '',
    registrationType: 'Internal',
    externalRegistrationUrl: '',
    deadline: '',
    assignedFaculty: [],
    status: 'Published',
  });

  // Tracking modal (Faculty / HOD / Admin)
  const [trackingData, setTrackingData] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingFilter, setTrackingFilter] = useState('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isStudent) {
        const [oppRes, appRes] = await Promise.all([
          placementService.getEligible(),
          placementService.getMyApplications(),
        ]);
        setOpportunities(oppRes?.data || []);
        setMyApps(appRes?.data || []);
      } else {
        const [oppRes, anaRes] = await Promise.all([
          placementService.list(),
          placementService.getAnalytics().catch(() => null),
        ]);
        setOpportunities(oppRes?.data || []);
        setAnalytics(anaRes?.data || null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load placement portal');
    } finally {
      setLoading(false);
    }
  }, [isStudent, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredOpportunities = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const weekLater = new Date(now.getTime() + 7 * 86400000);

    return opportunities.filter((opp) => {
      const matchSearch =
        !q ||
        opp.companyName.toLowerCase().includes(q) ||
        opp.jobRole.toLowerCase().includes(q) ||
        (opp.location || '').toLowerCase().includes(q);
      if (!matchSearch) return false;

      if (filterTab === 'internships') return opp.opportunityType.includes('Internship');
      if (filterTab === 'fulltime') return opp.opportunityType === 'Full-time';
      if (filterTab === 'training') return opp.opportunityType === 'Training';
      if (filterTab === 'eligible') return opp.eligible !== false;
      if (filterTab === 'registered') return Boolean(opp.myApplication);
      if (filterTab === 'upcoming') {
        const dl = new Date(opp.deadline);
        return opp.status === 'Published' && dl >= now && dl <= weekLater;
      }
      if (filterTab === 'closed') return opp.status === 'Closed' || opp.status === 'Cancelled';
      return true;
    });
  }, [opportunities, search, filterTab]);

  const handleOpenApply = (opp) => {
    if (opp.registrationType === 'External') {
      // Log external link opened without marking verified/registered
      placementService.apply(opp._id, { externalAction: 'opened' }).catch(() => {});
      if (opp.externalRegistrationUrl) {
        window.open(opp.externalRegistrationUrl, '_blank', 'noopener,noreferrer');
      }
      loadData();
      toast.info('External portal opened. Click "Mark as Submitted" after completing the external form.');
      return;
    }
    setApplyAnswers({});
    setApplyOpp(opp);
  };

  const handleMarkExternalSubmitted = async (opp) => {
    try {
      const res = await placementService.apply(opp._id, { externalAction: 'submitted' });
      toast.success(res?.message || 'Marked as submitted. Awaiting faculty verification.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update external status');
    }
  };

  const handleSubmitInternalApply = async (e) => {
    e.preventDefault();
    if (!applyOpp) return;
    setApplySubmitting(true);
    try {
      const res = await placementService.apply(applyOpp._id, { answers: applyAnswers });
      toast.success(res?.message || 'Application submitted!');
      setApplyOpp(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Application failed');
    } finally {
      setApplySubmitting(false);
    }
  };

  const handleCreateOpportunity = async (e) => {
    e.preventDefault();
    if (!oppForm.companyName.trim() || !oppForm.jobRole.trim() || !oppForm.deadline) {
      toast.error('Company name, job role, and deadline are required.');
      return;
    }
    setCreating(true);
    try {
      await placementService.create({
        ...oppForm,
        eligibleBranches: oppForm.eligibleBranches.split(',').map((s) => s.trim()).filter(Boolean),
        eligibleSemesters: oppForm.eligibleSemesters.split(',').map((s) => s.trim()).filter(Boolean),
        requiredSkills: oppForm.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        minimumCGPA: Number(oppForm.minimumCGPA || 0),
        maxBacklogs: Number(oppForm.maxBacklogs || 0),
      });
      toast.success('Placement opportunity created!');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create opportunity');
    } finally {
      setCreating(false);
    }
  };

  const openTracking = async (opp) => {
    setTrackingLoading(true);
    setTrackingFilter('all');
    try {
      const res = await placementService.getTracking(opp._id);
      setTrackingData(res?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load tracking');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleVerify = async (appId, decision) => {
    try {
      await placementService.verifyApplication(appId, { verificationStatus: decision });
      toast.success(`Application marked ${decision}.`);
      if (trackingData?.opportunity) openTracking(trackingData.opportunity);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed');
    }
  };

  const handleSendReminders = async (oppId) => {
    try {
      const res = await placementService.remindPending(oppId);
      toast.success(res?.message || 'Reminders sent.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reminders');
    }
  };

  const trackedStudents = useMemo(() => {
    const list = trackingData?.students || [];
    if (trackingFilter === 'registered') return list.filter((s) => s.registrationStatus !== 'Not Registered');
    if (trackingFilter === 'not_registered') return list.filter((s) => s.registrationStatus === 'Not Registered');
    if (trackingFilter === 'awaiting') return list.filter((s) => s.registrationStatus === 'Awaiting Confirmation');
    if (trackingFilter === 'verified') return list.filter((s) => s.verificationStatus === 'Verified');
    if (trackingFilter === 'rejected') return list.filter((s) => s.verificationStatus === 'Rejected');
    if (trackingFilter === 'missing_docs') return list.filter((s) => !s.hasResume);
    return list;
  }, [trackingData, trackingFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant mb-1">
            <Link to="/" className="hover:text-light-primary">Dashboard</Link>
            <span>/</span>
            <span className="text-light-on-surface font-medium">Placement & Internship</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Placement & Internship Management
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isStudent
              ? 'Discover eligible drives, apply directly, and track your application status.'
              : 'Publish company drives, track eligible student registrations, and send reminders.'}
          </p>
        </div>

        {canCreateDrive && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-label text-label-md inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Opportunity</span>
          </button>
        )}
      </div>

      {/* Admin / Faculty Analytics */}
      {canTrackDrives && analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Active Opportunities" value={analytics.activeOpportunities} icon="work" iconTone="primary" />
          <StatCard title="Total Drives" value={analytics.totalOpportunities} icon="business" iconTone="info" />
          <StatCard title="Total Registrations" value={analytics.totalRegistrations} icon="how_to_reg" iconTone="success" />
          <StatCard title="Verified Applications" value={analytics.verifiedRegistrations} icon="verified" iconTone="warning" />
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-light-outline-variant rounded-xl p-4 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(isStudent
              ? [
                  ['all', 'All'],
                  ['eligible', 'Eligible for Me'],
                  ['internships', 'Internships'],
                  ['fulltime', 'Full-time'],
                  ['training', 'Training'],
                  ['registered', 'Registered'],
                  ['upcoming', 'Upcoming Deadlines'],
                  ['closed', 'Closed'],
                ]
              : [
                  ['all', 'All Drives'],
                  ['internships', 'Internships'],
                  ['fulltime', 'Full-time'],
                  ['upcoming', 'Closing Soon'],
                  ['closed', 'Closed'],
                ]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterTab(key)}
                className={`px-3 py-1.5 rounded-full font-label text-xs border transition-colors ${
                  filterTab === key
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-light-on-surface-variant border-light-outline-variant hover:border-blue-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search company, role, location..."
            className="w-full md:w-64"
          />
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Loading opportunities..." />
          </div>
        ) : filteredOpportunities.length === 0 ? (
          <EmptyState
            icon="work_off"
            title="No Opportunities Found"
            description="No placement or internship drives match your current filter."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredOpportunities.map((opp) => {
              const app = opp.myApplication;
              const isClosed = opp.status === 'Closed' || opp.status === 'Cancelled';
              return (
                <article
                  key={opp._id}
                  className="p-5 rounded-xl border border-light-outline-variant bg-slate-50/50 hover:border-blue-300 transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-base shrink-0">
                          {opp.companyLogo ? (
                            <img src={opp.companyLogo} alt={opp.companyName} className="w-full h-full object-cover rounded-xl" />
                          ) : (
                            opp.companyName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <h3 className="font-title text-title-md text-light-on-surface">{opp.companyName}</h3>
                          <p className="font-body text-sm text-blue-700 font-medium">{opp.jobRole}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge label={opp.opportunityType} tone="primary" />
                        <StatusBadge label={opp.status} />
                      </div>
                    </div>

                    <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">
                      {opp.description}
                    </p>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-light-on-surface-variant">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {opp.location || 'Campus'} ({opp.workMode})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Deadline: {fmtDate(opp.deadline)}
                      </span>
                      <span>Min CGPA: <strong>{opp.minimumCGPA || 'Any'}</strong></span>
                      {(opp.salary || opp.stipend) && (
                        <span>Compensation: <strong>{opp.salary || opp.stipend}</strong></span>
                      )}
                    </div>

                    {isStudent && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {opp.eligible ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                            Eligible
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-medium">
                            Not Eligible
                          </span>
                        )}
                        {app && <StatusBadge label={app.registrationStatus} tone="info" />}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() => setDetailOpp(opp)}
                      className="h-8 px-3 rounded-lg border border-light-outline-variant bg-white hover:bg-slate-50 font-label text-xs"
                    >
                      View Details
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {isStudent && !isClosed && opp.eligible && !app && (
                        <button
                          type="button"
                          onClick={() => handleOpenApply(opp)}
                          className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-label text-xs inline-flex items-center gap-1"
                        >
                          <span>{opp.registrationType === 'External' ? 'Register Externally' : 'Register Now'}</span>
                          {opp.registrationType === 'External' && <ExternalLink className="w-3 h-3" />}
                        </button>
                      )}

                      {isStudent && app?.registrationStatus === 'External Link Opened' && !isClosed && (
                        <button
                          type="button"
                          onClick={() => handleMarkExternalSubmitted(opp)}
                          className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-label text-xs"
                        >
                          Mark as Submitted
                        </button>
                      )}

                      {canTrackDrives && (
                        <button
                          type="button"
                          onClick={() => openTracking(opp)}
                          className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-label text-xs inline-flex items-center gap-1"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Track Registrations</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Student Application History */}
      {isStudent && myApps.length > 0 && (
        <section className="bg-white border border-light-outline-variant rounded-xl p-5 shadow-xs space-y-3">
          <h2 className="font-title text-title-md text-light-on-surface">My Applications</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-light-outline-variant">
                <tr>
                  <th className="px-3 py-2 font-semibold">App ID</th>
                  <th className="px-3 py-2 font-semibold">Company</th>
                  <th className="px-3 py-2 font-semibold">Role</th>
                  <th className="px-3 py-2 font-semibold">Method</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {myApps.map((a) => (
                  <tr key={a._id}>
                    <td className="px-3 py-2 font-mono text-xs">{a.applicationId}</td>
                    <td className="px-3 py-2 font-medium">{a.opportunityId?.companyName || '—'}</td>
                    <td className="px-3 py-2">{a.opportunityId?.jobRole || '—'}</td>
                    <td className="px-3 py-2">{a.registrationMethod}</td>
                    <td className="px-3 py-2"><StatusBadge label={a.registrationStatus} /></td>
                    <td className="px-3 py-2"><StatusBadge label={a.verificationStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Opportunity Details Modal */}
      <Modal
        isOpen={Boolean(detailOpp)}
        onClose={() => setDetailOpp(null)}
        title={detailOpp ? `${detailOpp.companyName} — ${detailOpp.jobRole}` : ''}
        subtitle={detailOpp?.opportunityType}
        maxWidth="max-w-xl"
      >
        {detailOpp && (
          <div className="space-y-4 text-sm">
            <p className="text-light-on-surface whitespace-pre-line">{detailOpp.description}</p>
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-light-outline-variant text-xs">
              <div><span className="text-light-on-surface-variant">Min CGPA:</span> <strong>{detailOpp.minimumCGPA || 0}</strong></div>
              <div><span className="text-light-on-surface-variant">Max Backlogs:</span> <strong>{detailOpp.maxBacklogs ?? 0}</strong></div>
              <div><span className="text-light-on-surface-variant">Registration:</span> <strong>{detailOpp.registrationType}</strong></div>
              <div><span className="text-light-on-surface-variant">Deadline:</span> <strong>{fmtDate(detailOpp.deadline)}</strong></div>
            </div>
            {detailOpp.selectionProcess && (
              <div>
                <p className="font-semibold text-xs mb-1">Selection Process</p>
                <p className="text-xs text-light-on-surface-variant">{detailOpp.selectionProcess}</p>
              </div>
            )}
            {detailOpp.eligibilityReasons?.length > 0 && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                <strong>Ineligibility Reasons:</strong> {detailOpp.eligibilityReasons.join('; ')}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Internal Student Registration Modal */}
      <Modal
        isOpen={Boolean(applyOpp)}
        onClose={() => setApplyOpp(null)}
        title={applyOpp ? `Register: ${applyOpp.companyName}` : 'Register'}
        subtitle={applyOpp?.jobRole}
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => setApplyOpp(null)} className="h-9 px-4 rounded-lg border border-light-outline-variant text-sm">Cancel</button>
            <button type="submit" form="internal-apply-form" disabled={applySubmitting} className="h-9 px-4 rounded-lg bg-blue-600 text-white text-sm">
              {applySubmitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </>
        }
      >
        {applyOpp && (
          <form id="internal-apply-form" onSubmit={handleSubmitInternalApply} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-light-outline-variant grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-light-on-surface-variant">Name:</span> <strong>{currentUser?.name}</strong></div>
              <div><span className="text-light-on-surface-variant">Enrollment:</span> <strong>{myStudentProfile?.personal?.enrollmentNumber || '—'}</strong></div>
              <div><span className="text-light-on-surface-variant">Branch:</span> <strong>{myStudentProfile?.academic?.branch || '—'}</strong></div>
              <div><span className="text-light-on-surface-variant">CGPA:</span> <strong>{myStudentProfile?.academic?.currentCgpa ?? '—'}</strong></div>
            </div>

            {(applyOpp.dynamicFormFields || []).map((field) => (
              <div key={field.key}>
                <label className="block font-label text-xs mb-1">
                  {field.label} {field.required && <span className="text-light-error">*</span>}
                </label>
                <input
                  type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'}
                  required={field.required}
                  value={applyAnswers[field.key] || ''}
                  onChange={(e) => setApplyAnswers((p) => ({ ...p, [field.key]: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm"
                />
              </div>
            ))}
          </form>
        )}
      </Modal>

      {/* Create Opportunity Modal (T&P / Super Admin) */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Publish Placement / Internship Opportunity"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="h-9 px-4 rounded-lg border border-light-outline-variant text-sm">Cancel</button>
            <button type="submit" form="create-opp-form" disabled={creating} className="h-9 px-4 rounded-lg bg-blue-600 text-white text-sm">
              {creating ? 'Publishing...' : 'Save Opportunity'}
            </button>
          </>
        }
      >
        <form id="create-opp-form" onSubmit={handleCreateOpportunity} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" required placeholder="Company Name *" value={oppForm.companyName} onChange={(e) => setOppForm((p) => ({ ...p, companyName: e.target.value }))} className="h-9 px-3 rounded-lg border border-light-outline-variant text-sm" />
            <input type="text" required placeholder="Job Role *" value={oppForm.jobRole} onChange={(e) => setOppForm((p) => ({ ...p, jobRole: e.target.value }))} className="h-9 px-3 rounded-lg border border-light-outline-variant text-sm" />
          </div>
          <textarea required rows={3} placeholder="Job Description *" value={oppForm.description} onChange={(e) => setOppForm((p) => ({ ...p, description: e.target.value }))} className="w-full p-3 rounded-lg border border-light-outline-variant text-sm" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <select value={oppForm.opportunityType} onChange={(e) => setOppForm((p) => ({ ...p, opportunityType: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-sm">
              <option value="Full-time">Full-time</option>
              <option value="Internship">Internship</option>
              <option value="Internship + PPO">Internship + PPO</option>
              <option value="Training">Training</option>
            </select>
            <select value={oppForm.registrationType} onChange={(e) => setOppForm((p) => ({ ...p, registrationType: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-sm">
              <option value="Internal">Internal Website Form</option>
              <option value="External">External Link (Google Form / Portal)</option>
            </select>
            <input type="date" required value={oppForm.deadline} onChange={(e) => setOppForm((p) => ({ ...p, deadline: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-sm" />
          </div>
          {oppForm.registrationType === 'External' && (
            <input type="url" placeholder="External Registration URL (https://...)" value={oppForm.externalRegistrationUrl} onChange={(e) => setOppForm((p) => ({ ...p, externalRegistrationUrl: e.target.value }))} className="w-full h-9 px-3 rounded-lg border border-light-outline-variant text-sm" />
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input type="text" placeholder="Location" value={oppForm.location} onChange={(e) => setOppForm((p) => ({ ...p, location: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-xs" />
            <input type="text" placeholder="Salary / Stipend" value={oppForm.salary} onChange={(e) => setOppForm((p) => ({ ...p, salary: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-xs" />
            <input type="number" step="0.1" placeholder="Min CGPA" value={oppForm.minimumCGPA} onChange={(e) => setOppForm((p) => ({ ...p, minimumCGPA: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-xs" />
            <input type="number" placeholder="Max Backlogs" value={oppForm.maxBacklogs} onChange={(e) => setOppForm((p) => ({ ...p, maxBacklogs: e.target.value }))} className="h-9 px-2 rounded-lg border border-light-outline-variant text-xs" />
          </div>
          <div>
            <p className="text-xs font-medium mb-1">Eligible Departments (leave unchecked for All)</p>
            <div className="flex flex-wrap gap-2">
              {departments.map((d) => {
                const did = String(d._id || d.id);
                const checked = oppForm.eligibleDepartments.includes(did);
                return (
                  <label key={did} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setOppForm((p) => ({
                          ...p,
                          eligibleDepartments: e.target.checked
                            ? [...p.eligibleDepartments, did]
                            : p.eligibleDepartments.filter((id) => id !== did),
                        }))
                      }
                    />
                    <span>{d.code}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-xs font-medium mb-1">Assign Faculty Coordinators</p>
            <div className="max-h-24 overflow-y-auto flex flex-wrap gap-3">
              {users
                .filter((u) => ['Faculty', 'Department Admin'].includes(u.role))
                .map((u) => {
                  const uid = String(u._id || u.id);
                  const checked = oppForm.assignedFaculty.includes(uid);
                  return (
                    <label key={uid} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setOppForm((p) => ({
                            ...p,
                            assignedFaculty: e.target.checked
                              ? [...p.assignedFaculty, uid]
                              : p.assignedFaculty.filter((id) => id !== uid),
                          }))
                        }
                      />
                      <span>{u.name}</span>
                    </label>
                  );
                })}
            </div>
          </div>
        </form>
      </Modal>

      {/* Faculty / HOD Registration Tracking Modal */}
      <Modal
        isOpen={Boolean(trackingData) || trackingLoading}
        onClose={() => setTrackingData(null)}
        title={trackingData?.opportunity ? `Tracking: ${trackingData.opportunity.companyName}` : 'Loading Tracking...'}
        subtitle={trackingData?.opportunity?.jobRole}
        maxWidth="max-w-4xl"
      >
        {trackingLoading ? (
          <div className="py-12 flex justify-center"><LoadingSpinner label="Loading eligible & registered students..." /></div>
        ) : trackingData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-light-outline-variant">
                <p className="text-[11px] text-light-on-surface-variant">Eligible</p>
                <p className="font-bold text-base">{trackingData.stats.totalEligible}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                <p className="text-[11px] text-blue-700">Registered</p>
                <p className="font-bold text-base text-blue-800">{trackingData.stats.totalRegistered}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <p className="text-[11px] text-amber-700">Pending</p>
                <p className="font-bold text-base text-amber-800">{trackingData.stats.pendingRegistrations}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] text-emerald-700">Verified</p>
                <p className="font-bold text-base text-emerald-800">{trackingData.stats.verifiedRegistrations}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200">
                <p className="text-[11px] text-indigo-700">Completion</p>
                <p className="font-bold text-base text-indigo-800">{trackingData.stats.completionPercentage}%</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['all', 'All'],
                  ['registered', 'Registered'],
                  ['not_registered', 'Not Registered'],
                  ['awaiting', 'Pending Confirmation'],
                  ['verified', 'Verified'],
                  ['rejected', 'Rejected'],
                ].map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTrackingFilter(k)}
                    className={`px-2.5 py-1 rounded-full text-xs border ${
                      trackingFilter === k ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-light-outline-variant'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSendReminders(trackingData.opportunity._id)}
                  className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs inline-flex items-center gap-1"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>Remind Pending</span>
                </button>
                <a
                  href={placementService.getExportUrl(trackingData.opportunity._id)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="h-8 px-3 rounded-lg border border-light-outline-variant bg-white text-xs inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </a>
              </div>
            </div>

            <div className="overflow-x-auto border border-light-outline-variant rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-light-outline-variant">
                  <tr>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Enrollment</th>
                    <th className="px-3 py-2">Branch</th>
                    <th className="px-3 py-2">CGPA</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {trackedStudents.map((s) => (
                    <tr key={s.studentId}>
                      <td className="px-3 py-2 font-medium">{s.name}</td>
                      <td className="px-3 py-2 font-mono">{s.enrollmentNumber}</td>
                      <td className="px-3 py-2">{s.departmentCode} · Sem {s.semester}</td>
                      <td className="px-3 py-2">{s.cgpa ?? '—'}</td>
                      <td className="px-3 py-2"><StatusBadge label={s.registrationStatus} /></td>
                      <td className="px-3 py-2 text-right">
                        {s.application && s.verificationStatus === 'Pending' && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleVerify(s.application._id, 'Verified')}
                              className="px-2 py-1 rounded bg-emerald-600 text-white"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerify(s.application._id, 'Rejected')}
                              className="px-2 py-1 rounded bg-red-600 text-white"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
