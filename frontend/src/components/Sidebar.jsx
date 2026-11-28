import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Upload, FileText, Zap,
  ClipboardList, GraduationCap, Settings,
  ChevronLeft, ChevronRight, Brain
} from 'lucide-react'
import clsx from 'clsx'

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/upload', icon: Upload, label: 'Upload Materials' },
  { to: '/documents', icon: FileText, label: 'My Documents' },
  { to: '/generate', icon: Zap, label: 'Generate Questions' },
  { to: '/questions', icon: ClipboardList, label: 'Question Bank' },
  { to: '/quiz', icon: GraduationCap, label: 'Quiz & Practice' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar({ open, onToggle }) {
  return (
    <aside
      className={clsx(
        'relative flex flex-col bg-navy-900 border-r border-white/8 transition-all duration-300 ease-in-out shrink-0',
        open ? 'w-60' : 'w-16'
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/8 min-h-[65px]">
        <div className="shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-electric-500 flex items-center justify-center shadow-lg shadow-purple-500/30">
          <Brain className="w-5 h-5 text-white" />
        </div>
        {open && (
          <div className="animate-fade-in overflow-hidden">
            <p className="text-sm font-bold text-white leading-tight">SmartQGen</p>
            <p className="text-xs text-slate-500 leading-tight">AI Question Generator</p>
          </div>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              clsx('sidebar-link', isActive && 'active', !open && 'justify-center px-2')
            }
            title={!open ? label : undefined}
          >
            <Icon className="w-4.5 h-4.5 shrink-0" />
            {open && <span className="truncate animate-fade-in">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3.5 top-16 w-7 h-7 rounded-full bg-navy-800 border border-white/15
                   flex items-center justify-center hover:bg-purple-600/30 hover:border-purple-500/50
                   transition-all duration-200 shadow-md z-10"
        aria-label="Toggle sidebar"
      >
        {open
          ? <ChevronLeft className="w-3.5 h-3.5 text-slate-400" />
          : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        }
      </button>

      {/* Footer */}
      {open && (
        <div className="p-4 border-t border-white/8 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-xs font-bold text-white">
              AI
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-medium text-slate-200 truncate">AI Engine</p>
              <p className="text-xs text-emerald-400">● Online</p>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}
