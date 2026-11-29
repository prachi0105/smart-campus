import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Eye } from 'lucide-react';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import studentService from '../../services/studentService';
import { SEMESTER_ROMAN, calculateProfileCompletion } from '../../utils/studentHelpers';
import { exportToCsv } from '../../utils/exportCsv';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import DataTable from '../../components/tables/DataTable';
import UserAvatar from '../../components/common/UserAvatar';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const PAGE_SIZE = 8;

export default function StudentDirectory() {
  const { departments } = useAppState();
  const toast = useToast();
  const navigate = useNavigate();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [eligibilityFilter, setEligibilityFilter] = useState('all');
  const [minCgpa, setMinCgpa] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await studentService.list({ limit: 200 });
      setStudents(res?.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load student directory');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const enriched = useMemo(
    () =>
      students.map((s) => ({
        ...s,
        studentName: s.user?.name || 'Student',
        enrollment: s.personal?.enrollmentNumber || s.user?.userCode || '—',
        deptCode: s.academic?.department?.code || '—',
        branch: s.academic?.branch || '—',
        semester: s.academic?.currentSemester || '—',
        batch: s.academic?.batch || '—',
        cgpa: s.academic?.currentCgpa,
        eligibility: s.placement?.eligibilityStatus || 'Eligible',
        completionPct: calculateProfileCompletion(s).percentage,
      })),
    [students]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sk = skillFilter.trim().toLowerCase();
    return enriched.filter((s) => {
      const matchSearch =
        !q ||
        s.studentName.toLowerCase().includes(q) ||
        s.enrollment.toLowerCase().includes(q) ||
        s.branch.toLowerCase().includes(q) ||
        (s.user?.email || '').toLowerCase().includes(q);
      const matchDept =
        deptFilter === 'all' || String(s.academic?.department?._id || '') === deptFilter;
      const matchSem = semesterFilter === 'all' || s.semester === semesterFilter;
      const matchElig = eligibilityFilter === 'all' || s.eligibility === eligibilityFilter;
      const matchCgpa = !minCgpa || (s.cgpa != null && Number(s.cgpa) >= Number(minCgpa));
      const matchSkill =
        !sk || (s.skills || []).some((item) => item.name.toLowerCase().includes(sk));
      return matchSearch && matchDept && matchSem && matchElig && matchCgpa && matchSkill;
    });
  }, [enriched, search, deptFilter, semesterFilter, eligibilityFilter, minCgpa, skillFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const kpis = useMemo(() => {
    const eligible = enriched.filter((s) => s.eligibility === 'Eligible').length;
    const withCgpa = enriched.filter((s) => s.cgpa != null);
    const avgCgpa = withCgpa.length
      ? (withCgpa.reduce((acc, s) => acc + Number(s.cgpa), 0) / withCgpa.length).toFixed(2)
      : '—';
    const avgComp = enriched.length
      ? Math.round(enriched.reduce((acc, s) => acc + s.completionPct, 0) / enriched.length)
      : 0;
    return { total: enriched.length, eligible, avgCgpa, avgComp };
  }, [enriched]);

  const handleExport = () => {
    exportToCsv({
      filename: 'campus-students-directory.csv',
      headers: [
        'Name',
        'Enrollment',
        'Department',
        'Branch',
        'Semester',
        'Batch',
        'CGPA',
        'Completion %',
        'Placement Status',
      ],
      rows: filtered.map((s) => [
        s.studentName,
        s.enrollment,
        s.deptCode,
        s.branch,
        s.semester,
        s.batch,
        s.cgpa ?? 'Pending',
        `${s.completionPct}%`,
        s.eligibility,
      ]),
    });
    toast.success(`Exported ${filtered.length} student record(s).`);
  };

  const columns = [
    {
      key: 'studentName',
      label: 'Student',
      render: (s) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar name={s.studentName} avatarUrl={s.user?.avatarUrl} sizeClass="w-8 h-8" textClass="text-xs" />
          <div>
            <p className="font-title text-title-sm text-light-on-surface">{s.studentName}</p>
            <p className="font-mono text-[11px] text-light-on-surface-variant">{s.enrollment}</p>
          </div>
        </div>
      ),
    },
    { key: 'deptCode', label: 'Dept' },
    { key: 'branch', label: 'Branch' },
    { key: 'semester', label: 'Sem' },
    { key: 'batch', label: 'Batch' },
    {
      key: 'cgpa',
      label: 'CGPA',
      render: (s) => <span className="font-semibold text-blue-700 tabular-nums">{s.cgpa ?? 'Pending'}</span>,
    },
    {
      key: 'completionPct',
      label: 'Profile',
      render: (s) => <span className="tabular-nums">{s.completionPct}%</span>,
    },
    {
      key: 'eligibility',
      label: 'Placement',
      render: (s) => <StatusBadge label={s.eligibility} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (s) => (
        <button
          type="button"
          onClick={() => navigate(`/students/${s._id}`)}
          className="h-8 px-2.5 rounded-md border border-light-outline-variant bg-white hover:bg-slate-50 inline-flex items-center gap-1 font-label text-label-sm"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant mb-1">
            <Link to="/" className="hover:text-light-primary">Dashboard</Link>
            <span>/</span>
            <span className="text-light-on-surface font-medium">Student Directory</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Student Directory</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Browse academic profiles, skills, CGPA, and placement readiness.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="h-9 px-3.5 rounded-lg border border-light-outline-variant bg-white hover:bg-slate-50 inline-flex items-center gap-1.5 font-label text-label-lg"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Students" value={kpis.total} icon="school" iconTone="primary" />
        <StatCard title="Placement Eligible" value={kpis.eligible} icon="verified" iconTone="success" />
        <StatCard title="Average CGPA" value={kpis.avgCgpa} icon="grade" iconTone="info" />
        <StatCard title="Avg Profile Completion" value={`${kpis.avgComp}%`} icon="analytics" iconTone="warning" />
      </div>

      <div className="bg-white border border-light-outline-variant rounded-xl p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar
            value={search}
            onChange={(v) => { setSearch(v); setCurrentPage(1); }}
            placeholder="Search name, enrollment, branch..."
            className="w-full sm:w-64"
          />
          <FilterDropdown
            label="Department"
            value={deptFilter}
            onChange={(v) => { setDeptFilter(v); setCurrentPage(1); }}
            options={[
              { value: 'all', label: 'All Departments' },
              ...departments.map((d) => ({ value: d._id || d.id, label: d.code })),
            ]}
          />
          <FilterDropdown
            label="Semester"
            value={semesterFilter}
            onChange={(v) => { setSemesterFilter(v); setCurrentPage(1); }}
            options={[
              { value: 'all', label: 'All Semesters' },
              ...SEMESTER_ROMAN.map((s) => ({ value: s, label: `Sem ${s}` })),
            ]}
          />
          <FilterDropdown
            label="Placement"
            value={eligibilityFilter}
            onChange={(v) => { setEligibilityFilter(v); setCurrentPage(1); }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'Eligible', label: 'Eligible' },
              { value: 'Placed', label: 'Placed' },
              { value: 'Higher Studies', label: 'Higher Studies' },
            ]}
          />
          <input
            type="number"
            step="0.1"
            min="0"
            max="10"
            placeholder="Min CGPA"
            value={minCgpa}
            onChange={(e) => { setMinCgpa(e.target.value); setCurrentPage(1); }}
            className="h-9 w-28 px-3 rounded-md border border-light-outline-variant text-sm"
          />
          <input
            type="text"
            placeholder="Filter by skill (e.g. React)"
            value={skillFilter}
            onChange={(e) => { setSkillFilter(e.target.value); setCurrentPage(1); }}
            className="h-9 w-44 px-3 rounded-md border border-light-outline-variant text-sm"
          />
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <LoadingSpinner label="Loading students..." />
          </div>
        ) : (
          <>
            <DataTable columns={columns} data={paged} emptyMessage="No students match your filters." />
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
