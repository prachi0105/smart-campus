import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import assetService from '../../services/assetService';
import { adaptAsset } from '../../utils/entityAdapters';
import StatCard from '../../components/common/StatCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import DataTable from '../../components/tables/DataTable';

const PAGE_SIZE = 6;

function buildQrPayload(record) {
  if (!record) return '';
  return JSON.stringify({
    type: 'SMART_CAMPUS_ASSET',
    assetId: record.id,
    dbId: record._id,
    serial: record.serial,
    dept: record.dept,
    v: record.version,
  });
}

function parseScannedCode(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  try {
    const parsed = JSON.parse(text);
    if (parsed && (parsed.assetId || parsed.dbId)) {
      return String(parsed.assetId || parsed.dbId).trim().toUpperCase();
    }
  } catch {
    // Plain Asset ID text
  }
  return text.toUpperCase();
}

/**
 * QR Code Tracking page recreated from qr_code_tracking.html with real qrcode.react
 * generation/PNG export/print and html5-qrcode camera + manual scanning backed by MongoDB.
 */
export default function QRTracking() {
  const { globalSearch, assets, departments, historyEvents, recordQrScan, regenerateQr } = useAppState();
  const toast = useToast();

  const qrRecords = useMemo(() => {
    return assets.map((asset) => {
      const displayId = asset.assetCode || asset.id;
      const qrHist = historyEvents
        .filter(
          (ev) =>
            (ev.assetId === asset._id ||
              ev.assetId === asset.id ||
              ev.assetId === displayId) &&
            ['QR Scanned', 'QR Generated', 'Asset Created'].includes(ev.type)
        )
        .map((ev) => `${ev.datetime || ev.date} — ${ev.description || ev.type} (${ev.performedBy})`);

      return {
        _id: asset._id,
        id: displayId,
        name: asset.name,
        dept: asset.dept || '—',
        location: asset.location || 'Campus',
        serial: asset.serial || asset.serialNumber || '—',
        assetStatus: asset.status,
        condition: asset.condition,
        generatedDate: asset.createdAt ? String(asset.createdAt).slice(0, 10) : '—',
        lastScanned: asset.lastScannedAt
          ? new Date(asset.lastScannedAt).toLocaleString()
          : 'Never',
        qrStatus: asset.qrCodeData || asset.assetCode ? 'Generated' : 'Pending',
        version: asset.qrVersion || 1,
        history: qrHist.length > 0 ? qrHist : [`${asset.createdAt ? String(asset.createdAt).slice(0, 10) : 'Registered'} — QR payload ready for ${displayId}`],
      };
    });
  }, [assets, historyEvents]);

  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMessage, setCameraMessage] = useState(
    'Camera scanner idle. Click "Start Camera" or enter an Asset ID below.'
  );
  const [manualInput, setManualInput] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(false);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [detailsRecordId, setDetailsRecordId] = useState(null);

  const qrCanvasWrapperRef = useRef(null);
  const qrSvgWrapperRef = useRef(null);
  const html5QrRef = useRef(null);

  const selectedRecord = useMemo(
    () => qrRecords.find((r) => r.id === selectedAssetId || r._id === selectedAssetId) || qrRecords[0] || null,
    [qrRecords, selectedAssetId]
  );

  const detailsRecord = useMemo(
    () => qrRecords.find((r) => r.id === detailsRecordId || r._id === detailsRecordId) || null,
    [qrRecords, detailsRecordId]
  );

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();
  const isFiltered = Boolean(effectiveQuery || deptFilter !== 'all' || statusFilter !== 'all');

  const filteredRecords = useMemo(() => {
    return qrRecords.filter((r) => {
      const matchesQuery =
        !effectiveQuery ||
        r.id.toLowerCase().includes(effectiveQuery) ||
        r.name.toLowerCase().includes(effectiveQuery) ||
        r.location.toLowerCase().includes(effectiveQuery);
      const matchesDept = deptFilter === 'all' || r.dept === deptFilter;
      const matchesStatus = statusFilter === 'all' || r.qrStatus === statusFilter;
      return matchesQuery && matchesDept && matchesStatus;
    });
  }, [qrRecords, effectiveQuery, deptFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const scannedTodayCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return historyEvents.filter((ev) => ev.type === 'QR Scanned' && ev.date === today).length;
  }, [historyEvents]);

  const kpis = useMemo(() => {
    const total = qrRecords.length;
    const generated = qrRecords.filter((r) => r.qrStatus === 'Generated').length;
    const pending = Math.max(0, total - generated);
    return {
      total,
      generated,
      generatedPct: total > 0 ? ((generated / total) * 100).toFixed(1) : '0.0',
      pending,
      pendingPct: total > 0 ? ((pending / total) * 100).toFixed(1) : '0.0',
    };
  }, [qrRecords]);

  useEffect(() => {
    return () => {
      if (html5QrRef.current) {
        html5QrRef.current.stop().catch(() => {});
        html5QrRef.current = null;
      }
    };
  }, []);

  const stopCamera = async () => {
    if (html5QrRef.current) {
      try {
        await html5QrRef.current.stop();
        await html5QrRef.current.clear();
      } catch {
        // Ignore stop errors if stream already closed
      }
      html5QrRef.current = null;
    }
    setCameraActive(false);
    setCameraMessage('Camera scanner stopped. Use manual Asset ID below.');
  };

  const handleToggleCamera = async () => {
    if (cameraActive) {
      await stopCamera();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraMessage('Camera API unavailable in this browser. Enter an Asset ID below to scan.');
      toast.warning('Camera unavailable; use manual Asset ID scan.');
      return;
    }

    try {
      setCameraActive(true);
      setCameraMessage('Initializing camera scanner...');
      const scanner = new Html5Qrcode('qr-reader-region');
      html5QrRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 180, height: 180 } },
        (decodedText) => {
          const assetId = parseScannedCode(decodedText);
          setManualInput(assetId);
          performScan(assetId, 'Camera QR scan');
          stopCamera();
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setCameraMessage('Camera active — point at an asset QR label.');
    } catch {
      setCameraActive(false);
      html5QrRef.current = null;
      setCameraMessage('Camera permission denied or unavailable. Use manual Asset ID input below.');
      toast.warning('Camera permission unavailable. Use manual Asset ID entry.');
    }
  };

  const performScan = async (rawValue, sourceLabel = 'Manual QR scan') => {
    const assetCode = parseScannedCode(rawValue);
    setScanError('');
    setScanResult(null);

    if (!assetCode) {
      setScanError('Please enter an Asset ID to scan (e.g., AST-2041).');
      return;
    }

    setScanning(true);
    try {
      const lookupRes = await assetService.lookupByCode(assetCode);
      const foundDoc = lookupRes?.data;
      if (!foundDoc?._id) {
        setScanError(`Invalid QR code: "${assetCode}" was not found or has been deleted.`);
        return;
      }

      const scanRes = await recordQrScan(foundDoc._id, sourceLabel);
      const adapted = adaptAsset(scanRes || foundDoc);
      const displayId = adapted.assetCode || adapted.id;

      const updatedRecord = {
        _id: adapted._id,
        id: displayId,
        name: adapted.name,
        dept: adapted.dept || '—',
        location: adapted.location || 'Campus',
        serial: adapted.serial || '—',
        assetStatus: adapted.status,
        condition: adapted.condition,
        version: adapted.qrVersion || 1,
        qrStatus: 'Generated',
        lastScanned: adapted.lastScannedAt
          ? new Date(adapted.lastScannedAt).toLocaleString()
          : 'Just now',
        history: [`Just now — ${sourceLabel} verified & persisted`],
      };

      setScanResult(updatedRecord);
      if (['Under Maintenance', 'Damaged'].includes(adapted.status)) {
        toast.warning(`Scanned ${displayId} (${adapted.name}) — Status: ${adapted.status}`);
      } else {
        toast.success(`Verified ${displayId} (${adapted.name}) in database.`);
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        `Invalid QR code: "${assetCode}" was not found or access denied.`;
      setScanError(msg);
      toast.error(msg);
    } finally {
      setScanning(false);
    }
  };

  const regenerateRecord = async (assetId, actionLabel = 'Regenerated') => {
    const target = qrRecords.find((r) => r.id === assetId || r._id === assetId);
    if (!target) return;

    try {
      const updated = await regenerateQr(target._id || target.id);
      toast.success(`${actionLabel} QR code for ${target.id} (v${updated?.qrVersion || target.version + 1}).`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to regenerate QR code');
    }
  };

  const handleDownloadPng = (record = selectedRecord) => {
    if (!record) return;
    if (record.id !== selectedAssetId) {
      setSelectedAssetId(record.id);
    }
    requestAnimationFrame(() => {
      const canvas = qrCanvasWrapperRef.current?.querySelector('canvas');
      if (!canvas) {
        toast.error('QR canvas not ready yet. Please try again.');
        return;
      }
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `${record.id}-qr-label.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`Downloaded ${record.id}-qr-label.png.`);
    });
  };

  const handlePrintQr = () => {
    if (!selectedRecord) return;
    const svgMarkup = qrSvgWrapperRef.current?.innerHTML || '';
    const win = window.open('', '_blank', 'width=420,height=520');
    if (!win) {
      toast.info(`Print-ready QR label formatted for ${selectedRecord.id}. Allow popups to print.`);
      return;
    }
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>QR Label - ${selectedRecord.id}</title>
          <style>
            body { font-family: Inter, Arial, sans-serif; display: flex; justify-content: center; padding: 24px; }
            .label { border: 2px solid #0F172A; border-radius: 10px; padding: 20px; text-align: center; width: 280px; }
            h2 { margin: 12px 0 4px; font-size: 18px; color: #0F172A; }
            p { margin: 2px 0; font-size: 12px; color: #475569; }
            .id { font-family: monospace; font-weight: 700; font-size: 14px; color: #1D4ED8; margin-top: 8px; }
          </style>
        </head>
        <body>
          <div class="label">
            ${svgMarkup}
            <h2>${selectedRecord.name}</h2>
            <p class="id">${selectedRecord.id}</p>
            <p>${selectedRecord.dept} · ${selectedRecord.location}</p>
            <p>Serial: ${selectedRecord.serial}</p>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
    toast.success(`Print preview opened for ${selectedRecord.id}.`);
  };

  const clearFilters = () => {
    setSearch('');
    setDeptFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const columns = [
    {
      key: 'qr',
      label: 'QR Preview',
      render: (r) => (
        <div className="w-10 h-10 p-1 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center">
          <QRCodeSVG value={buildQrPayload(r)} size={32} fgColor="#0F172A" bgColor="#FFFFFF" />
        </div>
      ),
    },
    {
      key: 'id',
      label: 'Asset ID',
      render: (r) => <span className="font-mono text-mono-sm text-light-on-surface">{r.id}</span>,
    },
    {
      key: 'name',
      label: 'Asset Name',
      render: (r) => <span className="font-title text-title-sm text-light-on-surface">{r.name}</span>,
    },
    {
      key: 'dept',
      label: 'Department',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant">{r.dept}</span>
      ),
    },
    {
      key: 'generatedDate',
      label: 'Generated Date',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {r.generatedDate}
        </span>
      ),
    },
    {
      key: 'lastScanned',
      label: 'Last Scanned',
      render: (r) => (
        <span className="font-body text-body-sm text-light-on-surface-variant">{r.lastScanned}</span>
      ),
    },
    {
      key: 'qrStatus',
      label: 'Status',
      render: (r) => (
        <StatusBadge label={r.qrStatus} tone={r.qrStatus === 'Generated' ? 'success' : 'warning'} />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setDetailsRecordId(r.id)}
            aria-label={`View scan history for ${r.id}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              visibility
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedAssetId(r.id);
              regenerateRecord(r.id, 'Regenerated');
            }}
            aria-label={`Regenerate QR for ${r.id}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              refresh
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadPng(r)}
            aria-label={`Download PNG for ${r.id}`}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:bg-light-primary-container/30 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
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
            <span className="font-label text-label-md text-light-primary">QR Tracking</span>
          </nav>
          <h2 className="font-headline text-headline-lg text-light-on-surface">QR Code Tracking</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Generate, scan and manage QR codes for campus assets.
          </p>
        </div>
      </section>

      {/* Overview Cards (4 KPIs) */}
      <section aria-label="QR Tracking Overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <StatCard
            title="Total QR Codes"
            value={kpis.total.toLocaleString()}
            icon="qr_code_2"
            iconTone="primary"
            metaText="All assets"
            metaTone="muted"
          />
          <StatCard
            title="Generated"
            value={kpis.generated.toLocaleString()}
            icon="verified"
            iconTone="success"
            metaText={`${kpis.generatedPct}% active`}
            metaTone="success"
          />
          <StatCard
            title="Scanned Today"
            value={scannedTodayCount.toLocaleString()}
            icon="qr_code_scanner"
            iconTone="info"
            metaText="+18 vs avg"
            metaIcon="trending_up"
            metaTone="primary"
          />
          <StatCard
            title="Pending QR Codes"
            value={kpis.pending.toLocaleString()}
            icon="pending_actions"
            iconTone="warning"
            metaText={`${kpis.pendingPct}% awaiting`}
            metaTone="on-warning"
          />
        </div>
      </section>

      {/* Main Sections: Generate QR Code & Scan QR Code */}
      <section
        aria-label="QR Generator and Scanner"
        className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch"
      >
        {/* Left: Generate QR Code */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    qr_code_2
                  </span>
                </div>
                <div>
                  <h3 className="font-title text-title-md text-light-on-surface">Generate QR Code</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Select an asset to generate its tracking label.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="qr-asset-select"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Select Campus Asset
              </label>
              <select
                id="qr-asset-select"
                value={selectedRecord?.id || ''}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                {qrRecords.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.name} ({r.dept})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Asset ID
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface mt-0.5">
                  {selectedRecord?.id || '—'}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Asset Name
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5 truncate">
                  {selectedRecord?.name || 'No asset selected'}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Department
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {selectedRecord?.dept || '—'}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Location
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {selectedRecord?.location || '—'}
                </p>
              </div>
            </div>

            {/* Generated QR Preview Box */}
            <div className="p-4 rounded-md border border-light-outline-variant bg-light-surface-container-low flex flex-col sm:flex-row items-center gap-4">
              <div
                ref={qrCanvasWrapperRef}
                className="w-32 h-32 p-2 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center shrink-0"
              >
                <QRCodeCanvas
                  value={buildQrPayload(selectedRecord)}
                  size={108}
                  fgColor="#0F172A"
                  bgColor="#FFFFFF"
                  level="M"
                />
              </div>
              <div ref={qrSvgWrapperRef} className="hidden" aria-hidden="true">
                <QRCodeSVG
                  value={buildQrPayload(selectedRecord)}
                  size={160}
                  fgColor="#0F172A"
                  bgColor="#FFFFFF"
                  level="M"
                />
              </div>
              <div className="flex-1 min-w-0 text-center sm:text-left">
                <p className="font-title text-title-sm text-light-on-surface">
                  {selectedRecord?.name || 'No Asset Selected'}
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant mt-0.5">
                  {selectedRecord ? `${selectedRecord.id} · ${selectedRecord.dept} · ${selectedRecord.location}` : '—'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-2">
                  Ready for thermal label printing or PNG asset tagging (v{selectedRecord?.version || 1}).
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              disabled={!selectedRecord}
              onClick={() => selectedRecord && regenerateRecord(selectedRecord.id, 'Generated')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-opacity duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                qr_code_2
              </span>
              <span className="font-label text-label-md">Generate QR Code</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPng(selectedRecord)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                download
              </span>
              <span className="font-label text-label-md">Download PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrintQr}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                print
              </span>
              <span className="font-label text-label-md">Print QR Code</span>
            </button>
          </div>
        </article>

        {/* Right: Scan QR Code */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-info-container text-on-info-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    qr_code_scanner
                  </span>
                </div>
                <div>
                  <h3 className="font-title text-title-md text-light-on-surface">Scan QR Code</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Use device camera or enter an Asset ID manually.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change shrink-0 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {cameraActive ? 'videocam_off' : 'videocam'}
                </span>
                <span className="font-label text-label-sm">
                  {cameraActive ? 'Stop Camera' : 'Start Camera'}
                </span>
              </button>
            </div>

            {/* Camera Scanner Viewport */}
            <div className="relative rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col items-center justify-center min-h-[140px] text-center overflow-hidden">
              <div
                id="qr-reader-region"
                className={cameraActive ? 'w-full max-w-[260px] mx-auto' : 'hidden'}
              />
              {!cameraActive ? (
                <div className="flex flex-col items-center gap-1.5">
                  <span
                    className="material-symbols-outlined text-[32px] text-light-primary"
                    aria-hidden="true"
                  >
                    center_focus_strong
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {cameraMessage}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Manual Asset ID Scan */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                performScan(manualInput, 'Manual QR scan');
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="flex-1">
                <label htmlFor="scan-asset-input" className="sr-only">
                  Manual Asset ID
                </label>
                <input
                  id="scan-asset-input"
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Enter Asset ID (e.g., AST-2041)"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-mono text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-opacity duration-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  qr_code_scanner
                </span>
                <span className="font-label text-label-md">Scan QR Code</span>
              </button>
            </form>

            {scanError ? (
              <div
                role="alert"
                className="flex items-center gap-2.5 p-3 rounded-md bg-light-error-container text-light-on-error-container border border-light-error/20"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-light-error shrink-0"
                  aria-hidden="true"
                >
                  error
                </span>
                <p className="font-body text-body-sm">{scanError}</p>
              </div>
            ) : null}

            {scanResult ? (
              <div className="p-3.5 rounded-md bg-success-container/60 border border-success/25 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
                      check_circle
                    </span>
                    <p className="font-title text-title-sm text-light-on-surface truncate">
                      {scanResult.id} · {scanResult.name}
                    </p>
                  </div>
                  <StatusBadge label={scanResult.assetStatus} />
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {scanResult.dept} · {scanResult.location} · Condition: {scanResult.condition}
                </p>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant text-light-on-surface-variant">
            <span className="font-body text-body-sm">
              Quick test IDs:{' '}
              <button
                type="button"
                onClick={() => {
                  setManualInput('AST-2041');
                  performScan('AST-2041', 'Quick scan');
                }}
                className="font-mono text-light-primary hover:underline"
              >
                AST-2041
              </button>
              ,{' '}
              <button
                type="button"
                onClick={() => {
                  setManualInput('AST-2039');
                  performScan('AST-2039', 'Quick scan');
                }}
                className="font-mono text-light-primary hover:underline"
              >
                AST-2039
              </button>
            </span>
            <span className="font-label text-label-sm shrink-0 whitespace-nowrap">
              Live audit log
            </span>
          </div>
        </article>
      </section>

      {/* QR Code Management Table */}
      <section aria-label="QR Code Management Directory">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <SearchBar
              id="qr-search"
              value={search}
              onChange={(val) => {
                setSearch(val);
                setCurrentPage(1);
              }}
              ariaLabel="Search QR codes by asset ID or name"
              placeholder="Search by asset ID or asset name..."
              className="flex-1 max-w-md"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <FilterDropdown
                id="qr-dept-filter"
                value={deptFilter}
                onChange={(val) => {
                  setDeptFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Departments"
                options={departments.map((d) => d.code).filter(Boolean)}
              />
              <FilterDropdown
                id="qr-status-filter"
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setCurrentPage(1);
                }}
                allLabel="All Status"
                options={['Generated', 'Pending']}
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

          {pagedRecords.length === 0 ? (
            <EmptyState
              icon="qr_code_2"
              title="No QR records match your filters"
              description="Try adjusting your search query or clearing active filters."
              actionLabel="Clear Filters"
              onAction={clearFilters}
            />
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="md:hidden flex flex-col gap-3">
                {pagedRecords.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 p-1 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center shrink-0">
                          <QRCodeSVG value={buildQrPayload(r)} size={32} fgColor="#0F172A" bgColor="#FFFFFF" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-title text-title-sm text-light-on-surface truncate">
                            {r.name}
                          </p>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                            {r.id} · {r.dept}
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        label={r.qrStatus}
                        tone={r.qrStatus === 'Generated' ? 'success' : 'warning'}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-body-sm text-light-on-surface-variant pt-1 border-t border-light-outline-variant">
                      <span>Last scanned: {r.lastScanned}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailsRecordId(r.id)}
                          aria-label={`View scan history for ${r.id}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            visibility
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => regenerateRecord(r.id, 'Regenerated')}
                          aria-label={`Regenerate QR for ${r.id}`}
                          className="p-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            refresh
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
                  rows={pagedRecords}
                  minWidthClass="min-w-[820px]"
                  onRowClick={(r) => setDetailsRecordId(r.id)}
                />
              </div>
            </>
          )}

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredRecords.length}
            pageSize={PAGE_SIZE}
            itemLabel="QR records"
            onPageChange={setCurrentPage}
          />
        </article>
      </section>

      {/* Linked Asset Details & Scan History Modal */}
      <Modal
        isOpen={Boolean(detailsRecord)}
        onClose={() => setDetailsRecordId(null)}
        title="Asset & Scan History"
        subtitle={detailsRecord?.id}
        footer={
          <button
            type="button"
            onClick={() => setDetailsRecordId(null)}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            <span className="font-label text-label-md">Close</span>
          </button>
        }
      >
        {detailsRecord ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Asset Name
                </p>
                <p className="font-title text-title-sm text-light-on-surface mt-0.5">
                  {detailsRecord.name}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Department &amp; Location
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {detailsRecord.dept} · {detailsRecord.location}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Asset Status
                </p>
                <div className="mt-1">
                  <StatusBadge label={detailsRecord.assetStatus} />
                </div>
              </div>
              <div>
                <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  QR Generated
                </p>
                <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
                  {detailsRecord.generatedDate}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
              <p className="font-title text-title-sm text-light-on-surface mb-2">
                Recent Scan History
              </p>
              <ul className="flex flex-col gap-2">
                {detailsRecord.history.map((h, i) => (
                  <li key={`${detailsRecord.id}-hist-${i}`} className="font-body text-body-sm text-light-on-surface-variant">
                    • {h}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
