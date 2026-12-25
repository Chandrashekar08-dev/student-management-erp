import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, GraduationCap, Lock, ShieldCheck, User, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { extractErrorMessage } from '../api/client'
import { useToast } from '../components/ui/Toast'

const DEMO_ACCOUNTS = [
  { role: 'Admin', username: 'admin', password: 'Admin@123', color: 'border-brand-200 hover:border-brand-500 bg-brand-50/70 dark:bg-brand-950/40 dark:border-brand-800' },
  { role: 'Faculty', username: 'faculty', password: 'Faculty@123', color: 'border-emerald-200 hover:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 dark:border-emerald-800' },
  { role: 'Student', username: 'student', password: 'Student@123', color: 'border-indigo-200 hover:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-800' },
  { role: 'Parent', username: 'parent', password: 'Parent@123', color: 'border-amber-200 hover:border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 dark:border-amber-800' },
]

export default function LoginPage() {
  const { login } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password) {
      setError('Please enter both username and password.')
      return
    }
    setSubmitting(true)
    try {
      const user = await login(username.trim(), password)
      showToast(`Welcome back, ${user.full_name}!`)
      navigate('/')
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid username or password.'))
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = (acc) => {
    setUsername(acc.username)
    setPassword(acc.password)
    setError('')
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-[54%] relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-indigo-700 text-white p-12 flex-col justify-between">
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
            <GraduationCap className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">EduPulse ERP</h1>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-100">
              Integrated Student Management System
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <h2 className="text-4xl font-extrabold leading-tight">
            One unified platform for modern colleges & universities.
          </h2>
          <p className="mt-4 text-base text-brand-100 leading-relaxed">
            Manage admissions, digital QR ID cards, attendance tracking, clash-free automated timetables,
            examinations & GPA analytics, online fee receipts, assignments, library circulation, parent portals,
            and predictive student success analytics — all in one sleek workspace.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4">
            {[
              ['12+', 'Integrated ERP Modules'],
              ['4 Roles', 'Role-Based JWT Access'],
              ['Smart AI', 'Performance Prediction'],
            ].map(([num, label]) => (
              <div key={label} className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-4">
                <p className="text-2xl font-extrabold">{num}</p>
                <p className="text-xs text-brand-100 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-brand-100">
          <ShieldCheck className="h-4 w-4" />
          Protected by JWT authentication & strict role-based permissions
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-10 w-10 rounded-xl bg-brand-600 text-white flex items-center justify-center">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">EduPulse ERP</h1>
              <p className="text-xs text-brand-600 font-semibold">Student Management System</p>
            </div>
          </div>

          <div className="erp-card p-7 sm:p-8">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Sign in to your account</h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Enter your university credentials or pick a demo role below.
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="erp-label">Username</label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. admin"
                    className="erp-input pl-10"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <label className="erp-label">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="erp-input pl-10 pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="erp-btn-primary w-full py-3 mt-2">
                {submitting ? 'Signing in...' : 'Sign In'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            {/* Demo Accounts */}
            <div className="mt-7 pt-6 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Quick Demo Accounts (click to fill)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => fillDemo(acc)}
                    className={`rounded-xl border p-2.5 text-left transition ${acc.color}`}
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{acc.role}</p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {acc.username} / {acc.password}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
