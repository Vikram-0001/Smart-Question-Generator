import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Upload as UploadIcon, FileText, Image, Presentation,
  File, X, CheckCircle, AlertCircle, Loader2, ArrowRight, Cloud
} from 'lucide-react'
import { uploadFiles, fetchUploadStatus } from '../utils/api'
import clsx from 'clsx'

const ACCEPTED_TYPES = {
  'application/pdf': ['.pdf'],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
}

const FILE_ICON = {
  pdf: FileText, ppt: Presentation, pptx: Presentation,
  docx: File, txt: File, jpg: Image, jpeg: Image, png: Image,
}

const STATUS_COLOR = {
  uploaded: 'text-slate-400', extracting: 'text-amber-400', ocr_processing: 'text-blue-400',
  cleaning: 'text-cyan-400', analyzing: 'text-purple-400', ready: 'text-emerald-400',
  failed: 'text-rose-400',
}

const PROCESSING_STAGES = [
  'File uploaded', 'Text extraction', 'OCR processing', 'Text cleaning',
  'Content analysis', 'Topic extraction', 'Ready for generation'
]

export default function Upload() {
  const [files, setFiles] = useState([])   // { file, id, status, progress, error, docId }
  const [uploading, setUploading] = useState(false)

  const onDrop = useCallback((accepted, rejected) => {
    if (rejected.length) {
      rejected.forEach(f => toast.error(`${f.file.name}: ${f.errors[0]?.message}`))
    }
    const newFiles = accepted.map(f => ({
      file: f,
      id: Math.random().toString(36).slice(2),
      status: 'pending',
      progress: 0,
      error: null,
      docId: null,
    }))
    setFiles(prev => [...prev, ...newFiles])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: 50 * 1024 * 1024,
    multiple: true,
  })

  const removeFile = (id) => setFiles(prev => prev.filter(f => f.id !== id))

  const handleUpload = async () => {
    const pending = files.filter(f => f.status === 'pending')
    if (!pending.length) { toast.error('No files to upload'); return }

    setUploading(true)
    const formData = new FormData()
    pending.forEach(f => formData.append('files', f.file))

    // Mark all as uploading
    setFiles(prev => prev.map(f =>
      pending.find(p => p.id === f.id) ? { ...f, status: 'uploading', progress: 0 } : f
    ))

    try {
      const result = await uploadFiles(formData, (pct) => {
        setFiles(prev => prev.map(f =>
          pending.find(p => p.id === f.id) ? { ...f, progress: pct } : f
        ))
      })

      // Map docIds back to file entries
      const docIds = result.documents.map(d => d.id)
      setFiles(prev => {
        let idx = 0
        return prev.map(f => {
          if (pending.find(p => p.id === f.id)) {
            const docId = docIds[idx++] || null
            return { ...f, status: 'processing', docId }
          }
          return f
        })
      })
      toast.success(`${result.uploaded} file(s) uploaded! Processing started...`)

    } catch (e) {
      setFiles(prev => prev.map(f =>
        pending.find(p => p.id === f.id) ? { ...f, status: 'failed', error: e.message } : f
      ))
    } finally {
      setUploading(false)
    }
  }

  // Poll status for processing files
  useEffect(() => {
    const processing = files.filter(f => f.status === 'processing' && f.docId)
    if (!processing.length) return

    const timers = processing.map(f =>
      setInterval(async () => {
        try {
          const statusData = await fetchUploadStatus(f.docId)
          setFiles(prev => prev.map(pf => {
            if (pf.docId !== f.docId) return pf
            if (statusData.status === 'ready') {
              clearInterval(timers.find((_, i) => processing[i].docId === f.docId))
              return { ...pf, status: 'ready' }
            }
            if (statusData.status === 'failed') {
              return { ...pf, status: 'failed', error: statusData.error }
            }
            return { ...pf, status: statusData.status }
          }))
        } catch (_) {}
      }, 3000)
    )
    return () => timers.forEach(clearInterval)
  }, [files.map(f => f.docId).join(',')])

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="section-title">Upload Materials</h1>
        <p className="section-subtitle">Upload educational documents — PDFs, presentations, images, and more.</p>
      </div>

      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={clsx(
          'border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200',
          isDragActive
            ? 'border-purple-500 bg-purple-500/10 scale-[1.01]'
            : 'border-white/15 hover:border-purple-500/50 hover:bg-white/3'
        )}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-3">
          <div className={clsx(
            'w-16 h-16 rounded-2xl flex items-center justify-center transition-all',
            isDragActive ? 'bg-purple-500/30' : 'bg-white/5'
          )}>
            <Cloud className={clsx('w-8 h-8', isDragActive ? 'text-purple-400' : 'text-slate-500')} />
          </div>
          <div>
            <p className="text-slate-200 font-medium">
              {isDragActive ? 'Drop files here...' : 'Drag & drop files here'}
            </p>
            <p className="text-slate-500 text-sm mt-1">or click to select files</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 mt-2">
            {['PDF', 'PPT/PPTX', 'DOCX', 'TXT', 'JPG', 'PNG'].map(t => (
              <span key={t} className="badge badge-purple text-xs">{t}</span>
            ))}
          </div>
          <p className="text-xs text-slate-600">Max file size: 50 MB per file</p>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-200">Files ({files.length})</h2>
            <button onClick={() => setFiles([])} className="text-xs text-slate-500 hover:text-slate-300">Clear all</button>
          </div>

          {files.map(f => {
            const ext = f.file.name.split('.').pop().toLowerCase()
            const Icon = FILE_ICON[ext] || File
            return (
              <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/3 border border-white/8">
                <div className="w-9 h-9 rounded-lg bg-purple-500/15 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 font-medium truncate">{f.file.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-500">{(f.file.size / 1024).toFixed(1)} KB</span>
                    <span className={`text-xs font-medium ${STATUS_COLOR[f.status] || 'text-slate-400'}`}>
                      • {f.status === 'ready' ? '✓ Ready' : f.status}
                    </span>
                    {f.error && <span className="text-xs text-rose-400 truncate">{f.error}</span>}
                  </div>
                  {/* Progress bar */}
                  {f.status === 'uploading' && (
                    <div className="progress-bar mt-1.5">
                      <div className="progress-fill" style={{ width: `${f.progress}%` }} />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {f.status === 'ready' && <CheckCircle className="w-5 h-5 text-emerald-400" />}
                  {f.status === 'failed' && <AlertCircle className="w-5 h-5 text-rose-400" />}
                  {(f.status === 'processing' || f.status === 'uploading') && (
                    <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />
                  )}
                  {f.docId && f.status === 'ready' && (
                    <Link to={`/documents/${f.docId}`}
                      className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
                      View <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                  {f.status === 'pending' && (
                    <button onClick={() => removeFile(f.id)}
                      className="p-1 rounded-lg hover:bg-white/10 text-slate-500 hover:text-rose-400 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}

          {files.some(f => f.status === 'pending') && (
            <button
              onClick={handleUpload}
              disabled={uploading}
              className="btn-primary w-full flex items-center justify-center gap-2 mt-2"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadIcon className="w-4 h-4" />}
              {uploading ? 'Uploading...' : `Upload ${files.filter(f => f.status === 'pending').length} file(s)`}
            </button>
          )}
        </div>
      )}

      {/* Processing stages guide */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-semibold text-slate-300 mb-3">Processing Pipeline</h3>
        <div className="flex flex-wrap gap-2">
          {PROCESSING_STAGES.map((stage, i) => (
            <div key={i} className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-[10px]">
                {i + 1}
              </span>
              {stage}
              {i < PROCESSING_STAGES.length - 1 && <ArrowRight className="w-3 h-3 text-slate-600" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
