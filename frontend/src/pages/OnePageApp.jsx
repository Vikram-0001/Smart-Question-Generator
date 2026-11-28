import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import {
  Brain, Upload, FileText, CheckCircle, AlertCircle, Loader2,
  Zap, Download, Eye, EyeOff, RefreshCw, Sparkles
} from 'lucide-react'
import clsx from 'clsx'
import {
  uploadFiles,
  fetchUploadStatus,
  fetchDocumentContent,
  generateFromDocument,
  exportQuestionsPdf,
  exportQuestionsCsv,
} from '../utils/api'

const ACCEPTED_TYPES = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
}

const QUESTION_TYPES = [
  { value: 'mcq', label: 'Multiple Choice (MCQ)' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'long_answer', label: 'Long Answer' },
  { value: 'true_false', label: 'True / False' },
]

const NUM_PRESETS = [5, 10, 15, 20, 30]
const DIFFICULTIES = ['easy', 'medium', 'hard']

const STATUS_LABELS = {
  uploading: 'Uploading file...',
  uploaded: 'Queued for extraction...',
  extracting: 'Extracting text from PDF...',
  ocr_processing: 'Running OCR...',
  cleaning: 'Cleaning & preprocessing text...',
  analyzing: 'Analyzing topics...',
  ready: 'Ready for question generation',
  failed: 'Processing failed',
}

export default function OnePageApp() {
  // Step 1: Upload & Document state
  const [doc, setDoc] = useState(null) // { id, filename, fileSize, status, pageCount, error }
  const [uploadPct, setUploadPct] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
  const [previewText, setPreviewText] = useState('')
  const [loadingPreview, setLoadingPreview] = useState(false)

  // Step 2: Generation config
  const [selectedTypes, setSelectedTypes] = useState(['mcq'])
  const [numQuestions, setNumQuestions] = useState(10)
  const [customNum, setCustomNum] = useState(false)
  const [difficulty, setDifficulty] = useState('medium')

  // Step 3: Results
  const [generating, setGenerating] = useState(false)
  const [questions, setQuestions] = useState(null)
  const [revealedAnswers, setRevealedAnswers] = useState({})

  const onDrop = useCallback(async (accepted, rejected) => {
    if (rejected.length) {
      toast.error(`${rejected[0].file.name}: ${rejected[0].errors[0]?.message}`)
      return
    }
    const file = accepted[0]
    if (!file) return

    // Reset previous state
    setQuestions(null)
    setPreviewText('')
    setShowPreview(false)
    setUploadPct(0)
    setDoc({
      id: null,
      filename: file.name,
      fileSize: file.size,
      status: 'uploading',
      pageCount: null,
      error: null,
    })

    const formData = new FormData()
    formData.append('files', file)

    try {
      const res = await uploadFiles(formData, (pct) => setUploadPct(pct))
      const uploadedDoc = res.documents?.[0]
      if (!uploadedDoc) throw new Error('Upload failed')

      setDoc((prev) => ({
        ...prev,
        id: uploadedDoc.id,
        status: uploadedDoc.status || 'uploaded',
      }))
      toast.success('File uploaded! Extracting text...')
    } catch (err) {
      setDoc((prev) => ({
        ...prev,
        status: 'failed',
        error: err.response?.data?.detail || err.message || 'Upload failed',
      }))
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: 50 * 1024 * 1024,
    multiple: false,
  })

  // Poll document processing status until ready or failed
  useEffect(() => {
    if (!doc?.id || doc.status === 'ready' || doc.status === 'failed' || doc.status === 'uploading') {
      return
    }
    const timer = setInterval(async () => {
      try {
        const s = await fetchUploadStatus(doc.id)
        setDoc((prev) =>
          prev && prev.id === doc.id
            ? { ...prev, status: s.status, pageCount: s.page_count, error: s.error }
            : prev
        )
        if (s.status === 'ready') {
          toast.success('PDF processed and ready!')
        } else if (s.status === 'failed') {
          toast.error(s.error || 'Document processing failed')
        }
      } catch (_) {}
    }, 1500)

    return () => clearInterval(timer)
  }, [doc?.id, doc?.status])

  const handleTogglePreview = async () => {
    if (!showPreview && !previewText && doc?.id) {
      setLoadingPreview(true)
      try {
        const data = await fetchDocumentContent(doc.id)
        const combined = (data.content || [])
          .map((c) => {
            const label = c.page_number ? `[Page ${c.page_number}]\n` : ''
            return `${label}${c.text}`
          })
          .join('\n\n')
        setPreviewText(combined || 'No extracted text available.')
      } catch (_) {
        setPreviewText('Could not load extracted text.')
      } finally {
        setLoadingPreview(false)
      }
    }
    setShowPreview((v) => !v)
  }

  const toggleType = (val) => {
    setSelectedTypes((prev) =>
      prev.includes(val) ? prev.filter((t) => t !== val) : [...prev, val]
    )
  }

  const handleGenerate = async () => {
    if (!doc?.id || doc.status !== 'ready') {
      toast.error('Please upload a PDF and wait until processing is ready.')
      return
    }
    if (selectedTypes.length === 0) {
      toast.error('Please select at least one question type.')
      return
    }

    setGenerating(true)
    setQuestions(null)
    try {
      const data = await generateFromDocument({
        document_id: doc.id,
        num_questions: Math.max(1, Math.min(50, Number(numQuestions) || 10)),
        question_types: selectedTypes,
        difficulty,
        include_answers: true,
        include_explanations: true,
        avoid_duplicates: true,
      })
      setQuestions(data.questions || [])
      toast.success(`Generated ${data.generated_count} questions!`)
    } catch (_) {
      // handled by api interceptor
    } finally {
      setGenerating(false)
    }
  }

  const handleReset = () => {
    setDoc(null)
    setQuestions(null)
    setPreviewText('')
    setShowPreview(false)
    setRevealedAnswers({})
  }

  const handleExportPdf = async (includeAnswers) => {
    if (!doc?.id) return
    try {
      const res = await exportQuestionsPdf({
        document_id: doc.id,
        include_answers: includeAnswers,
        title: doc.filename.replace(/\.[^/.]+$/, ''),
      })
      downloadBlob(res.data, includeAnswers ? 'questions_with_answers.pdf' : 'question_paper.pdf')
      toast.success('PDF downloaded!')
    } catch (_) {}
  }

  const handleExportCsv = async () => {
    if (!doc?.id) return
    try {
      const res = await exportQuestionsCsv({ document_id: doc.id })
      downloadBlob(res.data, 'questions.csv')
      toast.success('CSV downloaded!')
    } catch (_) {}
  }

  const isReady = doc?.status === 'ready'
  const isProcessing = doc && !['ready', 'failed'].includes(doc.status)

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-navy-900/80 backdrop-blur-md border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-electric-500 flex items-center justify-center shadow-lg shadow-purple-500/30">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white leading-tight">SmartQGen</h1>
              <p className="text-xs text-slate-400">AI PDF Question Generator</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-xs text-purple-300 font-medium">
              <Sparkles className="w-3.5 h-3.5" /> Transformer NLP
            </span>
            {doc && (
              <button
                onClick={handleReset}
                className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> New PDF
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main One-Page Flow */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="text-center space-y-2 mb-4">
          <h2 className="text-2xl sm:text-3xl font-bold gradient-text">
            Upload PDF → Choose Options → Generate Questions
          </h2>
          <p className="text-sm text-slate-400">
            Upload your study material and let our Transformer AI generate questions & answers in seconds.
          </p>
        </div>

        {/* STEP 1: UPLOAD PDF */}
        <section className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-base font-semibold text-white">Upload PDF Document</h3>
          </div>

          {!doc ? (
            <div
              {...getRootProps()}
              className={clsx(
                'border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200',
                isDragActive
                  ? 'border-purple-500 bg-purple-500/10 scale-[1.01]'
                  : 'border-white/15 hover:border-purple-500/50 hover:bg-white/[0.03]'
              )}
            >
              <input {...getInputProps()} />
              <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center">
                  <Upload className="w-7 h-7 text-purple-400" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-medium text-slate-200">
                    {isDragActive ? 'Drop your PDF here...' : 'Drag & drop your PDF here, or click to browse'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Supports PDF (including scanned OCR), PPTX, DOCX, TXT, JPG, PNG · Max 50 MB
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
                <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-100 truncate">{doc.filename}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                    <span className="text-slate-400">{(doc.fileSize / 1024).toFixed(1)} KB</span>
                    {doc.pageCount && <span className="text-cyan-400">· {doc.pageCount} pages</span>}
                    <span
                      className={clsx(
                        'font-medium',
                        doc.status === 'ready'
                          ? 'text-emerald-400'
                          : doc.status === 'failed'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      )}
                    >
                      · {STATUS_LABELS[doc.status] || doc.status}
                    </span>
                  </div>
                  {doc.status === 'uploading' && (
                    <div className="progress-bar mt-2">
                      <div className="progress-fill" style={{ width: `${uploadPct}%` }} />
                    </div>
                  )}
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  {isProcessing && <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />}
                  {isReady && <CheckCircle className="w-5 h-5 text-emerald-400" />}
                  {doc.status === 'failed' && <AlertCircle className="w-5 h-5 text-rose-400" />}
                </div>
              </div>

              {doc.error && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">
                  {doc.error}
                </p>
              )}

              {isReady && (
                <div>
                  <button
                    onClick={handleTogglePreview}
                    className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1.5"
                  >
                    {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showPreview ? 'Hide extracted text' : 'Preview extracted text'}
                  </button>
                  {showPreview && (
                    <div className="mt-2 p-3 rounded-xl bg-navy-900 border border-white/10 max-h-48 overflow-y-auto text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {loadingPreview ? 'Loading preview...' : previewText}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* STEP 2: QUESTION TYPE & NUMBER OF QUESTIONS */}
        <section
          className={clsx(
            'glass-card p-6 space-y-5 transition-opacity duration-200',
            !isReady && 'opacity-50 pointer-events-none'
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-base font-semibold text-white">
                Select Question Type & Number of Questions
              </h3>
            </div>
            {!isReady && (
              <span className="text-xs text-slate-500">Upload a PDF first</span>
            )}
          </div>

          {/* Question Types */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-400 block">Question Type(s)</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUESTION_TYPES.map((qt) => {
                const active = selectedTypes.includes(qt.value)
                return (
                  <button
                    key={qt.value}
                    type="button"
                    onClick={() => toggleType(qt.value)}
                    className={clsx(
                      'px-3 py-2.5 rounded-xl text-xs font-medium text-left border transition-all flex items-center gap-2',
                      active
                        ? 'border-purple-500 bg-purple-500/20 text-white'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200'
                    )}
                  >
                    <span
                      className={clsx(
                        'w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                        active ? 'bg-purple-500 border-purple-500' : 'border-slate-500'
                      )}
                    >
                      {active && <CheckCircle className="w-2.5 h-2.5 text-white" />}
                    </span>
                    <span className="truncate">{qt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Number of Questions & Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-400 block">Number of Questions</label>
              <div className="flex flex-wrap gap-2">
                {NUM_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setNumQuestions(n)
                      setCustomNum(false)
                    }}
                    className={clsx(
                      'w-11 h-9 rounded-xl text-xs font-semibold transition-all',
                      numQuestions === n && !customNum
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-500/25'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    )}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCustomNum(true)}
                  className={clsx(
                    'px-3 h-9 rounded-xl text-xs font-semibold transition-all',
                    customNum
                      ? 'bg-purple-600 text-white'
                      : 'bg-white/5 text-slate-400 hover:bg-white/10'
                  )}
                >
                  Custom
                </button>
              </div>
              {customNum && (
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={numQuestions}
                  onChange={(e) => setNumQuestions(e.target.value)}
                  className="input-field w-28 text-sm py-1.5"
                  placeholder="1-50"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-400 block">Difficulty Level</label>
              <div className="flex gap-2">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={clsx(
                      'flex-1 h-9 rounded-xl text-xs font-semibold capitalize transition-all',
                      difficulty === d
                        ? d === 'easy'
                          ? 'bg-emerald-600 text-white'
                          : d === 'hard'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-600 text-white'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={!isReady || generating || selectedTypes.length === 0}
            className="btn-primary w-full py-3.5 text-sm font-semibold flex items-center justify-center gap-2"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating {numQuestions} Questions with Transformer AI...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                Generate {numQuestions} Questions
              </>
            )}
          </button>
        </section>

        {/* STEP 3: GENERATED QUESTIONS */}
        {questions && (
          <section className="glass-card p-6 space-y-5 animate-slide-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <h3 className="text-base font-semibold text-white">
                  Generated Questions ({questions.length})
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleExportPdf(false)}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  onClick={() => handleExportPdf(true)}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> PDF + Answers
                </button>
                <button
                  onClick={handleExportCsv}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
            </div>

            {questions.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">
                No questions could be generated from this content. Try another document.
              </p>
            ) : (
              <div className="space-y-3">
                {questions.map((q, idx) => {
                  const key = q.id || idx
                  const showAns = revealedAnswers[key] ?? true
                  return (
                    <div
                      key={key}
                      className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-300 text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-100 leading-relaxed">
                            {q.question}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            <span className="badge badge-purple">
                              {q.question_type?.replace('_', ' ')}
                            </span>
                            <span
                              className={clsx(
                                'badge',
                                q.difficulty === 'easy'
                                  ? 'badge-green'
                                  : q.difficulty === 'hard'
                                  ? 'badge-red'
                                  : 'badge-yellow'
                              )}
                            >
                              {q.difficulty}
                            </span>
                          </div>

                          {/* MCQ Options */}
                          {q.options?.length > 0 && (
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {q.options.map((opt) => (
                                <div
                                  key={opt.label}
                                  className={clsx(
                                    'flex items-center gap-2 px-3 py-2 rounded-lg text-xs border',
                                    opt.is_correct
                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                      : 'border-white/10 bg-white/[0.02] text-slate-300'
                                  )}
                                >
                                  <span className="font-bold">{opt.label}.</span>
                                  <span>{opt.text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Answer */}
                          {q.answer && (
                            <div className="mt-2">
                              <button
                                onClick={() =>
                                  setRevealedAnswers((r) => ({ ...r, [key]: !showAns }))
                                }
                                className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
                              >
                                {showAns ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                {showAns ? 'Hide answer' : 'Show answer'}
                              </button>
                              {showAns && (
                                <div className="mt-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                                  <p className="text-emerald-300 font-semibold">
                                    Answer: <span className="text-slate-200 font-normal">{q.answer}</span>
                                  </p>
                                  {q.explanation && (
                                    <p className="text-slate-400 italic">{q.explanation}</p>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

function downloadBlob(data, filename) {
  const url = URL.createObjectURL(new Blob([data]))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
