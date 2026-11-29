import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  SCREEN_BUILDINGS,
  SCREEN_ORIENTATIONS,
  SCREEN_RESOLUTIONS,
  SCREEN_STATUSES,
  SCREEN_TYPES,
  getActiveNoticesForScreen,
} from '../../utils/displayScreenHelpers';
import { NOTICE_DEPARTMENTS, isNoticeDisplayable } from '../../utils/noticeHelpers';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';

const PAGE_SIZE = 6;

/**
 * Display Screens page recreated from display_screens.html,
 * synced with shared notices and displayScreens state in AppContext.
 */
export default function DisplayScreens() {
  const {
    globalSearch,
    notices,
    displayScreens,
    setDisplayScreens,
    playlists,
    setPlaylists,
    createDisplayScreen,
    updateDisplayScreen,
    deleteDisplayScreen,
    assignNoticeToScreen,
    removeNoticeFromScreen,
    reorderScreenNotice,
    updateScreenNoticeDuration,
  } = useAppState();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [previewScreenId, setPreviewScreenId] = useState(displayScreens[0]?.id || 'SCR-001');
  const [previewSlideIndex, setPreviewSlideIndex] = useState(0);

  const [screenFormOpen, setScreenFormOpen] = useState(false);
  const [editingScreen, setEditingScreen] = useState(null);
  const [screenForm, setScreenForm] = useState({
    id: '',
    name: '',
    building: SCREEN_BUILDINGS[0],
    dept: 'All Campus',
    floor: 'Ground Floor',
    location: '',
    type: SCREEN_TYPES[0],
    orientation: 'Landscape',
    resolution: SCREEN_RESOLUTIONS[0],
    status: 'Online',
    description: '',
  });
  const [screenFormError, setScreenFormError] = useState('');

  const [detailsScreenId, setDetailsScreenId] = useState(null);
  const [assignScreenId, setAssignScreenId] = useState(null);
  const [assignNoticeId, setAssignNoticeId] = useState('');
  const [assignPlaylist, setAssignPlaylist] = useState(playlists[0]?.name || '');
  const [assignDuration, setAssignDuration] = useState(15);
  const [assignStartDate, setAssignStartDate] = useState('2026-11-25');
  const [assignEndDate, setAssignEndDate] = useState('2026-12-20');

  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDuration, setNewPlaylistDuration] = useState(15);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(effectiveQuery || buildingFilter !== 'all' || statusFilter !== 'all');

  const publishableNotices = useMemo(
    () => notices.filter((n) => isNoticeDisplayable(n)),
    [notices]
  );

  const kpis = useMemo(() => {
    const total = displayScreens.length;
    const online = displayScreens.filter((s) => s.status === 'Online').length;
    const offline = displayScreens.filter((s) => s.status === 'Offline').length;
    const maintenance = displayScreens.filter((s) => s.status === 'Maintenance').length;
    return { total, online, offline, maintenance };
  }, [displayScreens]);

  const filteredScreens = useMemo(() => {
    return displayScreens.filter((s) => {
      const matchesQuery =
        !effectiveQuery ||
        s.name.toLowerCase().includes(effectiveQuery) ||
        s.id.toLowerCase().includes(effectiveQuery) ||
        s.building.toLowerCase().includes(effectiveQuery) ||
        s.location.toLowerCase().includes(effectiveQuery);
      const matchesBuilding = buildingFilter === 'all' || s.building === buildingFilter;
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      return matchesQuery && matchesBuilding && matchesStatus;
    });
  }, [displayScreens, effectiveQuery, buildingFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredScreens.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedScreens = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredScreens.slice(start, start + PAGE_SIZE);
  }, [filteredScreens, safePage]);

  const previewScreen = useMemo(
    () => displayScreens.find((s) => s.id === previewScreenId) || displayScreens[0] || null,
    [displayScreens, previewScreenId]
  );

  const previewActiveNotices = useMemo(
    () => getActiveNoticesForScreen(previewScreen, notices),
    [previewScreen, notices]
  );

  const safeSlideIndex =
    previewActiveNotices.length > 0 ? previewSlideIndex % previewActiveNotices.length : 0;
  const featuredNotice = previewActiveNotices[safeSlideIndex] || null;

  const detailsScreen = useMemo(
    () => displayScreens.find((s) => s.id === detailsScreenId) || null,
    [displayScreens, detailsScreenId]
  );

  const handleClearFilters = () => {
    setSearch('');
    setBuildingFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const openAddScreen = () => {
    const nextNum =
      displayScreens.reduce((max, s) => {
        const num = Number(String(s.id).replace(/\D/g, '')) || 0;
        return Math.max(max, num);
      }, 6) + 1;
    setEditingScreen(null);
    setScreenForm({
      id: `SCR-${String(nextNum).padStart(3, '0')}`,
      name: '',
      building: SCREEN_BUILDINGS[0],
      dept: 'All Campus',
      floor: 'Ground Floor',
      location: '',
      type: SCREEN_TYPES[0],
      orientation: 'Landscape',
      resolution: SCREEN_RESOLUTIONS[0],
      status: 'Online',
      description: '',
    });
    setScreenFormError('');
    setScreenFormOpen(true);
  };

  const openEditScreen = (screen) => {
    setEditingScreen(screen);
    setScreenForm({
      id: screen.id,
      name: screen.name,
      building: screen.building,
      dept: screen.dept || 'All Campus',
      floor: screen.floor || 'Ground Floor',
      location: screen.location,
      type: screen.type,
      orientation: screen.orientation || 'Landscape',
      resolution: screen.resolution,
      status: screen.status,
      description: screen.description || '',
    });
    setScreenFormError('');
    setScreenFormOpen(true);
  };

  const handleSaveScreen = async (e) => {
    e.preventDefault();
    if (!screenForm.name.trim() || !screenForm.id.trim() || !screenForm.location.trim()) {
      setScreenFormError('Screen Name, Screen ID, and Location are required.');
      return;
    }

    if (editingScreen) {
      try {
        const targetId = editingScreen._id || editingScreen.id;
        if (updateDisplayScreen) {
          await updateDisplayScreen(targetId, screenForm);
        } else {
          setDisplayScreens((prev) =>
            prev.map((s) => (s.id === editingScreen.id ? { ...s, ...screenForm } : s))
          );
        }
        toast.success(`Updated display screen "${screenForm.name}" (${screenForm.id}).`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to update screen');
      }
    } else {
      if (displayScreens.some((s) => s.id.toLowerCase() === screenForm.id.trim().toLowerCase())) {
        setScreenFormError(`Screen ID ${screenForm.id} already exists.`);
        return;
      }
      try {
        if (createDisplayScreen) {
          await createDisplayScreen(screenForm);
        } else {
          const newScreen = {
            ...screenForm,
            id: screenForm.id.trim().toUpperCase(),
            name: screenForm.name.trim(),
            location: screenForm.location.trim(),
            playlist: playlists[0]?.name || 'Academic & Exam Essentials',
            schedule: '08:00 AM – 08:00 PM',
            startDate: '2026-11-25',
            endDate: '2026-12-20',
            lastActive: 'Just now',
            assignedNotices: [],
            activity: [`25 Nov — Registered ${screenForm.name.trim()} (${screenForm.id.trim()})`],
          };
          setDisplayScreens((prev) => [newScreen, ...prev]);
        }
        toast.success(`Registered "${screenForm.name}" (${screenForm.id}).`);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to register screen');
      }
    }
    setScreenFormOpen(false);
  };

  const openAssignModal = (screenId) => {
    const target = displayScreens.find((s) => s.id === screenId);
    setAssignScreenId(screenId);
    setAssignNoticeId(publishableNotices[0]?.id || '');
    setAssignPlaylist(target?.playlist || playlists[0]?.name || '');
    setAssignDuration(15);
    setAssignStartDate(target?.startDate || '2026-11-25');
    setAssignEndDate(target?.endDate || '2026-12-20');
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignScreenId || !assignNoticeId) {
      toast.error('Please select an active published notice.');
      return;
    }
    try {
      const result = await assignNoticeToScreen(assignScreenId, {
        noticeId: assignNoticeId,
        durationSeconds: assignDuration,
        playlist: assignPlaylist,
        startDate: assignStartDate,
        endDate: assignEndDate,
      });
      if (result && !result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Assigned notice ${assignNoticeId} to ${assignScreenId}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to assign notice');
    }
    setAssignScreenId(null);
  };

  const handleCreatePlaylist = (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const created = {
      id: `PL-${String(playlists.length + 1).padStart(2, '0')}`,
      name: newPlaylistName.trim(),
      durationSeconds: Number(newPlaylistDuration) || 15,
    };
    setPlaylists((prev) => [...prev, created]);
    setNewPlaylistName('');
    setPlaylistModalOpen(false);
    toast.success(`Created playlist "${created.name}".`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteDisplayScreen) {
        await deleteDisplayScreen(deleteTarget._id || deleteTarget.id);
      } else {
        setDisplayScreens((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      }
      if (previewScreenId === deleteTarget.id) {
        const remaining = displayScreens.filter((s) => s.id !== deleteTarget.id);
        setPreviewScreenId(remaining[0]?.id || '');
      }
      toast.success(`Removed display screen "${deleteTarget.name}" (${deleteTarget.id}).`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to delete display screen');
    }
    setDeleteTarget(null);
  };

  const toggleScreenOnline = async (screen) => {
    const nextStatus = screen.status === 'Online' ? 'Offline' : 'Online';
    try {
      if (updateDisplayScreen) {
        await updateDisplayScreen(screen._id || screen.id, { status: nextStatus });
      } else {
        setDisplayScreens((prev) =>
          prev.map((s) => (s.id === screen.id ? { ...s, status: nextStatus } : s))
        );
      }
      toast.success(`${screen.name} is now ${nextStatus}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to toggle status');
    }
  };

  const toggleScreenDisabled = async (screen) => {
    const nextStatus = screen.status === 'Disabled' ? 'Online' : 'Disabled';
    try {
      if (updateDisplayScreen) {
        await updateDisplayScreen(screen._id || screen.id, { status: nextStatus });
      } else {
        setDisplayScreens((prev) =>
          prev.map((s) => (s.id === screen.id ? { ...s, status: nextStatus } : s))
        );
      }
      toast.success(`${screen.name} marked ${nextStatus}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to toggle status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant mb-1"
          >
            <Link to="/" className="hover:text-light-primary transition-colors">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-light-on-surface font-medium">Display Screens</span>
          </nav>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Display Screens
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Manage digital notice boards, notice assignments, and live campus screen previews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPlaylistModalOpen(true)}
            className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              playlist_add
            </span>
            <span>Create Playlist</span>
          </button>
          <button
            type="button"
            onClick={openAddScreen}
            className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary inline-flex items-center gap-1.5 font-label text-label-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Add Screen</span>
          </button>
        </div>
      </div>

      {/* Overview Cards (4 KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Screens"
          value={kpis.total}
          icon="tv"
          iconTone="primary"
          metaText="Across campus blocks"
        />
        <StatCard
          title="Online Screens"
          value={kpis.online}
          icon="cast_connected"
          iconTone="success"
          metaText="Broadcasting live"
          metaTone="success"
        />
        <StatCard
          title="Offline Screens"
          value={kpis.offline}
          icon="tv_off"
          iconTone="error"
          metaText="Needs check"
          metaTone="error"
        />
        <StatCard
          title="Maintenance"
          value={kpis.maintenance}
          icon="build"
          iconTone="warning"
          metaText="Scheduled service"
        />
      </div>

      {/* Search, Filter & Screen Grid */}
      <section className="space-y-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              placeholder="Search by screen name, ID, or building..."
              ariaLabel="Search display screens"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterDropdown
              label="Building"
              value={buildingFilter}
              onChange={(val) => {
                setBuildingFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Buildings' },
                ...SCREEN_BUILDINGS.map((b) => ({ value: b, label: b })),
              ]}
            />
            <FilterDropdown
              label="Status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Status' },
                ...SCREEN_STATUSES.map((st) => ({ value: st, label: st })),
              ]}
            />
            {isFiltered && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="h-9 px-3 rounded-md text-light-primary hover:bg-light-primary-container/30 font-label text-label-md transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {filteredScreens.length === 0 ? (
          <EmptyState
            icon="tv_off"
            title="No display screens match your filters"
            description="Adjust your search or status filter, or add a new campus display screen."
            action={
              isFiltered ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Clear Filters
                </button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedScreens.map((screen) => {
                const activeCount = getActiveNoticesForScreen(screen, notices).length;
                const leadNotice = getActiveNoticesForScreen(screen, notices)[0];
                return (
                  <article
                    key={screen.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-mono-sm text-light-primary font-medium">
                              {screen.id}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              • {screen.type}
                            </span>
                          </div>
                          <h2 className="font-title text-title-md text-light-on-surface truncate">
                            {screen.name}
                          </h2>
                        </div>
                        <StatusBadge label={screen.status} />
                      </div>

                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {screen.building} · {screen.location}
                      </p>

                      <div className="flex flex-wrap gap-2 text-light-on-surface-variant font-mono text-mono-sm">
                        <span className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant">
                          {screen.orientation || 'Landscape'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant">
                          {screen.resolution}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant">
                          {activeCount} active notice{activeCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
                        <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                          Current Broadcast
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface truncate mt-0.5">
                          {leadNotice
                            ? leadNotice.title
                            : 'No active published notices assigned'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewScreenId(screen.id);
                            setPreviewSlideIndex(0);
                          }}
                          className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-low hover:bg-light-primary-container/30 hover:text-light-primary font-label text-label-sm text-light-on-surface transition-colors"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => openAssignModal(screen.id)}
                          className="h-8 px-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary/90 font-label text-label-sm transition-colors"
                        >
                          Assign Notice
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailsScreenId(screen.id)}
                          aria-label={`Manage ${screen.name}`}
                          title="Details & Queue"
                          className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            tune
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditScreen(screen)}
                          aria-label={`Edit ${screen.name}`}
                          title="Edit screen"
                          className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(screen)}
                          aria-label={`Delete ${screen.name}`}
                          title="Delete screen"
                          className="p-1.5 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg">
              <Pagination
                currentPage={safePage}
                totalPages={totalPages}
                totalItems={filteredScreens.length}
                pageSize={PAGE_SIZE}
                itemLabel="screens"
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        )}
      </section>

      {/* Live Digital Notice Board Preview Showcase */}
      {previewScreen && (
        <section aria-label="Live Digital Notice Board Preview">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      previewScreen.status === 'Online' ? 'bg-success' : 'bg-warning'
                    }`}
                    aria-hidden="true"
                  />
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Live Digital Notice Board Preview
                  </h2>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Real-time simulation of active published notices assigned to the selected display.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="preview-screen-select"
                  className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Preview Screen:
                </label>
                <select
                  id="preview-screen-select"
                  value={previewScreen.id}
                  onChange={(e) => {
                    setPreviewScreenId(e.target.value);
                    setPreviewSlideIndex(0);
                  }}
                  className="h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
                >
                  {displayScreens.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Simulated Campus Display Bezel */}
            <div className="rounded-lg bg-sidebar text-on-sidebar border-4 border-sidebar-border shadow-lg overflow-hidden">
              <div className="px-5 py-3 bg-sidebar-hover/80 border-b border-sidebar-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded bg-sidebar-active text-on-sidebar-active flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      school
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-on-sidebar truncate">
                      Smart Campus Digital Notice Board
                    </p>
                    <p className="font-label text-label-sm text-sidebar-muted truncate">
                      {previewScreen.id} · {previewScreen.building} — {previewScreen.location}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <StatusBadge
                    label={`${previewScreen.status.toUpperCase()} · ${previewScreen.resolution}`}
                    tone={previewScreen.status === 'Online' ? 'success' : 'warning'}
                  />
                  <div className="text-right">
                    <p className="font-title text-title-sm text-on-sidebar tabular-nums">10:42 AM</p>
                    <p className="font-label text-label-sm text-sidebar-muted">Wed, 25 Nov 2026</p>
                  </div>
                </div>
              </div>

              <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 rounded-md bg-sidebar-hover/60 border border-sidebar-border p-5 flex flex-col justify-between gap-4">
                  {previewScreen.status !== 'Online' ? (
                    <div className="py-8 text-center space-y-2">
                      <span className="material-symbols-outlined text-[32px] text-sidebar-muted">
                        tv_off
                      </span>
                      <p className="font-title text-title-md text-on-sidebar">
                        Display is currently {previewScreen.status}
                      </p>
                      <p className="font-body text-body-sm text-sidebar-muted">
                        Bring the screen Online to resume broadcasting assigned notices.
                      </p>
                    </div>
                  ) : featuredNotice ? (
                    <>
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sidebar-active text-on-sidebar-active font-label text-label-sm">
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              campaign
                            </span>
                            <span>
                              {featuredNotice.category} • {featuredNotice.durationSeconds}s
                            </span>
                          </span>
                          <span className="font-label text-label-sm text-sidebar-muted">
                            {featuredNotice.dept} · {featuredNotice.audience}
                          </span>
                        </div>
                        <h3 className="font-headline text-headline-md text-on-sidebar">
                          {featuredNotice.title}
                        </h3>
                        <p className="font-body text-body-md text-sidebar-muted whitespace-pre-line">
                          {featuredNotice.desc}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-sidebar-border flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-label text-label-sm text-sidebar-muted">
                            Playlist: {previewScreen.playlist} (Slide {safeSlideIndex + 1} of{' '}
                            {previewActiveNotices.length})
                          </span>
                          {previewActiveNotices.length > 1 && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewSlideIndex(
                                    (prev) =>
                                      (prev - 1 + previewActiveNotices.length) %
                                      previewActiveNotices.length
                                  )
                                }
                                aria-label="Previous slide"
                                className="p-1 rounded bg-sidebar border border-sidebar-border text-on-sidebar hover:bg-sidebar-active"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  chevron_left
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewSlideIndex(
                                    (prev) => (prev + 1) % previewActiveNotices.length
                                  )
                                }
                                aria-label="Next slide"
                                className="p-1 rounded bg-sidebar border border-sidebar-border text-on-sidebar hover:bg-sidebar-active"
                              >
                                <span className="material-symbols-outlined text-[14px]">
                                  chevron_right
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                        <span className="font-label text-label-sm text-sidebar-muted tabular-nums">
                          Valid: {featuredNotice.publishDate} to {featuredNotice.expiryDate}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="py-8 text-center space-y-2">
                      <span className="material-symbols-outlined text-[32px] text-sidebar-muted">
                        campaign
                      </span>
                      <p className="font-title text-title-md text-on-sidebar">
                        No active published notices assigned
                      </p>
                      <p className="font-body text-body-sm text-sidebar-muted">
                        Draft, scheduled, unpublished, and expired notices are automatically hidden from screens.
                      </p>
                    </div>
                  )}
                </div>

                {/* Right Column: Assigned Queue */}
                <div className="flex flex-col gap-3">
                  <div className="rounded-md bg-sidebar-hover/60 border border-sidebar-border p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-sidebar-active">
                        queue_play_next
                      </span>
                      <p className="font-title text-title-sm text-on-sidebar">
                        Active Screen Queue ({previewActiveNotices.length})
                      </p>
                    </div>
                    {previewActiveNotices.length === 0 ? (
                      <p className="font-body text-body-sm text-sidebar-muted">
                        Queue empty. Assign a published notice to display here.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {previewActiveNotices.map((n, idx) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => setPreviewSlideIndex(idx)}
                            className={`w-full text-left p-2.5 rounded border transition-colors ${
                              idx === safeSlideIndex
                                ? 'bg-sidebar-active/30 border-sidebar-active'
                                : 'bg-sidebar/70 border-sidebar-border hover:border-sidebar-muted'
                            }`}
                          >
                            <p className="font-label text-label-md text-on-sidebar truncate">
                              {idx + 1}. {n.title}
                            </p>
                            <p className="font-label text-label-sm text-sidebar-muted">
                              {n.category} · {n.durationSeconds}s · Exp {n.expiryDate}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-5 py-2.5 bg-sidebar-active text-on-sidebar-active flex items-center gap-3">
                <span className="font-label text-label-sm uppercase tracking-wider px-2 py-0.5 rounded bg-sidebar/25 shrink-0">
                  Ticker
                </span>
                <p className="font-body text-body-sm truncate">
                  {previewActiveNotices.length > 0
                    ? previewActiveNotices.map((n) => n.title).join('  •  ')
                    : 'Smart Campus Signage System — Ready for published notice broadcast.'}
                </p>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Add / Edit Screen Modal */}
      <Modal
        isOpen={screenFormOpen}
        onClose={() => setScreenFormOpen(false)}
        title={editingScreen ? `Edit Screen • ${editingScreen.id}` : 'Add Display Screen'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setScreenFormOpen(false)}
              className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="screen-form"
              className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              {editingScreen ? 'Save Changes' : 'Register Screen'}
            </button>
          </>
        }
      >
        <form id="screen-form" onSubmit={handleSaveScreen} className="space-y-4">
          {screenFormError && (
            <p className="p-2.5 rounded bg-light-error-container text-light-error font-body text-body-sm">
              {screenFormError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Screen Name <span className="text-light-error">*</span>
              </label>
              <input
                type="text"
                value={screenForm.name}
                onChange={(e) => setScreenForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Robotics Lab Entrance Display"
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Screen ID <span className="text-light-error">*</span>
              </label>
              <input
                type="text"
                value={screenForm.id}
                disabled={Boolean(editingScreen)}
                onChange={(e) => setScreenForm((p) => ({ ...p, id: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm text-light-on-surface disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Building
              </label>
              <select
                value={screenForm.building}
                onChange={(e) => setScreenForm((p) => ({ ...p, building: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {SCREEN_BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Department
              </label>
              <select
                value={screenForm.dept}
                onChange={(e) => setScreenForm((p) => ({ ...p, dept: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {NOTICE_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Location <span className="text-light-error">*</span>
              </label>
              <input
                type="text"
                value={screenForm.location}
                onChange={(e) => setScreenForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g., Main Lobby"
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Screen Type
              </label>
              <select
                value={screenForm.type}
                onChange={(e) => setScreenForm((p) => ({ ...p, type: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {SCREEN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Orientation
              </label>
              <select
                value={screenForm.orientation}
                onChange={(e) => setScreenForm((p) => ({ ...p, orientation: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {SCREEN_ORIENTATIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Resolution
              </label>
              <select
                value={screenForm.resolution}
                onChange={(e) => setScreenForm((p) => ({ ...p, resolution: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {SCREEN_RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Status
              </label>
              <select
                value={screenForm.status}
                onChange={(e) => setScreenForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {SCREEN_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={screenForm.description}
              onChange={(e) => setScreenForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Mounting details, network port, and primary audience..."
              className="w-full p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>
        </form>
      </Modal>

      {/* Screen Details & Assigned Notice Queue Modal */}
      <Modal
        isOpen={Boolean(detailsScreen)}
        onClose={() => setDetailsScreenId(null)}
        title={detailsScreen ? `Screen Details • ${detailsScreen.name}` : 'Screen Details'}
        subtitle={detailsScreen ? `${detailsScreen.id} • ${detailsScreen.building} (${detailsScreen.location})` : ''}
        maxWidth="max-w-2xl"
        footer={
          detailsScreen ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleScreenOnline(detailsScreen)}
                  className="h-9 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface"
                >
                  {detailsScreen.status === 'Online' ? 'Mark Offline' : 'Mark Online'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleScreenDisabled(detailsScreen)}
                  className="h-9 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface"
                >
                  {detailsScreen.status === 'Disabled' ? 'Enable Screen' : 'Disable Screen'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = detailsScreen.id;
                  setDetailsScreenId(null);
                  openAssignModal(id);
                }}
                className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Assign Notice
              </button>
            </div>
          ) : null
        }
      >
        {detailsScreen && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant">Status</p>
                <div className="mt-1">
                  <StatusBadge label={detailsScreen.status} />
                </div>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant">Orientation</p>
                <p className="font-body text-body-sm text-light-on-surface mt-1">
                  {detailsScreen.orientation || 'Landscape'}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant">Resolution</p>
                <p className="font-mono text-mono-sm text-light-on-surface mt-1">
                  {detailsScreen.resolution}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant">Department</p>
                <p className="font-body text-body-sm text-light-on-surface mt-1">
                  {detailsScreen.dept || 'All Campus'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-title text-title-sm text-light-on-surface">
                Assigned Notices &amp; Playback Order
              </h3>
              {(detailsScreen.assignedNotices || []).length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant p-3 rounded border border-dashed border-light-outline-variant">
                  No notices assigned to this screen yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {[...(detailsScreen.assignedNotices || [])]
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map((item, idx, arr) => {
                      const notice = notices.find((n) => n.id === item.noticeId);
                      const displayable = isNoticeDisplayable(notice);
                      return (
                        <div
                          key={item.noticeId}
                          className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-title text-title-sm text-light-on-surface truncate">
                              #{idx + 1} · {notice ? notice.title : item.noticeId}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant">
                              {item.noticeId} ·{' '}
                              {displayable
                                ? 'Active on screen'
                                : `Hidden (${notice?.status || 'Deleted'})`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={5}
                              max={120}
                              value={item.durationSeconds}
                              aria-label={`Duration for ${item.noticeId}`}
                              onChange={(e) => {
                                const clamped = Math.min(120, Math.max(5, Number(e.target.value) || 5));
                                updateScreenNoticeDuration(
                                  detailsScreen._id || detailsScreen.id,
                                  item.noticeId,
                                  clamped
                                );
                              }}
                              className="w-16 h-8 px-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm text-light-on-surface"
                            />
                            <span className="font-label text-label-sm text-light-on-surface-variant">
                              s
                            </span>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                reorderScreenNotice(detailsScreen._id || detailsScreen.id, item.noticeId, 'up')
                              }
                              aria-label="Move up"
                              className="p-1 rounded border border-light-outline-variant disabled:opacity-40"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                arrow_upward
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={idx === arr.length - 1}
                              onClick={() =>
                                reorderScreenNotice(detailsScreen._id || detailsScreen.id, item.noticeId, 'down')
                              }
                              aria-label="Move down"
                              className="p-1 rounded border border-light-outline-variant disabled:opacity-40"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                arrow_downward
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                removeNoticeFromScreen(detailsScreen._id || detailsScreen.id, item.noticeId)
                              }
                              aria-label={`Remove ${item.noticeId}`}
                              className="p-1 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container/40"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                close
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Notice & Schedule Modal */}
      <Modal
        isOpen={Boolean(assignScreenId)}
        onClose={() => setAssignScreenId(null)}
        title={`Assign Notice • ${assignScreenId || ''}`}
        subtitle="Only active Published notices can be scheduled onto campus screens."
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAssignScreenId(null)}
              className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="assign-notice-form"
              disabled={publishableNotices.length === 0}
              className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-50"
            >
              Save Assignment
            </button>
          </>
        }
      >
        <form id="assign-notice-form" onSubmit={handleAssignSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="assign-notice-select"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Published Notice to Display
            </label>
            <select
              id="assign-notice-select"
              value={assignNoticeId}
              onChange={(e) => setAssignNoticeId(e.target.value)}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              {publishableNotices.length === 0 ? (
                <option value="">No active published notices available</option>
              ) : (
                publishableNotices.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.id} — {n.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="assign-playlist-select"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Display Playlist
              </label>
              <select
                id="assign-playlist-select"
                value={assignPlaylist}
                onChange={(e) => setAssignPlaylist(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {playlists.map((pl) => (
                  <option key={pl.id} value={pl.name}>
                    {pl.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="assign-duration-input"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Slide Duration (seconds)
              </label>
              <input
                id="assign-duration-input"
                type="number"
                min={5}
                max={120}
                value={assignDuration}
                onChange={(e) => setAssignDuration(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={assignStartDate}
                onChange={(e) => setAssignStartDate(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface mb-1">
                End Date
              </label>
              <input
                type="date"
                value={assignEndDate}
                onChange={(e) => setAssignEndDate(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Create Playlist Modal */}
      <Modal
        isOpen={playlistModalOpen}
        onClose={() => setPlaylistModalOpen(false)}
        title="Create Display Playlist"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPlaylistModalOpen(false)}
              className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-playlist-form"
              className="h-9 px-4 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              Create Playlist
            </button>
          </>
        }
      >
        <form id="create-playlist-form" onSubmit={handleCreatePlaylist} className="space-y-4">
          <div>
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              Playlist Name
            </label>
            <input
              type="text"
              required
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="e.g., Convocation Week Highlights"
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              Default Slide Duration (seconds)
            </label>
            <input
              type="number"
              min={5}
              max={120}
              value={newPlaylistDuration}
              onChange={(e) => setNewPlaylistDuration(e.target.value)}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Screen Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Display Screen"
        message={
          deleteTarget
            ? `Are you sure you want to remove "${deleteTarget.name}" (${deleteTarget.id})?`
            : ''
        }
        confirmLabel="Delete Screen"
        variant="danger"
      />
    </div>
  );
}
