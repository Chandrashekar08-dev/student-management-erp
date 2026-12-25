import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Bell, BookOpen, BrainCircuit, CalendarCheck2, ClipboardList, CreditCard,
  FileSpreadsheet, GraduationCap, LayoutDashboard, LogOut, Menu, Moon,
  School, Sun, UserCircle2, Users, UserSquare2, UsersRound, X, ChevronDown,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import api from '../api/client'
import Badge from './ui/Badge'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'faculty', 'student', 'parent'] },
  { to: '/students', label: 'Students', icon: Users, roles: ['admin', 'faculty'] },
  { to: '/faculty', label: 'Faculty', icon: UserSquare2, roles: ['admin', 'faculty'] },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck2, roles: ['admin', 'faculty', 'student', 'parent'] },
  { to: '/academics', label: 'Academics', icon: School, roles: ['admin', 'faculty', 'student'] },
  { to: '/exams', label: 'Exams & Results', icon: FileSpreadsheet, roles: ['admin', 'faculty', 'student', 'parent'] },
  { to: '/fees', label: 'Fee Management', icon: CreditCard, roles: ['admin', 'student', 'parent'] },
  { to: '/assignments', label: 'Assignments', icon: ClipboardList, roles: ['admin', 'faculty', 'student'] },
  { to: '/library', label: 'Library', icon: BookOpen, roles: ['admin', 'faculty', 'student'] },
  { to: '/parent-portal', label: 'Parent Portal', icon: UsersRound, roles: ['parent', 'admin'] },
  { to: '/analytics', label: 'Smart Analytics', icon: BrainCircuit, roles: ['admin', 'faculty', 'student'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['admin', 'faculty', 'student', 'parent'] },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const { dark, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    let active = true
    const fetchUnread = async () => {
      try {
        const { data } = await api.get('/notifications/unread-count/')
        if (active) setUnreadCount(data.unread_count || 0)
      } catch {
        // silent
      }
    }
    fetchUnread()
    const timer = setInterval(fetchUnread, 45000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [user])

  const filteredNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role))

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static lg:inset-auto ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 flex items-center justify-center text-white shadow-md shadow-brand-600/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">EduPulse</span>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
                University ERP
              </span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {filteredNav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {label}
              </span>
              {label === 'Notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 leading-none">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
          >
            <LogOut className="h-[18px] w-[18px]" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-400 dark:text-slate-500">Academic Year 2026-27</p>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Welcome back, {user?.first_name || user?.username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleTheme}
              title="Toggle Dark / Light Mode"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {dark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
            </button>

            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white font-bold text-xs flex items-center justify-center uppercase">
                  {(user?.first_name?.[0] || user?.username?.[0] || 'U')}
                  {user?.last_name?.[0] || ''}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{user?.full_name}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                    {user?.role}
                  </p>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400 hidden md:block" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 z-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-2">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user?.full_name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email || user?.username}</p>
                      <div className="mt-1.5">
                        <Badge variant="blue">{user?.role}</Badge>
                      </div>
                    </div>
                    <button
                      onClick={() => { setProfileOpen(false); navigate('/profile') }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <UserCircle2 className="h-4 w-4" /> My Profile
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
