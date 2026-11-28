import { useQuery } from 'react-query'
import { Link } from 'react-router-dom'
import {
  FileText, HelpCircle, Trophy, TrendingUp,
  Upload, Zap, ArrowRight, Clock, CheckCircle,
  AlertCircle, Loader2
} from 'lucide-react'
import { fetchDashboard } from '../utils/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const STATUS_ICON = {
  ready: <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />,
  failed: <AlertCircle className="w-3.5 h-3.5 text-rose-400" />,
  extracting: <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />,
  analyzing: <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />,
  uploaded: <Clock className="w-3.5 h-3.5 text-slate-400" />,
}

const STATUS_BADGE = {
  ready: 'badge-green',
  failed: 'badge-red',
  extracting: 'badge-yellow',
  analyzing: 'badge-purple',
  uploaded: 'badge',
}

export default function Dashboard() {
  const { data, isLoading, error } = useQuery('dashboard', fetchDashboard, {
    refetchInterval: 10000,
  })

  if (isLoading) return <PageLoader />
  if (error) return <ErrorState />

  const stats = [
    { label: 'Documents', value: data.total_documents, icon: FileText, color: 'from-purple-600 to-purple-400', link: '/documents' },
    { label: 'Questions', value: data.total_questions, icon: HelpCircle, color: 'from-electric-500 to-cyan-400', link: '/questions' },
    { label: 'Quizzes Done', value: data.total_quizzes_attempted, icon: Trophy, color: 'from-amber-500 to-orange-400', link: '/quiz' },
    { label: 'AI Engine', value: 'Active', icon: TrendingUp, color: 'from-emerald-500 to-teal-400', link: '/generate' },
  ]

  const chartData = [
    { name: 'Docs', value: data.total_documents },
    { name: 'Questions', value: data.total_questions },
    { name: 'Quizzes', value: data.total_quizzes_attempted },
  ]
  const CHART_COLORS = ['#9333ea', '#38bdf8', '#f59e0b']

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-slide-up">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold gradient-text mb-1">Dashboard</h1>
        <p className="text-slate-400 text-sm">Welcome back — your AI question generation hub</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, link }) => (
          <Link to={link} key={label} className="glass-card-hover p-5 group">
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 group-hover:translate-x-1 transition-all" />
            </div>
            <p className="text-2xl font-bold text-white mb-0.5">{value}</p>
            <p className="text-xs text-slate-400 font-medium">{label}</p>
          </Link>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="glass-card p-6">
        <h2 className="text-base font-semibold text-slate-200 mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          <Link to="/upload" className="btn-primary flex items-center gap-2 text-sm">
            <Upload className="w-4 h-4" /> Upload Document
          </Link>
          <Link to="/generate" className="btn-secondary flex items-center gap-2 text-sm">
            <Zap className="w-4 h-4" /> Generate Questions
          </Link>
          <Link to="/quiz" className="btn-secondary flex items-center gap-2 text-sm">
            <Trophy className="w-4 h-4" /> Start Quiz
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="glass-card p-6 lg:col-span-1">
          <h2 className="text-base font-semibold text-slate-200 mb-4">Overview</h2>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: '#12122e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#e2e8f0' }}
                cursor={{ fill: 'rgba(255,255,255,0.03)' }}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {chartData.map((_, idx) => <Cell key={idx} fill={CHART_COLORS[idx]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Documents */}
        <div className="glass-card p-6 lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-200">Recent Documents</h2>
            <Link to="/documents" className="text-xs text-purple-400 hover:text-purple-300">View all →</Link>
          </div>
          <div className="space-y-2">
            {data.recent_documents.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-6">No documents yet. Upload one!</p>
            )}
            {data.recent_documents.map(doc => (
              <Link key={doc.id} to={`/documents/${doc.id}`}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors group">
                <div className="w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-500/20 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">{doc.filename}</p>
                  <p className="text-xs text-slate-500 uppercase">{doc.file_type}</p>
                </div>
                <span className={`badge ${STATUS_BADGE[doc.status] || 'badge'} shrink-0`}>
                  {STATUS_ICON[doc.status]}
                  {doc.status}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Questions */}
        <div className="glass-card p-6 lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-200">Recent Questions</h2>
            <Link to="/questions" className="text-xs text-purple-400 hover:text-purple-300">View all →</Link>
          </div>
          <div className="space-y-2">
            {data.recent_questions.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-6">No questions yet. Generate some!</p>
            )}
            {data.recent_questions.map(q => (
              <div key={q.id} className="p-3 rounded-xl bg-white/3 border border-white/5">
                <p className="text-sm text-slate-200 line-clamp-2 mb-1.5">{q.question}</p>
                <div className="flex items-center gap-2">
                  <span className="badge-cyan badge text-xs">{q.type?.replace('_',' ')}</span>
                  <span className={`badge text-xs ${
                    q.difficulty === 'easy' ? 'badge-green' :
                    q.difficulty === 'hard' ? 'badge-red' : 'badge-yellow'
                  }`}>{q.difficulty}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
    </div>
  )
}

function ErrorState() {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-3">
      <AlertCircle className="w-10 h-10 text-rose-400" />
      <p className="text-slate-400">Failed to load dashboard. Is the backend running?</p>
    </div>
  )
}
