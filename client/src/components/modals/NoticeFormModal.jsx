import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAppState } from '../../context/AppContext';
import Modal from '../common/Modal';
import {
  NOTICE_AUDIENCES,
  NOTICE_CATEGORIES,
  NOTICE_PRIORITIES,
} from '../../utils/noticeHelpers';
import { SEMESTER_ROMAN } from '../../utils/studentHelpers';

/**
 * Create / Edit Notice Modal with Super Admin & Department HOD scoping.
 */
export default function NoticeFormModal({ isOpen, onClose, initialNotice, onSave }) {
  const { currentUser, departments, users } = useAppState();
  const [attachmentName, setAttachmentName] = useState('');
  const [recipientGroup, setRecipientGroup] = useState('all');
  const [semester, setSemester] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [section, setSection] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState([]);

  const isSuperAdmin = currentUser?.role === 'Super Admin';
  const ownDeptObj = useMemo(() => {
    const userDeptId = String(currentUser?.department?._id || currentUser?.department || '');
    return (
      departments.find(
        (d) =>
          String(d.hod?._id || d.hod || '') === String(currentUser?._id || currentUser?.id || '') ||
          (userDeptId && String(d._id || d.id) === userDeptId)
      ) || null
    );
  }, [departments, currentUser]);

  const ownDeptCode = ownDeptObj?.code || currentUser?.dept || '';
  const ownDeptId = String(ownDeptObj?._id || ownDeptObj?.id || '');

  const deptUsers = useMemo(() => {
    return users.filter((u) => {
      if (isSuperAdmin) return true;
      const uDept = String(u.department?._id || u.department || '');
      return ownDeptId && uDept === ownDeptId;
    });
  }, [users, isSuperAdmin, ownDeptId]);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      desc: '',
      category: 'Academic',
      audience: 'All',
      dept: 'All Campus',
      priority: 'Normal',
      publishDate: '2026-11-25',
      expiryDate: '2026-12-15',
    },
  });

  const publishDateVal = watch('publishDate');

  useEffect(() => {
    if (isOpen) {
      if (initialNotice) {
        reset({
          title: initialNotice.title,
          desc: initialNotice.desc,
          category: initialNotice.category,
          audience: initialNotice.audience,
          dept: initialNotice.dept,
          priority: initialNotice.priority,
          publishDate: initialNotice.publishDate,
          expiryDate: initialNotice.expiryDate,
        });
        setAttachmentName(initialNotice.attachmentName || '');
      } else {
        reset({
          title: '',
          desc: '',
          category: 'Academic',
          audience: 'All',
          dept: isSuperAdmin ? 'All Campus' : ownDeptCode,
          priority: 'Normal',
          publishDate: '2026-11-25',
          expiryDate: '2026-12-15',
        });
        setAttachmentName('');
        setRecipientGroup('all');
        setSemester('');
        setAcademicYear('');
        setSection('');
        setSelectedUserIds([]);
      }
    }
  }, [isOpen, initialNotice, reset, isSuperAdmin, ownDeptCode]);

  const insertFormatting = (snippet) => {
    const current = getValues('desc') || '';
    setValue('desc', `${current}${snippet}`, { shouldValidate: true });
  };

  const submitWithStatus = (targetStatus) => {
    handleSubmit((data) => {
      onSave({
        ...data,
        dept: isSuperAdmin ? data.dept : ownDeptCode,
        status: targetStatus,
        attachmentName,
        targetScope: {
          recipientGroup,
          semester,
          academicYear,
          section,
        },
        targetUsers:
          recipientGroup === 'selected_faculty' || recipientGroup === 'selected_students'
            ? selectedUserIds
            : [],
      });
    })();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialNotice ? 'Edit Notice' : 'Create Notice'}
      subtitle={initialNotice ? `Editing ${initialNotice.id}` : 'Compose and schedule a campus announcement'}
      maxWidth="max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2 w-full">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => submitWithStatus('Draft')}
            className="h-9 px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
          >
            Save as Draft
          </button>
          <button
            type="button"
            onClick={() => submitWithStatus('Scheduled')}
            className="h-9 px-3.5 rounded-md border border-light-primary text-light-primary hover:bg-light-primary-container/30 font-label text-label-md"
          >
            Schedule Notice
          </button>
          <button
            type="button"
            onClick={() => submitWithStatus('Published')}
            className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary font-label text-label-md"
          >
            Publish Now
          </button>
        </div>
      }
    >
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label
            htmlFor="field-notice-title"
            className="block font-label text-label-md text-light-on-surface mb-1"
          >
            Notice Title <span className="text-light-error">*</span>
          </label>
          <input
            id="field-notice-title"
            type="text"
            placeholder="e.g., End-Semester Examination Schedule — Dec 2026"
            {...register('title', {
              required: 'Notice title is required.',
              minLength: { value: 4, message: 'Title must be at least 4 characters.' },
            })}
            className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
          />
          {errors.title && (
            <p className="mt-1 font-body text-body-sm text-light-error">{errors.title.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="field-notice-desc"
            className="block font-label text-label-md text-light-on-surface mb-1"
          >
            Notice Description <span className="text-light-error">*</span>
          </label>
          <div className="rounded-md border border-light-outline-variant overflow-hidden bg-light-surface-container-low">
            <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-light-outline-variant bg-light-surface-container">
              <button
                type="button"
                onClick={() => insertFormatting(' **bold** ')}
                aria-label="Bold"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-lowest"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  format_bold
                </span>
              </button>
              <button
                type="button"
                onClick={() => insertFormatting(' *italic* ')}
                aria-label="Italic"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-lowest"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  format_italic
                </span>
              </button>
              <button
                type="button"
                onClick={() => insertFormatting('\n• ')}
                aria-label="Bullet list"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-lowest"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  format_list_bulleted
                </span>
              </button>
              <button
                type="button"
                onClick={() => insertFormatting(' https://smartcampus.edu')}
                aria-label="Insert link"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-lowest"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  link
                </span>
              </button>
            </div>
            <textarea
              id="field-notice-desc"
              rows={3}
              placeholder="Write the official announcement content..."
              {...register('desc', {
                required: 'Notice description is required.',
                minLength: { value: 10, message: 'Description must be at least 10 characters.' },
              })}
              className="w-full p-3 bg-light-surface-container-low border-0 font-body text-body-sm text-light-on-surface focus:outline-none"
            />
          </div>
          {errors.desc && (
            <p className="mt-1 font-body text-body-sm text-light-error">{errors.desc.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="field-notice-cat"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Category
            </label>
            <select
              id="field-notice-cat"
              {...register('category')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              {NOTICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="field-notice-audience"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Target Audience
            </label>
            <select
              id="field-notice-audience"
              {...register('audience')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              {NOTICE_AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="field-notice-dept"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Department
            </label>
            <select
              id="field-notice-dept"
              disabled={!isSuperAdmin}
              {...register('dept')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface disabled:opacity-70"
            >
              {isSuperAdmin && <option value="All Campus">All Campus</option>}
              {departments.map((d) => (
                <option key={d._id || d.id} value={d.code}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Department / Academic Recipient Targeting */}
        <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-sm text-light-on-surface mb-1">
                Recipient Scope
              </label>
              <select
                value={recipientGroup}
                onChange={(e) => {
                  setRecipientGroup(e.target.value);
                  setSelectedUserIds([]);
                }}
                className="w-full h-9 px-3 rounded-md bg-white border border-light-outline-variant font-body text-body-sm"
              >
                <option value="all">{isSuperAdmin ? 'All Intended Users' : 'All Department Faculty & Students'}</option>
                <option value="department_faculty">All Department Faculty</option>
                <option value="department_students">All Department Students</option>
                <option value="academic_group">Specific Semester / Year / Section</option>
                <option value="selected_faculty">Selected Faculty</option>
                <option value="selected_students">Selected Students</option>
              </select>
            </div>
            {recipientGroup === 'academic_group' && (
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="h-9 px-2 rounded-md bg-white border border-light-outline-variant text-xs"
                >
                  <option value="">Sem</option>
                  {SEMESTER_ROMAN.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="h-9 px-2 rounded-md bg-white border border-light-outline-variant text-xs"
                />
                <input
                  type="text"
                  placeholder="Sec"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="h-9 px-2 rounded-md bg-white border border-light-outline-variant text-xs"
                />
              </div>
            )}
          </div>

          {(recipientGroup === 'selected_faculty' || recipientGroup === 'selected_students') && (
            <div className="max-h-28 overflow-y-auto space-y-1 pt-1">
              {deptUsers
                .filter((u) =>
                  recipientGroup === 'selected_faculty' ? u.role === 'Faculty' : u.role === 'Student'
                )
                .map((u) => {
                  const uid = String(u._id || u.id);
                  return (
                    <label key={uid} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(uid)}
                        onChange={(e) =>
                          setSelectedUserIds((prev) =>
                            e.target.checked ? [...prev, uid] : prev.filter((id) => id !== uid)
                          )
                        }
                      />
                      <span>{u.name} ({u.email})</span>
                    </label>
                  );
                })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="field-notice-priority"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Priority
            </label>
            <select
              id="field-notice-priority"
              {...register('priority')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            >
              {NOTICE_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="field-notice-pub"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Publish Date
            </label>
            <input
              id="field-notice-pub"
              type="date"
              {...register('publishDate', { required: 'Publish date is required.' })}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
          </div>

          <div>
            <label
              htmlFor="field-notice-exp"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Expiry Date
            </label>
            <input
              id="field-notice-exp"
              type="date"
              {...register('expiryDate', {
                required: 'Expiry date is required.',
                validate: (val) =>
                  !publishDateVal || val >= publishDateVal || 'Expiry must be on or after publish date.',
              })}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
            {errors.expiryDate && (
              <p className="mt-1 font-body text-body-sm text-light-error">
                {errors.expiryDate.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low hover:border-light-primary cursor-pointer">
            <span className="flex items-center gap-2 text-light-on-surface-variant min-w-0">
              <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                attach_file
              </span>
              <span className="font-body text-body-sm truncate">
                {attachmentName || 'Attach PDF circular or banner image (optional)'}
              </span>
            </span>
            <span className="font-label text-label-sm text-light-primary shrink-0">Browse</span>
            <input
              type="file"
              className="sr-only"
              onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
            />
          </label>
        </div>
      </form>
    </Modal>
  );
}
