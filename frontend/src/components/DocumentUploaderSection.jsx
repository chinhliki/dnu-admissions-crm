import React, { useEffect, useRef, useState } from 'react';
import { Upload, FileText, Trash2, Download, X, ZoomIn, Lock, Check } from 'lucide-react';
import api from '../services/api';
import { DOC_CHECKLIST_ITEMS, getDocProgress, formatDateTime } from '../utils/labels';

function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Tự động nén ảnh dung lượng lớn (tối đa cạnh 1400px, JPEG 84%) trên trình duyệt
 * trước khi gửi lên máy chủ để tiết kiệm lưu trữ và tải nhanh.
 */
async function compressImageIfNeeded(file) {
  if (!file.type.startsWith('image/')) return file;
  if (file.size <= 350 * 1024) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(file);
    };
    img.src = objUrl;
  });
}

function SecureThumb({ applicantId, doc, onOpen }) {
  const [blobUrl, setBlobUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const isImage = doc.mimeType?.startsWith('image/');

  useEffect(() => {
    if (!isImage) return undefined;
    let cancelled = false;
    let createdUrl = '';
    api
      .get(`/applicants/${applicantId}/documents/${doc.id}/file`, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.data);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [applicantId, doc.id, isImage]);

  return (
    <button
      type="button"
      onClick={() => onOpen(doc.id)}
      className="group relative w-full h-36 bg-slate-100 rounded-t-md overflow-hidden flex items-center justify-center border-b border-slate-200 focus:outline-none"
    >
      {isImage ? (
        blobUrl ? (
          <img
            src={blobUrl}
            alt={doc.fileName}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
          />
        ) : failed ? (
          <span className="text-xs text-slate-400">Không tải được ảnh</span>
        ) : (
          <span className="text-xs text-slate-400">Đang tải ảnh...</span>
        )
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-slate-500">
          <FileText className="w-8 h-8 text-dnu-navy/70" />
          <span className="text-[11px] font-medium uppercase">Tệp PDF</span>
        </div>
      )}

      <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 transition flex items-center justify-center">
        <span className="opacity-0 group-hover:opacity-100 transition bg-white/95 text-slate-800 rounded-md px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1 shadow-sm">
          <ZoomIn className="w-3.5 h-3.5" />
          Phóng to kiểm tra
        </span>
      </span>
    </button>
  );
}

export default function DocumentUploaderSection({
  applicantId,
  applicantStatus,
  docChecklist,
  documents = [],
  onUpdated,
  onOpenPreview,
  onDeleteDoc,
  canUpload = false,
  canDelete = false,
  lockNotice = '',
  initialDocType = 'cccd',
}) {
  const fileInputRef = useRef(null);
  const [docType, setDocType] = useState(initialDocType);
  const [note, setNote] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [markSubmitted, setMarkSubmitted] = useState(
    ['NEW', 'CONTACTING', 'INTERESTED', 'NEEDS_SUPPLEMENT'].includes(applicantStatus)
  );
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setDocType(initialDocType);
  }, [initialDocType]);

  const handleFileChange = (fileList) => {
    const arr = Array.from(fileList || []);
    if (arr.length === 0) return;
    setSelectedFiles((prev) => [...prev, ...arr].slice(0, 10));
    setStatusMsg({ type: '', text: '' });
  };

  const removeSelected = (idx) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!canUpload || selectedFiles.length === 0) return;
    setUploading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('docType', docType);
      if (note.trim()) fd.append('note', note.trim());
      fd.append('markSubmitted', String(markSubmitted));

      for (const rawFile of selectedFiles) {
        const processed = await compressImageIfNeeded(rawFile);
        fd.append('files', processed, processed.name);
      }

      const res = await api.post(`/applicants/${applicantId}/documents`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSelectedFiles([]);
      setNote('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMsg({ type: 'success', text: res.data.message || 'Đã tải ảnh hồ sơ thành công.' });
      if (onUpdated) onUpdated();
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Tải lên tệp thất bại. Kiểm tra định dạng JPG/PNG/PDF (≤ 3MB).',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc) => {
    try {
      const res = await api.get(`/applicants/${applicantId}/documents/${doc.id}/file`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName || 'ho_so';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setStatusMsg({ type: 'error', text: 'Không thể tải tệp xuống.' });
    }
  };

  const grouped = DOC_CHECKLIST_ITEMS.map((item) => ({
    ...item,
    items: documents.filter((d) => d.docType === item.key),
  })).filter((g) => g.items.length > 0);

  const canMarkSubmitted = ['NEW', 'CONTACTING', 'INTERESTED', 'NEEDS_SUPPLEMENT'].includes(
    applicantStatus
  );
  const uploadedTypes = [...new Set(documents.map((d) => d.docType))];
  const progress = getDocProgress(docChecklist, uploadedTypes);

  return (
    <div className="space-y-5">
      {/* Compact Submitted Items Summary Strip */}
      <div className="border border-slate-200 rounded-md p-3.5 bg-white space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">
            Tiến độ ảnh hồ sơ:{' '}
            <span className={progress.uploaded >= 4 ? 'text-emerald-700' : 'text-dnu-navy'}>
              {progress.uploaded} / {progress.total} mục có ảnh
            </span>
            <span className="font-normal text-slate-400 ml-2">
              (Đã tích duyệt: {progress.verified}/{progress.total})
            </span>
          </span>
          <span className="text-slate-400 tabular-nums">
            Tổng {documents.length} tệp ảnh / PDF
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DOC_CHECKLIST_ITEMS.map((item) => {
            const count = documents.filter((d) => d.docType === item.key).length;
            const hasFile = count > 0;
            const isVerified = hasFile && Boolean(docChecklist?.[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => canUpload && setDocType(item.key)}
                className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border transition ${
                  isVerified
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800 font-medium'
                    : hasFile
                    ? 'bg-blue-50/80 border-blue-200 text-dnu-navy font-medium'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300'
                } ${canUpload ? 'cursor-pointer' : 'cursor-default'}`}
                title={
                  isVerified
                    ? `${item.label} – Đã có ảnh & đã tích kiểm duyệt`
                    : hasFile
                    ? `${item.label} – Đã tải ảnh, chờ kiểm duyệt tích xác nhận`
                    : `${item.label} – Chưa có ảnh`
                }
              >
                {isVerified ? (
                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                ) : hasFile ? (
                  <span className="w-2 h-2 rounded-full bg-dnu-navy shrink-0" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                )}
                <span>{item.short}</span>
                {count > 0 && (
                  <span className="text-[10.5px] opacity-75 tabular-nums">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Upload Form (strictly shown only to authorized editors) */}
      {canUpload ? (
        <form
          onSubmit={handleUpload}
          className="bg-[#f9fafb] border border-slate-200 rounded-md p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-700">
              Tải lên ảnh / bản scan hồ sơ xét tuyển online
            </div>
            <span className="text-[11px] text-slate-400">JPG, PNG, WebP, PDF · Tự động nén ảnh</span>
          </div>

          {statusMsg.text && (
            <div
              className={`px-3 py-2 rounded text-xs border ${
                statusMsg.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Loại giấy tờ</label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="input-base py-1.5 text-[13px]"
              >
                {DOC_CHECKLIST_ITEMS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Ghi chú ảnh (tùy chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Mặt trước CCCD, Học bạ lớp 12..."
                className="input-base py-1.5 text-[13px]"
              />
            </div>
          </div>

          {/* File Drop / Picker */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files);
            }}
            className="border border-dashed border-slate-300 rounded-md bg-white p-4 text-center hover:border-dnu-navy/60 transition"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => handleFileChange(e.target.files)}
              className="hidden"
              id="applicant-doc-upload"
            />
            <label
              htmlFor="applicant-doc-upload"
              className="cursor-pointer inline-flex flex-col items-center gap-1"
            >
              <Upload className="w-5 h-5 text-slate-400" />
              <span className="text-[13px] font-medium text-dnu-navy hover:underline">
                Chọn ảnh từ máy tính / điện thoại
              </span>
              <span className="text-[11.5px] text-slate-400">
                hoặc kéo thả nhiều ảnh vào đây (tối đa 10 tệp / lượt)
              </span>
            </label>

            {selectedFiles.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5 justify-center">
                {selectedFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded"
                  >
                    <span className="max-w-[180px] truncate">{f.name}</span>
                    <span className="text-[11px] text-slate-400">({formatFileSize(f.size)})</span>
                    <button
                      type="button"
                      onClick={() => removeSelected(idx)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {canMarkSubmitted ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markSubmitted}
                  onChange={(e) => setMarkSubmitted(e.target.checked)}
                  className="rounded border-slate-300 text-dnu-navy"
                />
                <span>Đồng thời chuyển trạng thái sang &ldquo;Đã nộp hồ sơ&rdquo;</span>
              </label>
            ) : (
              <span className="text-xs text-slate-400">
                Sau khi tải ảnh lên, mục tương ứng sẽ được mở khóa cho Cán bộ kiểm duyệt tích xác nhận.
              </span>
            )}

            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="btn-primary text-xs py-1.5 px-3.5 shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Đang nén & tải lên...' : `Tải lên (${selectedFiles.length} tệp)`}
            </button>
          </div>
        </form>
      ) : (
        lockNotice && (
          <div className="px-3.5 py-2.5 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>{lockNotice}</span>
          </div>
        )
      )}

      {/* Uploaded Document Gallery */}
      {documents.length === 0 ? (
        <div className="py-8 text-center text-[13px] text-slate-400">
          Chưa có hình ảnh hoặc tệp hồ sơ xét tuyển nào được tải lên.
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <div key={group.key} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <h3 className="text-xs font-semibold text-slate-700">{group.label}</h3>
                <span className="text-[11.5px] text-slate-400 tabular-nums">
                  {group.items.length} tệp
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {group.items.map((doc) => (
                  <div
                    key={doc.id}
                    className="border border-slate-200 rounded-md bg-white overflow-hidden flex flex-col"
                  >
                    <SecureThumb applicantId={applicantId} doc={doc} onOpen={onOpenPreview} />
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium text-slate-800 truncate" title={doc.fileName}>
                          {doc.fileName}
                        </div>
                        {doc.note && (
                          <div className="text-[11.5px] text-slate-500 mt-0.5 line-clamp-2">
                            {doc.note}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[11px] text-slate-400">
                        <span className="truncate">
                          {formatFileSize(doc.fileSize)} · {formatDateTime(doc.createdAt).split(' · ')[1] || ''}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-dnu-navy"
                            title="Tải xuống"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && onDeleteDoc && (
                            <button
                              type="button"
                              onClick={() => onDeleteDoc(doc)}
                              className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                              title="Xóa tệp"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
