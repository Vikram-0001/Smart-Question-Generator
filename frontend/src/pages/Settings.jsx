import { Brain, Database, Zap, Shield, Info } from 'lucide-react'

export default function Settings() {
  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="section-title">Settings</h1>
        <p className="section-subtitle">Configure SmartQGen AI engine and application preferences</p>
      </div>

      {/* AI Model Info */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2">
          <Brain className="w-5 h-5 text-purple-400" /> AI Engine Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          {[
            { label: 'Question Generation Model', value: 'T5 (valhalla/t5-base-qg-hl)' },
            { label: 'Question Answering Model', value: 'RoBERTa (deepset/roberta-base-squad2)' },
            { label: 'Sentence Embeddings', value: 'all-MiniLM-L6-v2' },
            { label: 'Keyword Extraction', value: 'KeyBERT' },
            { label: 'Device', value: 'Auto (CPU/CUDA)' },
            { label: 'Max Input Tokens', value: '512' },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 rounded-xl bg-white/3 border border-white/8">
              <p className="text-xs text-slate-500 mb-0.5">{label}</p>
              <p className="text-slate-200 font-medium text-xs">{value}</p>
            </div>
          ))}
        </div>
        <div className="p-3 rounded-xl bg-blue-500/8 border border-blue-500/20 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
          <p className="text-xs text-blue-300">
            Model settings are configured via environment variables in <code className="bg-white/10 px-1 rounded">.env</code>.
            See the README for model setup instructions. Models are downloaded automatically from Hugging Face on first run.
          </p>
        </div>
      </div>

      {/* File Settings */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2">
          <Database className="w-5 h-5 text-cyan-400" /> Storage & Upload
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          {[
            { label: 'Max File Size', value: '50 MB' },
            { label: 'Supported Formats', value: 'PDF, PPT, PPTX, DOCX, TXT, JPG, PNG' },
            { label: 'Database', value: 'SQLite (dev) / PostgreSQL (prod)' },
            { label: 'ORM', value: 'SQLAlchemy' },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 rounded-xl bg-white/3 border border-white/8">
              <p className="text-xs text-slate-500 mb-0.5">{label}</p>
              <p className="text-slate-200 font-medium text-xs">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Security */}
      <div className="glass-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2">
          <Shield className="w-5 h-5 text-emerald-400" /> Security
        </h2>
        <div className="space-y-2 text-xs text-slate-400">
          {[
            '✓ File type validation on upload',
            '✓ File size limits enforced',
            '✓ Filename sanitization',
            '✓ CORS configured for frontend origin',
            '✓ API keys stored in environment variables',
            '✓ No secrets exposed in frontend',
          ].map(item => <p key={item}>{item}</p>)}
        </div>
      </div>

      {/* API Info */}
      <div className="glass-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-400" /> API & Documentation
        </h2>
        <div className="flex flex-wrap gap-2">
          <a href="/api/docs" target="_blank"
            className="btn-secondary text-sm flex items-center gap-2">
            📄 Swagger UI
          </a>
          <a href="/api/redoc" target="_blank"
            className="btn-secondary text-sm flex items-center gap-2">
            📋 ReDoc
          </a>
          <a href="/api/health" target="_blank"
            className="btn-secondary text-sm flex items-center gap-2">
            💚 Health Check
          </a>
        </div>
      </div>
    </div>
  )
}
