import { useParams, Link } from 'react-router-dom'
import { useQuery } from 'react-query'
import { fetchDocument } from '../utils/api'
import {
  FileText, ArrowLeft, Zap, Tag, BookOpen,
  Loader2, AlertCircle, CheckCircle, Clock
} from 'lucide-react'

export default function DocumentDetail() {
  const { id } = useParams()
  const { data, isLoading, error } = useQuery(['document', id], () => fetchDocument(id), {
    refetchInterval: (data) => data?.document?.status !== 'ready' ? 5000 : false,
  })

  if (isLoading) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-purple-400 animate-spin" /></div>
  if (error || !data) return <div className="text-rose-400 text-center py-16"><AlertCircle className="w-8 h-8 mx-auto mb-2" />Document not found.</div>

  const { document: doc, extracted_content, topics } = data

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-slide-up">
      <Link to="/documents" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 mb-2">
        <ArrowLeft className="w-4 h-4" /> Back to Documents
      </Link>

      {/* Header */}
      <div className="glass-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-purple-500/15 border border-purple-500/20 flex items-center justify-center">
              <FileText className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-100">{doc.original_filename}</h1>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="badge badge-purple">{doc.file_type?.toUpperCase()}</span>
                <span className="badge badge-cyan">{(doc.file_size/1024).toFixed(1)} KB</span>
                {doc.page_count && <span className="badge badge-blue">{doc.page_count} pages</span>}
                {doc.slide_count && <span className="badge badge-blue">{doc.slide_count} slides</span>}
                <span className={`badge ${doc.status === 'ready' ? 'badge-green' : doc.status === 'failed' ? 'badge-red' : 'badge-yellow'}`}>
                  {doc.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Uploaded: {new Date(doc.upload_date).toLocaleString()}
                {doc.processed_date && ` · Processed: ${new Date(doc.processed_date).toLocaleString()}`}
              </p>
            </div>
          </div>
          {doc.status === 'ready' && (
            <Link to={`/generate?doc=${id}`} className="btn-primary flex items-center gap-2 shrink-0">
              <Zap className="w-4 h-4" /> Generate Questions
            </Link>
          )}
        </div>
        {doc.error_message && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
            <p className="text-sm text-rose-300">{doc.error_message}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Topics */}
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Tag className="w-4 h-4 text-purple-400" />
            <h2 className="text-sm font-semibold text-slate-200">Extracted Topics ({topics?.length || 0})</h2>
          </div>
          {topics?.length === 0 && <p className="text-xs text-slate-500">Topics will appear after processing.</p>}
          <div className="flex flex-wrap gap-2">
            {topics?.map(t => (
              <div key={t.id} className="badge badge-purple flex flex-col items-start">
                <span className="text-xs font-medium">{t.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Content Blocks */}
        <div className="glass-card p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-200">Extracted Content ({data.content_count} blocks)</h2>
          </div>
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {extracted_content?.length === 0 && (
              <p className="text-xs text-slate-500">Content will appear after processing completes.</p>
            )}
            {extracted_content?.map(block => (
              <div key={block.id} className="p-3 rounded-xl bg-white/3 border border-white/5">
                <div className="flex items-center gap-2 mb-1.5">
                  {block.page_number && <span className="badge badge-blue text-[10px]">Page {block.page_number}</span>}
                  {block.slide_number && <span className="badge badge-purple text-[10px]">Slide {block.slide_number}</span>}
                  {block.section_title && <span className="text-xs text-slate-400 font-medium">{block.section_title}</span>}
                  {block.is_ocr && <span className="badge badge-yellow text-[10px]">OCR</span>}
                  <span className="ml-auto text-[10px] text-slate-600">{block.word_count} words</span>
                </div>
                <p className="text-xs text-slate-300 line-clamp-3">{block.text_preview}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
