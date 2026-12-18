import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Download,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api from '../services/api';
import { DOC_CHECKLIST_ITEMS, formatDateTime } from '../utils/labels';

const DOC_LABEL_MAP = Object.fromEntries(DOC_CHECKLIST_ITEMS.map((i) => [i.key, i.label]));
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

export default function DocumentPreviewModal({
  applicantId,
  documents = [],
  activeDocId,
  onSelectDoc,
  onClose,
  canDelete = false,
  onDelete,
}) {
  const [blobUrl, setBlobUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Zoom, rotate, pan states
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const currentIndex = documents.findIndex((d) => d.id === activeDocId);
  const doc = currentIndex >= 0 ? documents[currentIndex] : null;
  const isPdf = doc?.mimeType === 'application/pdf';

  const resetTransform = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const stepZoom = useCallback((delta) => {
    setZoom((prev) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev + delta).toFixed(2))));
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const goPrev = useCallback(() => {
    if (documents.length <= 1 || currentIndex < 0) return;
    const prevIdx = (currentIndex - 1 + documents.length) % documents.length;
    onSelectDoc(documents[prevIdx].id);
  }, [documents, currentIndex, onSelectDoc]);

  const goNext = useCallback(() => {
    if (documents.length <= 1 || currentIndex < 0) return;
    const nextIdx = (currentIndex + 1) % documents.length;
    onSelectDoc(documents[nextIdx].id);
  }, [documents, currentIndex, onSelectDoc]);

  // Fetch file binary securely whenever activeDocId changes
  useEffect(() => {
    if (!doc) return undefined;
    let cancelled = false;
    let createdUrl = '';
    setLoading(true);
    setError('');
    setBlobUrl('');
    resetTransform();

    api
      .get(`/applicants/${applicantId}/documents/${doc.id}/file`, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.data);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setError('Không thể tải tệp hồ sơ.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [applicantId, doc, resetTransform]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!doc) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
      else if (!isPdf && (e.key === '+' || e.key === '=')) stepZoom(0.25);
      else if (!isPdf && e.key === '-') stepZoom(-0.25);
      else if (!isPdf && e.key === '0') resetTransform();
      else if (!isPdf && (e.key === 'r' || e.key === 'R')) setRotation((r) => (r + 90) % 360);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, isPdf, onClose, goPrev, goNext, stepZoom, resetTransform]);

  if (!doc) return null;

  const handleWheel = (e) => {
    if (isPdf) return;
    e.preventDefault();
    stepZoom(e.deltaY < 0 ? 0.25 : -0.25);
  };

  const handleMouseDown = (e) => {
    if (isPdf || zoom <= 1) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    setOffset({
      x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
    });
  };

  const handleMouseUp = () => {
    if (dragging) setDragging(false);
  };

  const handleDoubleClick = () => {
    if (isPdf) return;
    if (zoom > 1) {
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    } else {
      setZoom(2.25);
    }
  };

  const handleDownload = () => {
    if (!blobUrl) return;
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = doc.fileName || 'ho_so';
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg max-w-5xl w-full h-[92vh] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header & Controls */}
        <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 truncate">{doc.fileName}</span>
              {documents.length > 1 && (
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                  {currentIndex + 1} / {documents.length}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {DOC_LABEL_MAP[doc.docType] || doc.docType}
              {doc.uploadedBy?.fullName ? ` · Tải bởi ${doc.uploadedBy.fullName}` : ''}
              {` · ${formatDateTime(doc.createdAt)}`}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {!isPdf && (
              <div className="inline-flex items-center border border-slate-200 rounded-md bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => stepZoom(-0.25)}
                  disabled={zoom <= MIN_ZOOM}
                  className="p-1.5 rounded hover:bg-white text-slate-700 disabled:opacity-35"
                  title="Thu nhỏ (-)"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={resetTransform}
                  className="px-2 py-1 text-xs font-medium text-slate-700 hover:bg-white rounded tabular-nums min-w-[52px]"
                  title="Đặt về 100% (phím 0)"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => stepZoom(0.25)}
                  disabled={zoom >= MAX_ZOOM}
                  className="p-1.5 rounded hover:bg-white text-slate-700 disabled:opacity-35"
                  title="Phóng to (+)"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <div className="h-4 w-px bg-slate-200 mx-0.5" />
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-1.5 rounded hover:bg-white text-slate-700"
                  title="Xoay ảnh 90° (phím R)"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={resetTransform}
                  className="p-1.5 rounded hover:bg-white text-slate-600"
                  title="Đặt lại góc nhìn"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownload}
              disabled={!blobUrl}
              className="btn-secondary text-xs py-1.5 px-2.5"
              title="Tải tệp xuống"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tải về</span>
            </button>

            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(doc)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-600"
                title="Xóa tệp này"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
              title="Đóng (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Image / PDF Viewport */}
        <div
          className={`relative flex-1 bg-[#1e2430] overflow-hidden flex items-center justify-center select-none ${
            !isPdf && zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {loading ? (
            <span className="text-sm text-slate-300">Đang tải tệp hồ sơ...</span>
          ) : error ? (
            <span className="text-sm text-rose-300">{error}</span>
          ) : isPdf ? (
            <iframe
              src={blobUrl}
              title={doc.fileName}
              className="w-full h-full bg-white"
            />
          ) : (
            <img
              src={blobUrl}
              alt={doc.fileName}
              draggable={false}
              onDoubleClick={handleDoubleClick}
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                transition: dragging ? 'none' : 'transform 120ms ease-out',
              }}
              className="max-w-[92%] max-h-[92%] object-contain rounded shadow-lg bg-white"
            />
          )}

          {/* Prev / Next Navigation Buttons */}
          {documents.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/65 hover:bg-slate-900/90 text-white shadow transition"
                title="Ảnh trước (←)"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/65 hover:bg-slate-900/90 text-white shadow transition"
                title="Ảnh tiếp theo (→)"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Footer Hints & Note */}
        <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500">
          <div className="truncate">
            {doc.note ? (
              <span>
                <strong className="text-slate-700">Ghi chú:</strong> {doc.note}
              </span>
            ) : (
              <span>Kiểm tra rõ thông tin CCCD, học bạ trước khi duyệt hồ sơ.</span>
            )}
          </div>
          {!isPdf && (
            <div className="text-slate-400 shrink-0 hidden sm:block">
              Cuộn chuột hoặc nhấp đúp để phóng to · Giữ chuột kéo di chuyển · Phím R để xoay
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
