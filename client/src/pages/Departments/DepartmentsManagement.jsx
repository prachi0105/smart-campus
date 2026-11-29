import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { exportToCsv } from '../../utils/exportCsv';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataTable from '../../components/tables/DataTable';
import DepartmentFormModal from '../../components/modals/DepartmentFormModal';
import DepartmentDetailsModal from '../../components/modals/DepartmentDetailsModal';

const INITIAL_DEPARTMENTS = [
  {
    id: 'DEPT-01',
    name: 'Computer Science & Engineering',
    code: 'CSE',
    icon: 'computer',
    hod: 'Dr. Ananya Kulkarni',
    hodContact: 'ananya.kulkarni@smartcampus.edu · Block A-204',
    faculty: 28,
    students: 210,
    assets: 145,
    status: 'Active',
    description:
      'Core computing department overseeing AI, Systems, and Software Engineering labs with high-density workstation inventory.',
    assetSummary: [
      { label: 'Workstations & Laptops', count: 92 },
      { label: 'Servers & Networking', count: 24 },
      { label: 'Smart Displays & Projectors', count: 29 },
    ],
    facultyList: ['Dr. Ananya Kulkarni (HOD)', 'Prof. Rohan Joshi (AI Lab)', 'Dr. Sneha Rao (Systems)'],
    activity: [
      '15 Dell OptiPlex workstations assigned to Lab 302 — Today, 10:15 AM',
      'Digital Notice "TechFest 2026 Hackathon" published — Yesterday',
    ],
  },
  {
    id: 'DEPT-02',
    name: 'Information Technology',
    code: 'IT',
    icon: 'dns',
    hod: 'Prof. Vikram Nair',
    hodContact: 'vikram.nair@smartcampus.edu · Block B-102',
    faculty: 18,
    students: 140,
    assets: 88,
    status: 'Active',
    description:
      'Focuses on cloud infrastructure, cybersecurity, and enterprise web systems across 4 dedicated computer labs.',
    assetSummary: [
      { label: 'Desktops & Laptops', count: 64 },
      { label: 'Cisco Routers & Switches', count: 16 },
      { label: 'Smart Notice Boards', count: 8 },
    ],
    facultyList: ['Prof. Vikram Nair (HOD)', 'Prof. Aditi Menon (Cloud)', 'Prof. Karan Malhotra (Security)'],
    activity: [
      'Quarterly QR asset audit completed (100% verified) — 2 days ago',
      'Maintenance ticket #MNT-409 resolved for Lab 104 — 4 days ago',
    ],
  },
  {
    id: 'DEPT-03',
    name: 'Electronics & Communication',
    code: 'ECE',
    icon: 'memory',
    hod: 'Dr. Meera Iyer',
    hodContact: 'meera.iyer@smartcampus.edu · Block C-301',
    faculty: 24,
    students: 125,
    assets: 92,
    status: 'Active',
    description:
      'Embedded systems, VLSI design, and signal processing laboratories equipped with precision test instrumentation.',
    assetSummary: [
      { label: 'Oscilloscopes & Signal Gens', count: 48 },
      { label: 'VLSI Workstations', count: 30 },
      { label: 'Display & Lab Projectors', count: 14 },
    ],
    facultyList: ['Dr. Meera Iyer (HOD)', 'Rajesh Verma (Sr. Lab Staff)', 'Prof. Deepak Sen (VLSI)'],
    activity: [
      '2 Digital Storage Oscilloscopes scheduled for calibration — Today, 09:00 AM',
      'New FPGA kits registered in Asset Inventory — 3 days ago',
    ],
  },
  {
    id: 'DEPT-04',
    name: 'Mechanical Engineering',
    code: 'ME',
    icon: 'precision_manufacturing',
    hod: 'Prof. Sanjay Patil',
    hodContact: 'sanjay.patil@smartcampus.edu · Workshop Block W-101',
    faculty: 20,
    students: 95,
    assets: 56,
    status: 'Active',
    description:
      'CAD/CAM, thermal engineering, and robotics workshops managing heavy machinery and simulation terminals.',
    assetSummary: [
      { label: 'CNC & Workshop Machines', count: 22 },
      { label: 'CAD Workstations', count: 26 },
      { label: 'Safety & Display Units', count: 8 },
    ],
    facultyList: ['Prof. Sanjay Patil (HOD)', 'Prof. Vivek Kulkarni (CAD)', 'Prof. Nitin Sawant (Robotics)'],
    activity: [
      'CNC Lathe #ME-042 preventive maintenance logged — Yesterday',
      'Workshop safety notice pushed to Block W screens — 5 days ago',
    ],
  },
  {
    id: 'DEPT-05',
    name: 'Civil Engineering',
    code: 'CE',
    icon: 'architecture',
    hod: 'Dr. Kavita Deshmukh',
    hodContact: 'kavita.deshmukh@smartcampus.edu · Block D-105',
    faculty: 16,
    students: 75,
    assets: 41,
    status: 'Active',
    description:
      'Structural testing, surveying, and environmental engineering labs supporting undergraduate and research projects.',
    assetSummary: [
      { label: 'Surveying Total Stations', count: 18 },
      { label: 'Material Testing Rigs', count: 15 },
      { label: 'Classroom Projectors', count: 8 },
    ],
    facultyList: ['Dr. Kavita Deshmukh (HOD)', 'Prof. Amitabh Roy (Structures)', 'Prof. Neha Gupta (Survey)'],
    activity: [
      'Total Station #CE-019 checked out for field survey — Today, 08:30 AM',
      'Semester lab schedule notice updated — 6 days ago',
    ],
  },
  {
    id: 'DEPT-06',
    name: 'Electrical Engineering',
    code: 'EE',
    icon: 'bolt',
    hod: 'Prof. Rajesh Verma',
    hodContact: 'rajesh.verma@smartcampus.edu · Block E-202',
    faculty: 14,
    students: 55,
    assets: 28,
    status: 'Inactive',
    description:
      'Power systems and high-voltage machines department currently undergoing laboratory renovation and equipment upgrade.',
    assetSummary: [
      { label: 'Power Analyzers', count: 12 },
      { label: 'Control Panel Trainers', count: 11 },
      { label: 'Lecture Hall Displays', count: 5 },
    ],
    facultyList: ['Prof. Rajesh Verma (HOD)', 'Prof. Suresh Nair (Power)'],
    activity: [
      'Department marked Inactive during Block E lab upgrade — 1 week ago',
      '11 trainer kits temporarily moved to Central Store — 2 weeks ago',
    ],
  },
  {
    id: 'DEPT-07',
    name: 'Artificial Intelligence & Data Science',
    code: 'AIDS',
    icon: 'psychology',
    hod: 'Dr. Ananya Kulkarni',
    hodContact: 'ananya.kulkarni@smartcampus.edu · Block A-305',
    faculty: 12,
    students: 90,
    assets: 64,
    status: 'Active',
    description: 'Dedicated GPU compute cluster and deep learning research laboratories.',
    assetSummary: [{ label: 'GPU Workstations', count: 48 }, { label: 'Smart Displays', count: 16 }],
    facultyList: ['Dr. Ananya Kulkarni (HOD)', 'Prof. Arjun Rao (ML)'],
    activity: ['DGX node firmware updated — 3 days ago'],
  },
  {
    id: 'DEPT-08',
    name: 'Central Library & Media Center',
    code: 'LIB',
    icon: 'menu_book',
    hod: 'Dr. Meera Iyer',
    hodContact: 'meera.iyer@smartcampus.edu · Knowledge Block',
    faculty: 6,
    students: 0,
    assets: 38,
    status: 'Active',
    description: 'Digital kiosk terminals, RFID scanners, and campus quiet-study display infrastructure.',
    assetSummary: [{ label: 'Kiosk Terminals', count: 24 }, { label: 'RFID & Barcode Scanners', count: 14 }],
    facultyList: ['Dr. Meera Iyer (Lead)', 'S. Deshpande (Chief Librarian)'],
    activity: ['4 self-checkout kiosks calibrated — 5 days ago'],
  },
];

const PAGE_SIZE = 6;

/**
 * Departments Management page accurately recreated from departments_management.html.
 */
export default function DepartmentsManagement() {
  const {
    globalSearch,
    departments,
    createDepartment,
    updateDepartment,
    deleteDepartment,
  } = useAppState();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [hodFilter, setHodFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [detailsDept, setDetailsDept] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(effectiveQuery || statusFilter !== 'all' || hodFilter !== 'all');

  const hodOptions = useMemo(
    () => Array.from(new Set(departments.map((d) => d.hod))).sort(),
    [departments]
  );

  const filteredDepartments = useMemo(() => {
    return departments.filter((d) => {
      const matchesQuery =
        !effectiveQuery ||
        d.name.toLowerCase().includes(effectiveQuery) ||
        d.code.toLowerCase().includes(effectiveQuery);
      const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
      const matchesHod = hodFilter === 'all' || d.hod === hodFilter;
      return matchesQuery && matchesStatus && matchesHod;
    });
  }, [departments, effectiveQuery, statusFilter, hodFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDepartments.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedDepartments = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredDepartments.slice(start, start + PAGE_SIZE);
  }, [filteredDepartments, safePage]);

  const kpis = useMemo(() => {
    const totalDepts = departments.length;
    const totalFaculty = departments.reduce((acc, d) => acc + (Number(d.faculty) || 0), 0) || 120;
    const totalStudents = departments.reduce((acc, d) => acc + (Number(d.students) || 0), 0) || 700;
    const totalAssets = departments.reduce((acc, d) => acc + (Number(d.assets) || 0), 0) || 450;
    return {
      totalDepts,
      totalFaculty,
      totalStudents,
      totalAssets,
    };
  }, [departments]);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setHodFilter('all');
    setCurrentPage(1);
  };

  const handleSubmitForm = async (data) => {
    if (editingDept) {
      try {
        const deptId = editingDept._id || editingDept.id;
        if (updateDepartment) {
          await updateDepartment(deptId, data);
        }
        toast.success(`Updated "${data.name}" (${data.code}).`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to update department');
      }
    } else {
      try {
        if (createDepartment) {
          await createDepartment(data);
        }
        setCurrentPage(1);
        toast.success(`Added "${data.name}" (${data.code}) to campus departments.`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to create department');
      }
    }
    setFormOpen(false);
    setEditingDept(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteDepartment) {
        await deleteDepartment(deleteTarget._id || deleteTarget.id);
      }
      if (detailsDept?.id === deleteTarget.id || detailsDept?._id === deleteTarget._id) {
        setDetailsDept(null);
      }
      toast.success(`Removed "${deleteTarget.name}" (${deleteTarget.code}) from directory.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to delete department');
    }
    setDeleteTarget(null);
  };

  const handleExportCsv = () => {
    exportToCsv({
      filename: 'campus-departments.csv',
      headers: [
        { key: 'name', label: 'Department Name' },
        { key: 'code', label: 'Code' },
        { key: 'hod', label: 'HOD' },
        { key: 'faculty', label: 'Faculty' },
        { key: 'students', label: 'Students' },
        { key: 'assets', label: 'Assets' },
        { key: 'status', label: 'Status' },
      ],
      rows: filteredDepartments,
    });
    toast.success(`Exported ${filteredDepartments.length} department records to CSV.`);
  };

  const columns = [
    {
      key: 'name',
      label: 'Department Name',
      render: (d) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {d.icon}
            </span>
          </div>
          <span className="font-title text-title-sm text-light-on-surface">{d.name}</span>
        </div>
      ),
    },
    {
      key: 'code',
      label: 'Code',
      render: (d) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface">
          <span className="font-mono text-mono-sm">{d.code}</span>
        </span>
      ),
    },
    {
      key: 'hod',
      label: 'HOD',
      render: (d) => <span className="font-body text-body-sm text-light-on-surface">{d.hod}</span>,
    },
    {
      key: 'faculty',
      label: 'Faculty',
      render: (d) => (
        <span className="font-body text-body-sm text-light-on-surface tabular-nums">{d.faculty}</span>
      ),
    },
    {
      key: 'students',
      label: 'Students',
      render: (d) => (
        <span className="font-body text-body-sm text-light-on-surface tabular-nums">{d.students}</span>
      ),
    },
    {
      key: 'assets',
      label: 'Assets',
      render: (d) => (
        <span className="font-body text-body-sm text-light-on-surface tabular-nums">{d.assets}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (d) => <StatusBadge label={d.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (d) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setDetailsDept(d)}
            aria-label={`View ${d.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              visibility
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingDept(d);
              setFormOpen(true);
            }}
            aria-label={`Edit ${d.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(d)}
            aria-label={`Delete ${d.name}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete
            </span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-light-on-surface-variant">
            <Link to="/" className="hover:text-light-primary transition-colors duration-state-change">
              <span className="font-label text-label-md">Dashboard</span>
            </Link>
            <span className="font-label text-label-md text-light-outline">/</span>
            <span className="font-label text-label-md text-light-primary">Departments</span>
          </nav>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Departments Management
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage campus departments, faculty allocation and department-wise assets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              download
            </span>
            <span className="font-label text-label-lg">Export Departments</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingDept(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">Add Department</span>
          </button>
        </div>
      </section>

      {/* Overview Cards (4 KPIs) */}
      <section aria-label="Department Overview Statistics">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <StatCard
            title="Total Departments"
            value={kpis.totalDepts}
            icon="domain"
            iconTone="primary"
            metaText="+1 this year"
            metaIcon="trending_up"
            metaTone="success"
          />
          <StatCard
            title="Total Faculty"
            value={kpis.totalFaculty}
            icon="badge"
            iconTone="info"
            metaText="10 avg / dept"
            metaTone="muted"
          />
          <StatCard
            title="Total Students"
            value={kpis.totalStudents}
            icon="school"
            iconTone="success"
            metaText="82.4% of users"
            metaTone="muted"
          />
          <StatCard
            title="Total Assets"
            value={kpis.totalAssets}
            icon="inventory_2"
            iconTone="warning"
            metaText="37.5 avg / dept"
            metaTone="muted"
          />
        </div>
      </section>

      {/* Departments Directory & Filters */}
      <section aria-label="Campus Departments Directory">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          {/* Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <SearchBar
              id="dept-search"
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              ariaLabel="Search department by name or department code"
              placeholder="Search by department name or code..."
              className="flex-1 max-w-md"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <FilterDropdown
                id="dept-status-filter"
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Status"
                options={['Active', 'Inactive']}
              />
              <FilterDropdown
                id="dept-hod-filter"
                value={hodFilter}
                onChange={(val) => {
                  setHodFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All HODs"
                options={hodOptions}
              />
              {isFiltered ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-3 py-2 rounded border border-light-outline-variant text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
                >
                  <span className="font-label text-label-md">Clear Filters</span>
                </button>
              ) : null}
            </div>
          </div>

          {pagedDepartments.length === 0 ? (
            <EmptyState
              icon="domain_disabled"
              title="No departments match your filters"
              description="Try adjusting your search query or clearing active filters."
              actionLabel="Clear Filters"
              onAction={clearFilters}
            />
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="md:hidden flex flex-col gap-3">
                {pagedDepartments.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            {d.icon}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-title text-title-sm text-light-on-surface truncate">
                            {d.name}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {d.hod}
                          </p>
                        </div>
                      </div>
                      <StatusBadge label={d.status} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2 px-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-center">
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Faculty
                        </p>
                        <p className="font-title text-title-sm text-light-on-surface tabular-nums">
                          {d.faculty}
                        </p>
                      </div>
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Students
                        </p>
                        <p className="font-title text-title-sm text-light-on-surface tabular-nums">
                          {d.students}
                        </p>
                      </div>
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Assets
                        </p>
                        <p className="font-title text-title-sm text-light-on-surface tabular-nums">
                          {d.assets}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        Code: {d.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailsDept(d)}
                          aria-label={`View ${d.name}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            visibility
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDept(d);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${d.name}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          aria-label={`Delete ${d.name}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container/40"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop/Tablet Table (>= md) */}
              <div className="hidden md:block">
                <DataTable
                  columns={columns}
                  rows={pagedDepartments}
                  minWidthClass="min-w-[780px]"
                  onRowClick={(d) => setDetailsDept(d)}
                />
              </div>
            </>
          )}

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredDepartments.length}
            pageSize={PAGE_SIZE}
            itemLabel="departments"
            onPageChange={setCurrentPage}
          />
        </article>
      </section>

      <DepartmentFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingDept(null);
        }}
        onSubmit={handleSubmitForm}
        initialDept={editingDept}
      />

      <DepartmentDetailsModal
        department={detailsDept}
        onClose={() => setDetailsDept(null)}
        onEdit={(d) => {
          setDetailsDept(null);
          setEditingDept(d);
          setFormOpen(true);
        }}
      />

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Department"
        message={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.name} (${deleteTarget.code})? Faculty and asset records will need reassignment.`
            : ''
        }
        confirmLabel="Delete Department"
        variant="danger"
      />
    </>
  );
}
