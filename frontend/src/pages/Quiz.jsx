import { useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation } from 'react-query'
import toast from 'react-hot-toast'
import { GraduationCap, Play, Trophy, Clock, Loader2, AlertCircle } from 'lucide-react'
import { fetchDocuments, fetchQuizSessions, createQuiz } from '../utils/api'

export default function Quiz() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const preDoc = params.get('doc')
  const [form, setForm] = useState({
    document_id: preDoc || '',
    title: 'Practice Quiz',
    num_questions: 10,
    difficulty: '',
    time_limit_seconds: null,
  })

  const { data: docsData } = useQuery('documents', fetchDocuments)
  const { data: sessionsData } = useQuery('quizSessions', fetchQuizSessions, { refetchInterval: 10000 })
  const readyDocs = docsData?.documents?.filter(d => d.status === 'ready') || []

  const createMut = useMutation(createQuiz, {
    onSuccess: (data) => {
      toast.success('Quiz created! Starting...')
      navigate(`/quiz/play/${data.session_id}`, { state: { quizData: data } })
    },
  })

  const handleStart = () => {
    if (!form.document_id) { toast.error('Select a document'); return }
    createMut.mutate(form)
  }

  const sessions = sessionsData?.sessions || []

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="section-title">Quiz & Practice</h1>
        <p className="section-subtitle">Test your knowledge with AI-generated interactive quizzes</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Create Quiz */}
        <div className="glass-card p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-purple-400" /> Create New Quiz
          </h2>

          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Quiz Title</label>
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                className="input-field" placeholder="e.g. Chapter 1 Review" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Source Document</label>
              <select value={form.document_id} onChange={e => setForm(f => ({ ...f, document_id: e.target.value }))}
                className="select-field">
                <option value="">— Select document —</option>
                {readyDocs.map(d => <option key={d.id} value={d.id}>{d.filename}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Number of Questions</label>
              <div className="flex gap-2 flex-wrap">
                {[5, 10, 15, 20].map(n => (
                  <button key={n} onClick={() => setForm(f => ({ ...f, num_questions: n }))}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      form.num_questions === n ? 'bg-purple-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}>{n}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Difficulty Filter (optional)</label>
              <select value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}
                className="select-field">
                <option value="">Mixed (all)</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Time Limit (optional)</label>
              <div className="flex gap-2 flex-wrap">
                {[null, 300, 600, 900, 1800].map(t => (
                  <button key={t} onClick={() => setForm(f => ({ ...f, time_limit_seconds: t }))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                      form.time_limit_seconds === t ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}>
                    {t === null ? 'No limit' : `${t/60} min`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button onClick={handleStart} disabled={createMut.isLoading || !form.document_id}
            className="btn-primary w-full flex items-center justify-center gap-2">
            {createMut.isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {createMut.isLoading ? 'Creating...' : 'Start Quiz'}
          </button>
        </div>

        {/* Past Sessions */}
        <div className="glass-card p-6">
          <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2 mb-4">
            <Trophy className="w-5 h-5 text-amber-400" /> Past Sessions
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {sessions.length === 0 && <p className="text-sm text-slate-500 text-center py-8">No quizzes attempted yet.</p>}
            {sessions.map(s => (
              <Link key={s.id} to={`/quiz/result/${s.id}`}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/3 border border-white/5 hover:border-white/15 transition-all group">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 font-medium truncate">{s.title}</p>
                  <p className="text-xs text-slate-500">{new Date(s.created_at).toLocaleDateString()}</p>
                </div>
                {s.is_completed ? (
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-white">{s.score}/{s.total_marks}</p>
                    <p className={`text-xs font-medium ${s.percentage >= 60 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {s.percentage?.toFixed(1)}%
                    </p>
                  </div>
                ) : (
                  <span className="badge badge-yellow text-xs">In Progress</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
