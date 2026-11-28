import { useState, useEffect, useRef } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from 'react-query'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight, Clock, Send, AlertCircle } from 'lucide-react'
import { submitQuiz } from '../utils/api'
import clsx from 'clsx'

export default function QuizPlay() {
  const { sessionId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const quizData = location.state?.quizData

  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState({})  // { questionId: { answer, timeTaken } }
  const [timeLeft, setTimeLeft] = useState(quizData?.time_limit_seconds || null)
  const startTimes = useRef({})

  const submitMut = useMutation(
    () => submitQuiz(sessionId, {
      answers: Object.entries(answers).map(([qId, { answer, timeTaken }]) => ({
        question_id: qId,
        user_answer: answer,
        time_taken_seconds: timeTaken,
      }))
    }),
    {
      onSuccess: (data) => {
        toast.success(`Quiz submitted! Score: ${data.score}/${data.total_marks}`)
        navigate(`/quiz/result/${sessionId}`, { state: { result: data } })
      },
    }
  )

  // Timer
  useEffect(() => {
    if (!timeLeft) return
    if (timeLeft <= 0) { submitMut.mutate(); return }
    const t = setTimeout(() => setTimeLeft(tl => tl - 1), 1000)
    return () => clearTimeout(t)
  }, [timeLeft])

  if (!quizData) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <AlertCircle className="w-10 h-10 text-rose-400" />
        <p className="text-slate-400">Quiz data not found. <a href="/quiz" className="text-purple-400">Go back.</a></p>
      </div>
    )
  }

  const questions = quizData.questions
  const current = questions[currentIdx]
  const totalQ = questions.length

  const handleSelect = (answer) => {
    const now = Date.now()
    const startTime = startTimes.current[current.id] || now
    const timeTaken = Math.round((now - startTime) / 1000)
    setAnswers(a => ({ ...a, [current.id]: { answer, timeTaken } }))
  }

  const goNext = () => {
    if (currentIdx < totalQ - 1) {
      startTimes.current[questions[currentIdx + 1].id] = Date.now()
      setCurrentIdx(i => i + 1)
    }
  }
  const goPrev = () => currentIdx > 0 && setCurrentIdx(i => i - 1)

  const answered = Object.keys(answers).length
  const progress = (answered / totalQ) * 100

  const formatTime = (s) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-slide-up">
      {/* Header */}
      <div className="glass-card p-4 flex items-center gap-4">
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-200">{quizData.title}</p>
          <div className="progress-bar mt-2">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-slate-500 mt-1">{answered}/{totalQ} answered</p>
        </div>
        {timeLeft !== null && (
          <div className={clsx(
            'flex items-center gap-2 px-3 py-2 rounded-xl font-mono text-sm font-bold',
            timeLeft <= 60 ? 'bg-rose-500/20 text-rose-300' : 'bg-white/5 text-slate-200'
          )}>
            <Clock className="w-4 h-4" /> {formatTime(timeLeft)}
          </div>
        )}
      </div>

      {/* Question */}
      <div className="glass-card p-7 space-y-6">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-300 font-bold text-sm flex items-center justify-center shrink-0">
            {currentIdx + 1}
          </span>
          <div>
            <p className="text-xs text-slate-500 mb-1">{current.question_type?.replace('_',' ')} · {current.difficulty}</p>
            <p className="text-base text-slate-100 font-medium leading-relaxed">{current.question}</p>
          </div>
        </div>

        {/* MCQ Options */}
        {current.options?.length > 0 && (
          <div className="space-y-2">
            {current.options.map(opt => (
              <button key={opt.label} onClick={() => handleSelect(opt.label)}
                className={clsx(
                  'w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-all text-sm',
                  answers[current.id]?.answer === opt.label
                    ? 'border-purple-500 bg-purple-500/20 text-white'
                    : 'border-white/10 bg-white/3 text-slate-300 hover:border-white/25 hover:bg-white/8'
                )}>
                <span className={clsx(
                  'w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0',
                  answers[current.id]?.answer === opt.label
                    ? 'bg-purple-500 text-white' : 'bg-white/10 text-slate-400'
                )}>{opt.label}</span>
                {opt.text}
              </button>
            ))}
          </div>
        )}

        {/* Text answer for non-MCQ */}
        {(!current.options || current.options.length === 0) && (
          <textarea
            value={answers[current.id]?.answer || ''}
            onChange={e => handleSelect(e.target.value)}
            className="input-field min-h-[100px] text-sm"
            placeholder="Type your answer here..."
          />
        )}
      </div>

      {/* Nav */}
      <div className="flex items-center gap-3">
        <button onClick={goPrev} disabled={currentIdx === 0} className="btn-secondary flex items-center gap-2">
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        {/* Question dots */}
        <div className="flex-1 flex justify-center gap-1.5 flex-wrap">
          {questions.map((q, i) => (
            <button key={q.id} onClick={() => setCurrentIdx(i)}
              className={clsx(
                'w-7 h-7 rounded-lg text-xs font-medium transition-all',
                i === currentIdx ? 'bg-purple-600 text-white' :
                answers[q.id] ? 'bg-emerald-600/40 text-emerald-300' :
                'bg-white/5 text-slate-500 hover:bg-white/10'
              )}>{i + 1}</button>
          ))}
        </div>

        {currentIdx < totalQ - 1 ? (
          <button onClick={goNext} className="btn-secondary flex items-center gap-2">
            Next <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={() => { if (confirm(`Submit quiz? You've answered ${answered}/${totalQ} questions.`)) submitMut.mutate() }}
            disabled={submitMut.isLoading}
            className="btn-primary flex items-center gap-2">
            <Send className="w-4 h-4" /> Submit Quiz
          </button>
        )}
      </div>
    </div>
  )
}
