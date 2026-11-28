import { useParams, useLocation, Link } from 'react-router-dom'
import { useQuery } from 'react-query'
import { fetchQuizResult, exportQuizPdf } from '../utils/api'
import { Trophy, CheckCircle, XCircle, Download, ArrowLeft, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export default function QuizResult() {
  const { sessionId } = useParams()
  const location = useLocation()
  const inlineResult = location.state?.result

  const { data: serverResult, isLoading } = useQuery(
    ['quizResult', sessionId],
    () => fetchQuizResult(sessionId),
    { enabled: !inlineResult }
  )

  const result = inlineResult || serverResult

  const handleExport = async () => {
    try {
      const res = await exportQuizPdf(sessionId)
      const url = URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url; a.download = `quiz_result_${sessionId}.pdf`; a.click()
      toast.success('Result exported!')
    } catch {}
  }

  if (isLoading) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-purple-400 animate-spin" /></div>
  if (!result) return <div className="text-center py-16 text-slate-400">Result not found.</div>

  const pct = result.percentage || 0
  const passed = pct >= 60

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
      <Link to="/quiz" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200">
        <ArrowLeft className="w-4 h-4" /> Back to Quizzes
      </Link>

      {/* Score Card */}
      <div className={clsx(
        'glass-card p-8 text-center border',
        passed ? 'border-emerald-500/30' : 'border-rose-500/30'
      )}>
        <div className={clsx(
          'w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center',
          passed ? 'bg-emerald-500/20' : 'bg-rose-500/20'
        )}>
          <Trophy className={`w-10 h-10 ${passed ? 'text-emerald-400' : 'text-rose-400'}`} />
        </div>

        <h1 className="text-4xl font-bold text-white mb-1">{pct.toFixed(1)}%</h1>
        <p className={`text-lg font-semibold mb-1 ${passed ? 'text-emerald-400' : 'text-rose-400'}`}>
          {passed ? '🎉 Passed!' : '📚 Keep Practicing'}
        </p>
        <p className="text-slate-400 text-sm">
          Score: {result.score} / {result.total_marks} · {result.total_questions} questions
        </p>

        <div className="flex justify-center gap-3 mt-6">
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2 text-sm">
            <Download className="w-4 h-4" /> Export PDF
          </button>
          <Link to="/quiz" className="btn-primary flex items-center gap-2 text-sm">
            Try Another Quiz
          </Link>
        </div>
      </div>

      {/* Question-wise results */}
      {inlineResult?.result_questions && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-slate-200">Question Review</h2>
          {inlineResult.result_questions.map((q, i) => (
            <div key={i} className={clsx(
              'glass-card p-4 border',
              q.is_correct ? 'border-emerald-500/20' : 'border-rose-500/20'
            )}>
              <div className="flex items-start gap-3">
                {q.is_correct
                  ? <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  : <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                }
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 font-medium">{q.question}</p>
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-slate-400">
                      Your answer: <span className={q.is_correct ? 'text-emerald-400' : 'text-rose-400'}>{q.user_answer || '(not answered)'}</span>
                    </p>
                    {!q.is_correct && q.correct_answer && (
                      <p className="text-xs text-emerald-400">Correct: {q.correct_answer}</p>
                    )}
                    {q.explanation && <p className="text-xs text-slate-500 italic">{q.explanation}</p>}
                  </div>
                  {/* MCQ options */}
                  {q.options?.length > 0 && (
                    <div className="mt-2 grid grid-cols-2 gap-1">
                      {q.options.map(o => (
                        <span key={o.label} className={clsx(
                          'text-xs px-2 py-1 rounded-lg border',
                          o.is_correct ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-white/5 text-slate-500'
                        )}>
                          {o.label}. {o.text}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
