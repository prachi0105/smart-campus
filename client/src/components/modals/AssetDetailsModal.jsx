import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

/**
 * Asset details inspection modal matching Stitch asset_inventory.html layout.
 */
export default function AssetDetailsModal({ asset, onClose, onEdit }) {
  if (!asset) return null;

  const brandModel = [asset.brand, asset.model].filter(Boolean).join(' ');

  return (
    <Modal
      isOpen={Boolean(asset)}
      onClose={onClose}
      size="lg"
      title={asset.name}
      subtitle={`${asset.id} · ${asset.serial}`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="font-label text-label-md">Close</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(asset)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 transition-opacity duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit
            </span>
            <span className="font-label text-label-md">Edit Asset</span>
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {asset.icon || 'inventory_2'}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-title text-title-sm text-light-on-surface truncate">{brandModel}</p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                {asset.serial}
              </p>
            </div>
          </div>
          <StatusBadge label={asset.status} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Category
            </p>
            <p className="font-body text-body-sm text-light-on-surface mt-0.5">{asset.category}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Brand &amp; Model
            </p>
            <p className="font-body text-body-sm text-light-on-surface mt-0.5">{brandModel}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Status
            </p>
            <p className="font-label text-label-md text-light-on-surface mt-0.5">{asset.status}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Department
            </p>
            <p className="font-body text-body-sm text-light-on-surface mt-0.5">{asset.dept}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Location
            </p>
            <p className="font-body text-body-sm text-light-on-surface mt-0.5">{asset.location}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Condition
            </p>
            <p className="font-body text-body-sm text-light-on-surface mt-0.5">{asset.condition}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Purchase Date
            </p>
            <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
              {asset.purchaseDate}
            </p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Purchase Cost
            </p>
            <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
              {asset.cost}
            </p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Warranty Expiry
            </p>
            <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-0.5">
              {asset.warranty}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
          <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Description &amp; Notes
          </p>
          <p className="font-body text-body-sm text-light-on-surface mt-1">{asset.description}</p>
          {asset.imageUrl ? (
            <img
              src={asset.imageUrl}
              alt={asset.name}
              className="mt-3 w-full max-h-44 object-cover rounded border border-light-outline-variant"
            />
          ) : null}
          <p className="font-mono text-mono-sm text-light-on-surface-variant mt-2">
            Attachment: {asset.imageName || 'None'}
          </p>
        </div>
      </div>
    </Modal>
  );
}
