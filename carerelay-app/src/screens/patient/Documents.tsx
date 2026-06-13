import React, { useState, useEffect, useRef } from 'react';
import { CloudUpload, Camera, FolderOpen, FileText, Loader2, CheckCircle2, ChevronRight, RefreshCw, AlertCircle } from 'lucide-react';
import { getDocumentDownloadUrl, getDocuments, shareDocument, uploadDocument, DocumentRecord } from '../../lib/api';
import { Skeleton } from '../../components/shared/Skeleton';

const typeColors: Record<string, { bg: string; text: string }> = {
  'Lab Result': { bg: '#ECFEFF', text: '#155E75' },
  'Discharge Paper': { bg: '#EFF6FF', text: '#1E40AF' },
  'Prescription': { bg: '#F5F3FF', text: '#5B21B6' },
  'Document': { bg: '#F1F5F9', text: '#64748B' },
};

function getErrorMessage(err: unknown, fallback: string) {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  try {
    const parsed = JSON.parse(raw);
    return parsed.error || fallback;
  } catch {
    return raw && raw.length < 180 ? raw : fallback;
  }
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  const formatted = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (diffDays === 0) return `Uploaded today`;
  if (diffDays === 1) return `Uploaded ${formatted} · Yesterday`;
  return `Uploaded ${formatted} · ${diffDays} days ago`;
}

const PROCESSING_STALE_MS = 30 * 60 * 1000;

function isProcessingStale(doc: DocumentRecord): boolean {
  return doc.status === 'processing' && Date.now() - new Date(doc.uploaded_at).getTime() > PROCESSING_STALE_MS;
}

export const Documents: React.FC = () => {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [sharing, setSharing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchDocs = async () => {
    try {
      setError(null);
      setSuccess(null);
      setLoading(true);
      const data = await getDocuments();
      setDocs(data.documents);
    } catch (err) {
      console.error('Failed to load documents:', err);
      setError('Could not load documents. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    getDocuments()
      .then((data) => {
        if (!active) return;
        setError(null);
        setDocs(data.documents);
      })
      .catch((err) => {
        console.error('Failed to load documents:', err);
        if (active) setError('Could not load documents. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExts = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
    if (!allowedExts.includes(ext)) {
      setError('Please upload a PDF or image file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File is too large. Upload a document under 10 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    let docType = 'Document';
    if (ext === 'pdf') {
      const nameLower = file.name.toLowerCase();
      if (nameLower.includes('lab') || nameLower.includes('blood') || nameLower.includes('test')) docType = 'Lab Result';
      else if (nameLower.includes('prescription') || nameLower.includes('rx')) docType = 'Prescription';
      else if (nameLower.includes('discharge')) docType = 'Discharge Paper';
    } else if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(ext)) {
      docType = 'Lab Result';
    }

    // Optimistic add — show as processing immediately
    const tempId = `temp_${Date.now()}`;
    const tempDoc: DocumentRecord = {
      id: tempId,
      patient_id: '',
      name: file.name,
      type: docType,
      status: 'processing',
      uploaded_at: new Date().toISOString(),
    };
    setDocs(prev => [tempDoc, ...prev]);
    setUploading(true);

    try {
      const result = await uploadDocument(file, docType);
      setDocs(prev => prev.map(d => d.id === tempId ? result.document : d));
      setSelectedDoc(result.document);
      setError(null);
      setSuccess(`${file.name} uploaded successfully.`);
    } catch (err) {
      console.error('Upload failed:', err);
      setDocs(prev => prev.filter(d => d.id !== tempId));
      setError(getErrorMessage(err, 'Upload failed. Please try again.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCameraCapture = () => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = 'image/*';
      fileInputRef.current.capture = 'environment';
      fileInputRef.current.click();
    }
  };

  const handleBrowseFiles = () => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif';
      fileInputRef.current.removeAttribute('capture');
      fileInputRef.current.click();
    }
  };

  const handleOpenDocument = async () => {
    if (!selectedDoc) return;
    try {
      setOpening(true);
      const data = await getDocumentDownloadUrl(selectedDoc.id);
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('Could not open document:', err);
      setError(getErrorMessage(err, 'Could not open this document file.'));
    } finally {
      setOpening(false);
    }
  };

  const handleShareDocument = async () => {
    if (!selectedDoc) return;
    try {
      setSharing(true);
      await shareDocument(selectedDoc.id);
      setError(null);
      await fetchDocs();
      setSuccess(`${selectedDoc.name} shared with your doctor.`);
      setSelectedDoc(null);
    } catch (err) {
      console.error('Could not share document:', err);
      setError(getErrorMessage(err, 'Could not share document with your doctor.'));
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC]">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileSelect}
        disabled={uploading}
      />

      {/* Header */}
      <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-bold text-[#0F1D3C]">Documents</h1>
            <p className="text-[13px] text-[#64748B] mt-0.5">Upload & track your medical documents</p>
          </div>
          <button
            onClick={fetchDocs}
            disabled={loading}
            aria-label="Refresh medical documents"
            data-testid="patient-documents-refresh"
            className="p-2 rounded-full hover:bg-[#F1F5F9] transition-colors"
            title="Refresh"
          >
            <RefreshCw size={16} className={`text-[#64748B] ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        {/* Upload area */}
        <div className="mx-4 mt-4 mb-4" data-saathi-target="document_upload_area">
          <div className="border-2 border-dashed border-[#CBD5E1] rounded-[14px] bg-[#F8FAFC] p-6 text-center hover:border-[#1B4FD8] hover:bg-[#EFF6FF] transition-all duration-200 group">
            {uploading ? (
              <div className="flex flex-col items-center">
                <Loader2 size={36} className="text-[#1B4FD8] animate-spin mx-auto mb-3" />
                <p className="text-[15px] font-semibold text-[#1B4FD8]">Uploading & analyzing...</p>
                <p className="text-[12px] text-[#64748B] mt-1">AI is reviewing your document</p>
              </div>
            ) : (
              <>
                <CloudUpload size={36} className="text-[#94A3B8] group-hover:text-[#1B4FD8] mx-auto mb-3 transition-colors" />
                <p className="text-[15px] font-semibold text-[#0F1D3C] mb-1">Upload a document</p>
                <p className="text-[12px] text-[#64748B] mb-4">Prescriptions · Lab results · Discharge papers · Referral letters</p>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={handleCameraCapture}
                    aria-label="Take a photo of a medical document"
                    data-saathi-target="take_photo"
                    data-testid="patient-documents-take-photo"
                    className="flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[13px] font-medium text-[#0F1D3C] hover:border-[#1B4FD8] hover:text-[#1B4FD8] transition-colors"
                  >
                    <Camera size={14} /> Take Photo
                  </button>
                  <button
                    onClick={handleBrowseFiles}
                    aria-label="Browse files to upload a medical document"
                    data-saathi-target="browse_files"
                    data-testid="patient-documents-browse-files"
                    className="flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[13px] font-medium text-[#0F1D3C] hover:border-[#1B4FD8] hover:text-[#1B4FD8] transition-colors"
                  >
                    <FolderOpen size={14} /> Browse Files
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-4 mb-4 flex items-center gap-3 bg-[#FEF2F2] border border-[#FECACA] rounded-[10px] px-4 py-3">
            <AlertCircle size={16} className="text-[#DC2626] flex-shrink-0" />
            <p className="text-[13px] text-[#7F1D1D] flex-1">{error}</p>
            <button onClick={() => setError(null)} className="text-[#DC2626] text-[12px] font-medium">Dismiss</button>
          </div>
        )}

        {success && (
          <div className="mx-4 mb-4 flex items-center gap-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-[10px] px-4 py-3">
            <CheckCircle2 size={16} className="text-[#059669] flex-shrink-0" />
            <p className="text-[13px] text-[#166534] flex-1">{success}</p>
            <button onClick={() => setSuccess(null)} className="text-[#047857] text-[12px] font-medium">Dismiss</button>
          </div>
        )}

        {/* Documents list */}
        <div className="px-4">
          <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-3">
            YOUR DOCUMENTS ({loading ? '…' : docs.length})
          </p>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 flex items-center gap-3">
                  <Skeleton width={48} height={56} rounded="8px" />
                  <div className="flex-1 space-y-2">
                    <Skeleton width="70%" height={14} />
                    <Skeleton width="40%" height={12} />
                    <Skeleton width="55%" height={12} />
                  </div>
                </div>
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-16 h-16 rounded-full bg-[#EFF6FF] flex items-center justify-center mb-4">
                <FileText size={28} className="text-[#1B4FD8]" />
              </div>
              <p className="text-[16px] font-semibold text-[#0F1D3C] mb-1">No documents yet</p>
              <p className="text-[13px] text-[#64748B] text-center">Upload your lab results, prescriptions, or discharge papers and our AI will analyze them.</p>
            </div>
          ) : (
            docs.map(doc => {
              const typeColor = typeColors[doc.type] || { bg: '#F1F5F9', text: '#64748B' };
              const staleProcessing = isProcessingStale(doc);
              const canOpenDocument = doc.status !== 'processing' || staleProcessing;
              return (
                <button
                  key={doc.id}
                  type="button"
                  aria-label={`Open document ${doc.name}`}
                  data-testid={`patient-document-card-${doc.id}`}
                  disabled={!canOpenDocument}
                  className={`w-full text-left bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 flex items-center gap-3 transition-all shadow-sm ${
                    canOpenDocument ? 'cursor-pointer hover:border-[#1B4FD8] hover:shadow-md' : 'cursor-not-allowed opacity-80'
                  }`}
                  onClick={() => canOpenDocument && setSelectedDoc(doc)}
                >
                  {/* Thumbnail */}
                  <div className="w-12 h-14 rounded-[8px] bg-[#EFF6FF] flex items-center justify-center flex-shrink-0 relative">
                    <FileText size={22} className="text-[#1B4FD8]" />
                    {doc.status === 'processing' && !staleProcessing && (
                      <div className="absolute inset-0 bg-white/80 rounded-[8px] flex items-center justify-center">
                        <Loader2 size={16} className="text-[#1B4FD8] animate-spin" />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-[#0F1D3C] truncate">{doc.name}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: typeColor.bg, color: typeColor.text }}>
                        {doc.type}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#64748B] mt-1">{formatDate(doc.uploaded_at)}</p>
                  </div>

                  {/* Status */}
                  <div className="flex-shrink-0 flex flex-col items-end gap-1">
                    {doc.status === 'processing' && !staleProcessing && (
                      <span className="text-[12px] text-[#1B4FD8] flex items-center gap-1">
                        <Loader2 size={12} className="animate-spin" /> Analyzing...
                      </span>
                    )}
                    {staleProcessing && (
                      <span className="text-[12px] text-[#D97706] font-medium">Analysis unavailable</span>
                    )}
                    {doc.status === 'complete' && (
                      <span className="text-[12px] text-[#1B4FD8] font-medium">View summary</span>
                    )}
                    {doc.status === 'linked' && (
                      <div className="flex items-center gap-1">
                        <CheckCircle2 size={14} className="text-[#0D9488]" />
                        <span className="text-[11px] text-[#0D9488] font-medium">Linked</span>
                      </div>
                    )}
                    <ChevronRight size={14} className="text-[#CBD5E1]" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Doc detail panel */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col animate-slide-up" style={{ maxWidth: 480, margin: '0 auto' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#F1F5F9]">
            <button onClick={() => setSelectedDoc(null)} className="text-[#1B4FD8] font-medium text-[14px]">← Back</button>
            <h2 className="text-[15px] font-semibold text-[#0F1D3C]">Document</h2>
            <div />
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <div className="bg-[#EFF6FF] rounded-[14px] p-6 flex items-center justify-center mb-4 min-h-[160px]">
              <div className="text-center">
                <FileText size={48} className="text-[#1B4FD8] mx-auto mb-2" />
                <p className="text-[14px] font-semibold text-[#0F1D3C]">{selectedDoc.name}</p>
                <p className="text-[12px] text-[#64748B] mt-1">{formatDate(selectedDoc.uploaded_at)}</p>
              </div>
            </div>
            {selectedDoc.storage_path && (
              <button
                className="w-full bg-white border border-[#E2E8F0] text-[#1B4FD8] font-semibold py-3 rounded-[10px] hover:border-[#1B4FD8] transition-colors mb-3"
                onClick={handleOpenDocument}
                disabled={opening}
              >
                {opening ? 'Opening...' : 'Preview / Download File'}
              </button>
            )}

            {isProcessingStale(selectedDoc) && (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[12px] p-4 mb-4">
                <p className="text-[13px] font-semibold text-[#92400E]">Analysis unavailable</p>
                <p className="text-[12px] text-[#92400E]/80 mt-1">
                  This document has been processing for more than 30 minutes. The file is still saved, but AI analysis did not finish.
                </p>
              </div>
            )}

            {selectedDoc.ai_summary ? (
              <div className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-4">
                <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  ✨ AI Analysis
                </p>
                <p className="text-[14px] text-[#1E2B4A] leading-relaxed mb-4">{selectedDoc.ai_summary}</p>
                {selectedDoc.linked_task_id && (
                  <div className="flex items-center gap-2 pt-3 border-t border-[#E2E8F0]">
                    <CheckCircle2 size={14} className="text-[#0D9488]" />
                    <span className="text-[12px] text-[#0D9488] font-medium">Linked to a care task</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[12px] p-4 mb-4 text-center">
                <p className="text-[13px] text-[#64748B]">No AI analysis available for this document.</p>
              </div>
            )}

            <button
              className="w-full bg-[#1B4FD8] text-white font-semibold py-3.5 rounded-[10px] hover:bg-[#1744C0] transition-colors"
              onClick={handleShareDocument}
              disabled={sharing}
            >
              {sharing ? 'Sharing...' : 'Share with Doctor'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
