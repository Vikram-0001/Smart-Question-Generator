import { useState } from 'react'
import { Menu, Search, Bell, User, Zap } from 'lucide-react'

export default function Topbar({ onMenuClick }) {
  const [search, setSearch] = useState('')

  return (
    <header className="flex items-center gap-4 px-6 py-3.5 bg-navy-900/60 border-b border-white/8 backdrop-blur-sm shrink-0">
      <button
        onClick={onMenuClick}
        className="p-2 rounded-lg hover:bg-white/8 text-slate-400 hover:text-slate-100 transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Search */}
      <div className="flex-1 max-w-md relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-sm
                     text-slate-200 placeholder:text-slate-500
                     focus:outline-none focus:border-purple-500/50 focus:bg-white/8 transition-all"
          placeholder="Search documents, questions..."
        />
      </div>

      <div className="flex-1" />

      {/* AI Model badge */}
      <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
        <Zap className="w-3.5 h-3.5 text-purple-400" />
        <span className="text-xs text-purple-300 font-medium">T5 Engine</span>
      </div>

      {/* Notifications */}
      <button className="relative p-2 rounded-lg hover:bg-white/8 text-slate-400 hover:text-slate-100 transition-colors">
        <Bell className="w-5 h-5" />
        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-purple-500" />
      </button>

      {/* Profile */}
      <button className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/8 transition-colors">
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center">
          <User className="w-4 h-4 text-white" />
        </div>
        <span className="hidden sm:block text-sm font-medium text-slate-200">User</span>
      </button>
    </header>
  )
}
