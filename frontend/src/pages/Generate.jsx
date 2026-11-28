import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from 'react-query'
import toast from 'react-hot-toast'
import {
  Zap, FileText, Settings2, ChevronDown, Loader2,
  CheckCircle, AlertCircle, BookOpen, List
} from 'lucide-react'
import { fetchDocuments, generateFromDocument, generateFromText } from '../utils/api'
import clsx from 'clsx'

const Q_TYPES = [
  { value: 'mcq', label: 'Multiple Choice (MCQ)' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'long_answer', label: 'Long Answer' },
  { value: 'fill_blank', label: 'Fill in the Blanks' },
  { value: 'true_false', label: 'True / False' },
  { value: 'definition', label: 'Definition Based' },
  { value: 'conceptual', label: 'Conceptual' },
  { value: 'application', label: 'Application Based' },
]

const DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed']
const NUM_OPTIONS = [5, 10, 15, 20, 30]

export default function Generate() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const preselectedDoc = params.get('doc')

  const [mode, setMode] = useState('document')  // 'document' | 'text'
  const [form, setForm] = useState({
    document_id: preselectedDoc || '',
    num_questions: 10,
    question_types: ['short_answer'],
    difficulty: 'medium',
    include_answers: true,
    include_explanations: true,
    avoid_duplicates: true,
    custom_num: false,
    custom_num_val: 10,
    pasted_text: '',
  })
  const [results, setResults] = useState(null)

  const { data: docsData } = useQuery('documents', () =>
    fetchDocuments().then(r => r), { staleTime: 30000 }
  )

  const readyDocs = docsData?.documents?.filter(d => d.status === 'ready') || []

  const genMut = useMutation(
    () => {
      if (mode === 'text') {
        return generateFromText({
          text: form.pasted_text,
          num_questions: form.num_questions,
          question_types: form.question_types,
          difficulty: form.difficulty === 'mixed' ? 'medium' : form.difficulty,
          include_answers: form.include_answers,
        })
      }
      return generateFromDocument({
        document_id: form.document_id,
        num_questions: form.num_questions,
        question_types: form.question_types,
        difficulty: form.difficulty === 'mixed' ? 'medium' : form.difficulty,
        include_answers: form.include_answers,
        include_explanations: form.include_explanations,
        avoid_duplicates: form.avoid_duplicates,
      })
    },
    {
      onSuccess: (data) => {
        setResults(data)
        toast.success(`Generated ${data.generated_count} questions!`)
      },
    }
  )

  const toggleType = (type) => {
    setForm(f => ({
      ...f,
      question_types: f.question_types.includes(type)
        ? f.question_types.filter(t => t !== type)
        : [...f.question_types, type],
    }))
  }

  const canGenerate = mode === 'text'
    ? form.pasted_text.trim().length >= 50
    : !!form.document_id && form.question_types.length > 0

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="section-title">Generate Questions</h1>
        <p className="section-subtitle">Configure the AI engine to produce questions from your content.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Config Panel */}
        <div className="xl:col-span-2 space-y-4">
          {/* Mode toggle */}
          <div className="glass-card p-1 flex gap-1">
            {['document', 'text'].map(m => (
              <button key={m} onClick={() => setMode(m)}
                className={clsx(
                  'flex-1 py-2 rounded-xl text-sm font-medium transition-all',
                  mode === m ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/25' : 'text-slate-400 hover:text-slate-200'
                )}>
                {m === 'document' ? '📄 From Document' : '✏️ Paste Text'}
              </button>
            ))}
          </div>

          {/* Source */}
          <div className="glass-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-400" /> Source Material
            </h2>

            {mode === 'document' ? (
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Select Document</label>
                <select
                  value={form.document_id}
                  onChange={e => setForm(f => ({ ...f, document_id: e.target.value }))}
                  className="select-field"
                >
                  <option value="">— Choose a document —</option>
                  {readyDocs.map(d => (
                    <option key={d.id} value={d.id}>{d.filename} ({d.file_type?.toUpperCase()})</option>
                  ))}
                </select>
                {readyDocs.length === 0 && (
                  <p className="text-xs text-amber-400 mt-1.5">No ready documents. <a href="/upload" className="underline">Upload one first.</a></p>
                )}
              </div>
            ) : (
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Paste Educational Text (min. 50 chars)</label>
                <textarea
                  value={form.pasted_text}
                  onChange={e => setForm(f => ({ ...f, pasted_text: e.target.value }))}
                  className="input-field min-h-[160px] resize-y text-sm"
                  placeholder="Paste your educational content here..."
                />
                <p className="text-xs text-slate-600 mt-1">{form.pasted_text.length} characters</p>
              </div>
            )}
          </div>

          {/* Number of Questions */}
          <div className="glass-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <List className="w-4 h-4 text-cyan-400" /> Number of Questions
            </h2>
            <div className="flex flex-wrap gap-2">
              {NUM_OPTIONS.map(n => (
                <button key={n} onClick={() => setForm(f => ({ ...f, num_questions: n, custom_num: false }))}
                  className={clsx(
                    'w-12 h-10 rounded-xl text-sm font-medium transition-all',
                    form.num_questions === n && !form.custom_num
                      ? 'bg-purple-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'
                  )}>
                  {n}
                </button>
              ))}
              <button onClick={() => setForm(f => ({ ...f, custom_num: true }))}
                className={clsx(
                  'px-3 h-10 rounded-xl text-sm font-medium transition-all',
                  form.custom_num ? 'bg-purple-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'
                )}>
                Custom
              </button>
            </div>
            {form.custom_num && (
              <input type="number" min={1} max={50}
                value={form.num_questions}
                onChange={e => setForm(f => ({ ...f, num_questions: parseInt(e.target.value) || 10 }))}
                className="input-field w-32"
                placeholder="1-50"
              />
            )}
          </div>
        </div>

        {/* Right config */}
        <div className="xl:col-span-3 space-y-4">
          {/* Question Types */}
          <div className="glass-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-cyan-400" /> Question Types
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {Q_TYPES.map(qt => (
                <button key={qt.value} onClick={() => toggleType(qt.value)}
                  className={clsx(
                    'flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-left transition-all border',
                    form.question_types.includes(qt.value)
                      ? 'border-purple-500/60 bg-purple-500/15 text-purple-200'
                      : 'border-white/8 bg-white/3 text-slate-400 hover:border-white/15 hover:text-slate-200'
                  )}>
                  <div className={clsx(
                    'w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border',
                    form.question_types.includes(qt.value)
                      ? 'bg-purple-500 border-purple-500' : 'border-slate-500'
                  )}>
                    {form.question_types.includes(qt.value) && <CheckCircle className="w-3 h-3 text-white" />}
                  </div>
                  {qt.label}
                </button>
              ))}
            </div>
            {form.question_types.length === 0 && (
              <p className="text-xs text-rose-400">Select at least one question type.</p>
            )}
          </div>

          {/* Difficulty */}
          <div className="glass-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200">Difficulty Level</h2>
            <div className="flex flex-wrap gap-2">
              {DIFFICULTIES.map(d => (
                <button key={d} onClick={() => setForm(f => ({ ...f, difficulty: d }))}
                  className={clsx(
                    'px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all',
                    form.difficulty === d
                      ? d === 'easy' ? 'bg-emerald-600 text-white'
                        : d === 'hard' ? 'bg-rose-600 text-white'
                        : d === 'mixed' ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white'
                        : 'bg-amber-600 text-white'
                      : 'bg-white/5 text-slate-400 hover:bg-white/10'
                  )}>
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Options */}
          <div className="glass-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200">Additional Options</h2>
            {[
              { key: 'include_answers', label: 'Include answers' },
              { key: 'include_explanations', label: 'Include explanations' },
              { key: 'avoid_duplicates', label: 'Avoid duplicate questions' },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 cursor-pointer group">
                <div
                  onClick={() => setForm(f => ({ ...f, [key]: !f[key] }))}
                  className={clsx(
                    'w-9 h-5 rounded-full transition-all relative cursor-pointer',
                    form[key] ? 'bg-purple-500' : 'bg-white/15'
                  )}>
                  <div className={clsx(
                    'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                    form[key] ? 'translate-x-4' : 'translate-x-0.5'
                  )} />
                </div>
                <span className="text-sm text-slate-300">{label}</span>
              </label>
            ))}
          </div>

          {/* Generate Button */}
          <button
            onClick={() => genMut.mutate()}
            disabled={!canGenerate || genMut.isLoading}
            className="btn-primary w-full flex items-center justify-center gap-2 py-3.5 text-base"
          >
            {genMut.isLoading
              ? <><Loader2 className="w-5 h-5 animate-spin" /> Generating with AI...</>
              : <><Zap className="w-5 h-5" /> Generate {form.num_questions} Questions</>
            }
          </button>

          {genMut.isLoading && (
            <div className="glass-card p-4 flex items-center gap-3 border-purple-500/30">
              <Loader2 className="w-5 h-5 text-purple-400 animate-spin shrink-0" />
              <div>
                <p className="text-sm text-slate-200 font-medium">AI is generating questions...</p>
                <p className="text-xs text-slate-500">Running Transformer inference on your content. This may take 30–60 seconds.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {results && <GenerationResults results={results} />}
    </div>
  )
}

function GenerationResults({ results }) {
  const navigate = useNavigate()
  const docId = results.document_id

  return (
    <div className="glass-card p-6 space-y-4 border-green-500/20 animate-slide-up">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CheckCircle className="w-6 h-6 text-emerald-400" />
          <h2 className="text-lg font-semibold text-slate-100">Generated {results.generated_count} Questions</h2>
        </div>
        <div className="flex gap-2">
          {docId && (
            <button onClick={() => navigate(`/questions?doc=${docId}`)} className="btn-secondary text-sm">
              View All →
            </button>
          )}
          {docId && (
            <button onClick={() => navigate(`/quiz?doc=${docId}`)} className="btn-primary text-sm">
              Start Quiz
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
        {results.questions.map((q, i) => (
          <QuestionCard key={q.id || i} q={q} index={i + 1} />
        ))}
      </div>
    </div>
  )
}

function QuestionCard({ q, index }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="p-4 rounded-xl bg-white/3 border border-white/8 hover:border-white/15 transition-all">
      <div className="flex items-start gap-3">
        <span className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
          {index}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-slate-100 font-medium">{q.question}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className="badge badge-purple text-xs">{q.question_type?.replace('_',' ')}</span>
            <span className={`badge text-xs ${q.difficulty === 'easy' ? 'badge-green' : q.difficulty === 'hard' ? 'badge-red' : 'badge-yellow'}`}>
              {q.difficulty}
            </span>
            {q.needs_review && <span className="badge badge-red text-xs">Review</span>}
            {q.source_page && <span className="badge badge-blue text-xs">p.{q.source_page}</span>}
            {q.source_slide && <span className="badge badge-blue text-xs">slide {q.source_slide}</span>}
          </div>

          {/* MCQ Options */}
          {q.options?.length > 0 && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {q.options.map(opt => (
                <div key={opt.label} className={clsx(
                  'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs border',
                  opt.is_correct
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-white/8 bg-white/3 text-slate-400'
                )}>
                  <span className="font-bold w-4 shrink-0">{opt.label}.</span>
                  <span>{opt.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Answer */}
          {q.answer && (
            <button onClick={() => setExpanded(e => !e)}
              className="mt-2 text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1">
              {expanded ? '▲ Hide answer' : '▼ Show answer'}
            </button>
          )}
          {expanded && q.answer && (
            <div className="mt-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <p className="text-xs text-emerald-300 font-medium mb-1">Answer:</p>
              <p className="text-xs text-slate-300">{q.answer}</p>
              {q.explanation && <p className="text-xs text-slate-400 mt-1 italic">{q.explanation}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
