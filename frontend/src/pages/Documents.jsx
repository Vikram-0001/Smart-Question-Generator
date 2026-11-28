import { useQuery, useMutation, useQueryClient } from 'react-query'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  FileText, Trash2, Eye, Zap, Search,
  CheckCircle, AlertCircle, Loader2, Clock, Image, Presentation, File
} from 'lucide-react'
import { fetchDocuments, deleteDocument } from '../utils/api'
import { useState } from 'react'
import clsx from 'clsx'

const FILE_ICON = { pdf: FileText, ppt: Presentation, pptx: Presentation, jpg: Image, jpeg: Image, png: Image, docx: File, txt: File }
const STATUS_INFO = {
  ready:      { label: 'Ready',      cls: 'badge-green',  icon: CheckCircle },
  failed:     { label: 'Failed',     cls: 'badge-red',    icon: AlertCircle },
  uploaded:   { label: 'Uploaded',   cls: 'badge',        icon: Clock },
  extracting: { label: 'Extracting', cls: 'badge-yellow', icon: Loader2 },
  analyzing:  { label: 'Analyzing',  cls: 'badge-purple', icon: Loader2 },
  cleaning:   { label: 'Cleaning',   cls: 'badge-cyan',   icon: Loader2 },
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes/1024).toFixed(1)} KB`
  return `${(bytes/1024/1024).toFixed(1)} MB`
}

export default function Documents() {
  const [search, setSearch] = useState('')
  const qc = useQueryClient()
  const { data, isLoading } = useQuery('documents', fetchDocuments, { refetchInterval: 8000 })
  const deleteMut = useMutation(deleteDocument, {
    onSuccess: () => { toast.success('Document deleted'); qc.invalidateQueries('documents') },
  })

  const docs = data?.documents || []
  const filtered = docs.filter(d =>
    d.filename.toLowerCase().includes(search.toLowerCase()) ||
    d.file_type.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="section-title">My Documents</h1>
          <p className="section-subtitle">All uploaded files and their extraction status</p>
        </div>
        <Link to="/upload" className="btn-primary flex items-center gap-2 text-sm">
          + Upload New
        </Link>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input-field pl-9"
          placeholder="Search documents..."
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-purple-400 animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-16 text-center">
          <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No documents found. <Link to="/upload" className="text-purple-400 hover:underline">Upload your first document →</Link></p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(doc => {
            const Icon = FILE_ICON[doc.file_type] || File
            const statusInfo = STATUS_INFO[doc.status] || STATUS_INFO.uploaded
            const StatusIcon = statusInfo.icon
            return (
              <div key={doc.id} className="glass-card-hover p-5 group flex flex-col gap-3">
                {/* Header */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/20 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-100 truncate" title={doc.filename}>{doc.filename}</p>
                    <p className="text-xs text-slate-500 uppercase tracking-wide">{doc.file_type} · {formatSize(doc.file_size)}</p>
                  </div>
                </div>

                {/* Meta */}
                <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                  {doc.page_count && <span>📄 {doc.page_count} pages</span>}
                  {doc.slide_count && <span>🖼 {doc.slide_count} slides</span>}
                  <span>🕐 {new Date(doc.upload_date).toLocaleDateString()}</span>
                </div>

                {/* Status */}
                <div className="flex items-center justify-between">
                  <span className={clsx('badge', statusInfo.cls, 'flex items-center gap-1')}>
                    <StatusIcon className={clsx('w-3 h-3', doc.status !== 'ready' && doc.status !== 'failed' && 'animate-spin')} />
                    {statusInfo.label}
                  </span>
                  {doc.error_message && (
                    <span className="text-xs text-rose-400 truncate max-w-[140px]" title={doc.error_message}>
                      {doc.error_message}
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 mt-auto pt-1 border-t border-white/5">
                  <Link to={`/documents/${doc.id}`}
                    className="btn-secondary flex items-center gap-1.5 text-xs py-1.5 px-3 flex-1 justify-center">
                    <Eye className="w-3.5 h-3.5" /> View
                  </Link>
                  {doc.status === 'ready' && (
                    <Link to={`/generate?doc=${doc.id}`}
                      className="btn-primary flex items-center gap-1.5 text-xs py-1.5 px-3 flex-1 justify-center">
                      <Zap className="w-3.5 h-3.5" /> Generate
                    </Link>
                  )}
                  <button
                    onClick={() => { if (confirm('Delete this document?')) deleteMut.mutate(doc.id) }}
                    className="btn-danger flex items-center gap-1 text-xs py-1.5 px-2.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
