import React, { useMemo, useRef, useState } from 'react';
import { Download, Eye, FileText, Search, Trash2, Upload, X } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import type { SampleLibraryFile } from '../../data/phase1SampleData';
import { EmptyStateCard, Phase1Banner, SampleBadge } from '../../components/phase1/Phase1Primitives';

export function Phase1LibraryPage() {
  const { notify } = useNexus();
  const { files, deleteFile, addSampleUpload } = useWorkspacePhase1();

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'uploaded' | 'generated'>('all');
  const [previewFile, setPreviewFile] = useState<SampleLibraryFile | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (kindFilter !== 'all' && f.kind !== kindFilter) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.format.toLowerCase().includes(q);
    });
  }, [files, query, kindFilter]);

  const handleDownload = (file: SampleLibraryFile) => {
    const blob = new Blob([file.previewText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.format === 'MD' || file.format === 'CSV' ? file.name : `${file.name}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`Downloaded preview text for ${file.name}`);
  };

  const handleLocalFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const ext = picked.name.split('.').pop()?.toUpperCase();
    const format: SampleLibraryFile['format'] =
      ext === 'PDF' || ext === 'DOCX' || ext === 'CSV' || ext === 'MD' ? ext : 'PDF';
    addSampleUpload({
      id: `lib-${Date.now()}`,
      isSample: true,
      name: picked.name,
      kind: 'uploaded',
      format,
      sizeKb: Math.max(1, Math.round(picked.size / 1024)),
      uploadedAt: 'Just now (local only)',
      previewText: `Selected locally in Phase 1: ${picked.name} (${Math.max(1, Math.round(picked.size / 1024))} KB).\nServer-side PDF/DOCX text extraction & page citations activate in Phase 3.`,
    });
    notify('Added to local SAMPLE Library (server parsing activates in Phase 3)');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <Phase1Banner
        title="Library"
        subtitle="Uploaded and generated files. Phase 1 supports local preview & download; server PDF parsing arrives in Phase 3."
        rightSlot={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.csv,.md"
              className="hidden"
              onChange={handleLocalFilePick}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Add file (local)
            </button>
          </>
        }
      />

      <div className="p-4 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#59636E] dark:text-[#8D8D97] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files by name or format..."
            aria-label="Search library files"
            className="w-full h-10 pl-10 pr-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'uploaded', 'generated'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize cursor-pointer ${
                kindFilter === k
                  ? 'bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013]'
                  : 'border border-[#E5E7EB] dark:border-[#26262C] text-[#59636E] dark:text-[#B4B4BC]'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyStateCard
          title="No files match your search"
          description="Clear the search filter or add a local file for preview."
          actionLabel="Clear search"
          onAction={() => {
            setQuery('');
            setKindFilter('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((file) => (
            <article
              key={file.id}
              className="p-4 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] dark:bg-[#1C1527] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-[#2F5BEA] dark:text-[#C4A5ED]" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <SampleBadge />
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F3F4F6] dark:bg-[#1C1C21] text-[#1F2328] dark:text-[#B4B4BC] uppercase">
                      {file.format}
                    </span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6] break-all">{file.name}</div>
                <div className="text-xs text-[#59636E] dark:text-[#8D8D97]">
                  {file.kind === 'uploaded' ? 'Uploaded' : 'Generated'} · {file.sizeKb} KB
                  {file.pages ? ` · ${file.pages} pages` : ''} · {file.uploadedAt}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#26262C] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewFile(file)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(file)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>

                {confirmDeleteId === file.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        deleteFile(file.id);
                        setConfirmDeleteId(null);
                        notify('File removed from local SAMPLE Library');
                      }}
                      className="px-2.5 py-1 rounded-full bg-[#C93434] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 text-[11px] text-[#59636E] dark:text-[#8D8D97] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete ${file.name}`}
                    onClick={() => setConfirmDeleteId(file.id)}
                    className="p-1.5 rounded-full text-[#C93434] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <div role="dialog" aria-modal="true" aria-label={`Preview ${previewFile.name}`} className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setPreviewFile(null)} />
          <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#26262C] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6] truncate">{previewFile.name}</h2>
                  <SampleBadge />
                </div>
                <p className="text-xs text-[#59636E] dark:text-[#8D8D97]">{previewFile.format} · {previewFile.sizeKb} KB</p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewFile(null)}
                className="p-1.5 rounded-full text-[#59636E] dark:text-[#8D8D97] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-5 text-xs font-mono whitespace-pre-wrap leading-relaxed text-[#1F2328] dark:text-[#F4F4F6] bg-[#FAFAF8] dark:bg-[#0F0F12] max-h-[60vh] overflow-y-auto">
              {previewFile.previewText}
            </pre>
            <div className="px-5 py-3 border-t border-[#E5E7EB] dark:border-[#26262C] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownload(previewFile)}
                className="px-4 py-2 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold cursor-pointer"
              >
                Download
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
