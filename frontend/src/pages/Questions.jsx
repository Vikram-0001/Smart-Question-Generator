import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import toast from 'react-hot-toast'
import {
  HelpCircle, Trash2, Filter, Download, Edit3,
  CheckCircle, AlertTriangle, ChevronDown, Loader2, Eye, EyeOff
} from 'lucide-react'
import { fetchDocuments, fetchQuestions, deleteQuestion, exportQuestionsPdf, exportQuestionsCsv } from '../utils/api'
import clsx from 'clsx'

export default function Questions() {
  const [params] = useSearchParams()
  const qc = useQueryClient()
  const [selectedDoc, setSelectedDoc] = useState(params.get('doc') || '')
  const [filterType, setFilterType] = useState('')
  const [filterDiff, setFilterDiff] = useState('')
  const [showAnswers, setShowAnswers] = useState({})

  const { data: docsData } = useQuery('documents', fetchDocuments)
  const { data: questionsData, isLoading } = useQuery(
    ['questions', selectedDoc, filterType, filterDiff],
    () => selectedDoc ? fetchQuestions({ document_id: selectedDoc, question_type: filterType || undefined, difficulty: filterDiff || undefined }) : Promise.resolve({ questions: [], total: 0 }),
    { enabled: true }
  )

  const deleteMut = useMutation(deleteQuestion, {
    onSuccess: () => { toast.success('Question deleted'); qc.invalidateQueries('questions') },
  })

  const readyDocs = docsData?.documents?.filter(d => d.status === 'ready') || []
  const questions = questionsData?.questions || []

  const handleExportPdf = async (withAnswers) => {
    if (!selectedDoc) { toast.error('Select a document first'); return }
    try {
      const res = await exportQuestionsPdf({ document_id: selectedDoc, include_answers: withAnswers, title: 'Question Paper' })
      downloadBlob(res.data, `question_paper.pdf`)
      toast.success('PDF exported!')
    } catch {}
  }

  const handleExportCsv = async () => {
    if (!selectedDoc) { toast.error('Select a document first'); return }
    try {
      const res = await exportQuestionsCsv({ document_id: selectedDoc })
      downloadBlob(res.data, 'questions.csv')
      toast.success('CSV exported!')
    } catch {}
  }

  const toggleAnswer = (id) => setShowAnswers(s => ({ ...s, [id]: !s[id] }))

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="section-title">Question Bank</h1>
          <p className="section-subtitle">View, manage, and export all generated questions</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleExportPdf(false)} className="btn-secondary flex items-center gap-1.5 text-sm">
            <Download className="w-4 h-4" /> PDF
          </button>
          <button onClick={() => handleExportPdf(true)} className="btn-secondary flex items-center gap-1.5 text-sm">
            <Download className="w-4 h-4" /> PDF + Answers
          </button>
          <button onClick={handleExportCsv} className="btn-secondary flex items-center gap-1.5 text-sm">
            <Download className="w-4 h-4" /> CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-wrap gap-3">
        <select value={selectedDoc} onChange={e => setSelectedDoc(e.target.value)} className="select-field max-w-xs">
          <option value="">All documents</option>
          {readyDocs.map(d => <option key={d.id} value={d.id}>{d.filename}</option>)}
        </select>
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="select-field max-w-xs">
          <option value="">All types</option>
          <option value="mcq">MCQ</option>
          <option value="short_answer">Short Answer</option>
          <option value="long_answer">Long Answer</option>
          <option value="fill_blank">Fill Blank</option>
          <option value="true_false">True/False</option>
          <option value="definition">Definition</option>
          <option value="conceptual">Conceptual</option>
          <option value="application">Application</option>
        </select>
        <select value={filterDiff} onChange={e => setFilterDiff(e.target.value)} className="select-field max-w-[140px]">
          <option value="">All levels</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <span className="ml-auto text-sm text-slate-400 flex items-center">{questionsData?.total || 0} questions</span>
      </div>

      {!selectedDoc && (
        <div className="glass-card p-10 text-center">
          <HelpCircle className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">Select a document above to view its questions.</p>
        </div>
      )}

      {selectedDoc && isLoading && (
        <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-purple-400 animate-spin" /></div>
      )}

      {selectedDoc && !isLoading && questions.length === 0 && (
        <div className="glass-card p-10 text-center">
          <HelpCircle className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No questions found. <a href="/generate" className="text-purple-400 hover:underline">Generate some →</a></p>
        </div>
      )}

      <div className="space-y-3">
        {questions.map((q, i) => (
          <div key={q.id} className="glass-card p-5 hover:border-white/15 transition-all">
            <div className="flex items-start gap-4">
              <span className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-100 font-medium leading-relaxed">{q.question}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="badge badge-purple text-xs">{q.question_type?.replace('_',' ')}</span>
                  <span className={`badge text-xs ${q.difficulty === 'easy' ? 'badge-green' : q.difficulty === 'hard' ? 'badge-red' : 'badge-yellow'}`}>
                    {q.difficulty}
                  </span>
                  {q.needs_review && <span className="badge badge-red text-xs flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Review</span>}
                  {q.source_page && <span className="badge badge-blue text-xs">p.{q.source_page}</span>}
                </div>

                {/* MCQ Options */}
                {q.options?.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {q.options.map(opt => (
                      <div key={opt.label} className={clsx(
                        'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs border',
                        opt.is_correct ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-white/8 text-slate-400'
                      )}>
                        <span className="font-bold">{opt.label}.</span> {opt.text}
                      </div>
                    ))}
                  </div>
                )}

                {/* Answer toggle */}
                {q.answer && (
                  <>
                    <button onClick={() => toggleAnswer(q.id)} className="mt-2 text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
                      {showAnswers[q.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {showAnswers[q.id] ? 'Hide answer' : 'Show answer'}
                    </button>
                    {showAnswers[q.id] && (
                      <div className="mt-2 p-3 rounded-lg bg-emerald-500/8 border border-emerald-500/20 animate-fade-in">
                        <p className="text-xs text-emerald-300 font-medium mb-1">Answer:</p>
                        <p className="text-xs text-slate-300">{q.answer.text}</p>
                        {q.answer.explanation && <p className="text-xs text-slate-500 mt-1 italic">{q.answer.explanation}</p>}
                        {q.answer.key_points?.length > 0 && (
                          <ul className="mt-2 space-y-0.5">
                            {q.answer.key_points.map((kp, ki) => (
                              <li key={ki} className="text-xs text-slate-400">• {kp}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(q.id) }}
                className="p-2 rounded-lg hover:bg-rose-500/10 text-slate-600 hover:text-rose-400 transition-colors shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function downloadBlob(data, filename) {
  const url = URL.createObjectURL(new Blob([data]))
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}
