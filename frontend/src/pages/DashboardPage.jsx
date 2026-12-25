import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity, AlertTriangle, Award, Bell, BookOpen, CalendarCheck2,
  ClipboardList, CreditCard, GraduationCap, School, Users, UserSquare2,
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import StatCard from '../components/ui/StatCard'
import PageHeader from '../components/ui/PageHeader'
import Badge, { statusVariant } from '../components/ui/Badge'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const PIE_COLORS = ['#2563eb', '#f59e0b']

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/dashboard/')
        setData(res.data)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) return <LoadingSpinner label="Loading dashboard metrics..." />
  if (!data) return null

  const cards = data.cards || {}

  // ---------------- ADMIN DASHBOARD ----------------
  if (user?.role === 'admin') {
    return (
      <div>
        <PageHeader
          title="Admin Dashboard"
          subtitle="Institution-wide overview of students, faculty, attendance, finances, and academic performance."
          actions={
            <>
              <button onClick={() => navigate('/analytics')} className="erp-btn-secondary">
                Smart Analytics
              </button>
              <button onClick={() => navigate('/students')} className="erp-btn-primary">
                Manage Students
              </button>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <StatCard title="Total Students" value={cards.total_students ?? 0} subtitle="Active enrollments" icon={Users} color="blue" />
          <StatCard title="Faculty Members" value={cards.total_faculty ?? 0} subtitle={`${cards.total_departments ?? 0} departments`} icon={UserSquare2} color="indigo" />
          <StatCard title="Courses & Programs" value={cards.total_courses ?? 0} subtitle="Running this year" icon={School} color="cyan" />
          <StatCard title="Attendance Rate" value={`${cards.attendance_rate ?? 0}%`} subtitle="Overall campus average" icon={CalendarCheck2} color="green" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
          <StatCard title="Fees Collected" value={`₹${(cards.collected_fee || 0).toLocaleString('en-IN')}`} subtitle="Total received payments" icon={CreditCard} color="green" />
          <StatCard title="Pending Dues" value={`₹${(cards.pending_fee || 0).toLocaleString('en-IN')}`} subtitle="Awaiting settlement" icon={AlertTriangle} color="amber" />
          <StatCard title="Overdue Library Books" value={cards.overdue_books ?? 0} subtitle="Past return due date" icon={BookOpen} color={cards.overdue_books > 0 ? 'red' : 'blue'} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
          {/* Attendance Trend */}
          <div className="erp-card p-5 xl:col-span-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Daily Attendance Trend</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.attendance_trend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="present" name="Present" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="absent" name="Absent" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="leave" name="Leave" stroke="#f59e0b" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Fee Collection Pie */}
          <div className="erp-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Fee Collection Status</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.fee_breakdown || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {(data.fee_breakdown || []).map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
          {/* Department Performance */}
          <div className="erp-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Department Students & Average GPA</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.department_stats || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                  <XAxis dataKey="department" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="students" name="Students" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="avg_gpa" name="Avg GPA" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Grade Distribution */}
          <div className="erp-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Academic Grade Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.grade_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                  <XAxis dataKey="grade" stroke="#94a3b8" />
                  <YAxis allowDecimals={false} stroke="#94a3b8" />
                  <Tooltip />
                  <Bar dataKey="count" name="Students" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Recent Activity & Announcements */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="erp-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-brand-600" /> Recent Activity
              </h3>
            </div>
            <div className="space-y-3">
              {(data.recent_activities || []).map((act) => (
                <div key={act.id} className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{act.action}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{act.description}</p>
                  </div>
                  <Badge variant="blue">{act.module}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="erp-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-brand-600" /> College Announcements
              </h3>
              <button onClick={() => navigate('/notifications')} className="text-xs font-semibold text-brand-600 hover:underline">
                View all
              </button>
            </div>
            <div className="space-y-3">
              {(data.announcements || []).map((n) => (
                <div key={n.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</p>
                    <Badge variant={statusVariant(n.priority)}>{n.priority}</Badge>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---------------- FACULTY DASHBOARD ----------------
  if (user?.role === 'faculty') {
    return (
      <div>
        <PageHeader
          title="Faculty Dashboard"
          subtitle="Your allocated subjects, today's teaching schedule, and pending evaluations."
          actions={
            <>
              <button onClick={() => navigate('/attendance')} className="erp-btn-secondary">Mark Attendance</button>
              <button onClick={() => navigate('/assignments')} className="erp-btn-primary">Create Assignment</button>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <StatCard title="Allocated Subjects" value={cards.allocated_subjects ?? 0} icon={BookOpen} color="blue" />
          <StatCard title="Today's Classes" value={cards.today_classes ?? 0} icon={School} color="indigo" />
          <StatCard title="Active Assignments" value={cards.active_assignments ?? 0} icon={ClipboardList} color="cyan" />
          <StatCard title="Pending Grading" value={cards.pending_grading ?? 0} icon={Award} color="amber" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="erp-card p-5">
            <h3 className="text-base font-bold mb-4">Today's Teaching Schedule</h3>
            {(data.today_schedule || []).length === 0 ? (
              <p className="text-sm text-slate-500">No classes scheduled for today.</p>
            ) : (
              <div className="space-y-3">
                {data.today_schedule.map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between p-3.5 rounded-xl bg-brand-50/60 dark:bg-slate-800">
                    <div>
                      <p className="font-bold text-sm text-slate-900 dark:text-white">{slot.subject_code} — {slot.subject_name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {slot.course_code} • {slot.semester_label} • Sec {slot.section} • Room {slot.room_code}
                      </p>
                    </div>
                    <Badge variant="blue">P{slot.period_number} ({slot.start_time?.slice(0, 5)})</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="erp-card p-5">
            <h3 className="text-base font-bold mb-4">My Subject Allocations</h3>
            <div className="space-y-2.5">
              {(data.allocations || []).map((a) => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="font-semibold text-sm">{a.subject_code} — {a.subject_name}</p>
                    <p className="text-xs text-slate-500">{a.semester_label} • Section {a.section}</p>
                  </div>
                  <Badge variant="green">{a.academic_year}</Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---------------- STUDENT DASHBOARD ----------------
  if (user?.role === 'student') {
    return (
      <div>
        <PageHeader
          title="Student Dashboard"
          subtitle="Track your attendance, GPA, predicted performance, fees, and upcoming assignments."
          actions={<button onClick={() => navigate('/analytics')} className="erp-btn-primary">View Performance Insights</button>}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
          <StatCard title="Attendance" value={`${cards.attendance_pct ?? 0}%`} icon={CalendarCheck2} color={cards.attendance_pct < 75 ? 'red' : 'green'} />
          <StatCard title="Current GPA" value={`${cards.current_gpa ?? 0}`} subtitle="On 10.0 scale" icon={GraduationCap} color="blue" />
          <StatCard title="Predicted GPA" value={`${cards.predicted_gpa ?? 0}`} subtitle="Smart forecast" icon={Award} color="indigo" />
          <StatCard title="Pending Fee" value={`₹${(cards.pending_fee || 0).toLocaleString('en-IN')}`} icon={CreditCard} color={cards.pending_fee > 0 ? 'amber' : 'green'} />
          <StatCard title="Books Issued" value={cards.issued_books ?? 0} icon={BookOpen} color="cyan" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="erp-card p-5">
            <h3 className="text-base font-bold mb-4">Subject-Wise Attendance (%)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.subject_attendance || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                  <XAxis dataKey="subject" stroke="#94a3b8" />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" />
                  <Tooltip />
                  <Bar dataKey="percentage" name="Attendance %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="erp-card p-5">
            <h3 className="text-base font-bold mb-4">Recent Exam Results</h3>
            <div className="space-y-2.5">
              {(data.recent_results || []).map((r) => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div>
                    <p className="font-semibold text-sm">{r.subject_code} — {r.subject_name}</p>
                    <p className="text-xs text-slate-500">{r.exam_title}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-sm">{r.marks_obtained}/{r.max_marks}</span>
                    <Badge variant={statusVariant(r.grade)}>{r.grade}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---------------- PARENT DASHBOARD ----------------
  return (
    <div>
      <PageHeader
        title="Parent Dashboard"
        subtitle="Quick summary of your linked student's attendance, academics, and fee status."
        actions={<button onClick={() => navigate('/parent-portal')} className="erp-btn-primary">Open Full Parent Portal</button>}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {(data.children || []).map((child) => (
          <div key={child.id} className="erp-card p-6">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-extrabold">{child.name}</h3>
                <p className="text-xs text-slate-500">{child.roll_number} • {child.department} • {child.semester}</p>
              </div>
              <Badge variant={child.attendance_pct < 75 ? 'red' : 'green'}>
                {child.attendance_pct}% Attendance
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-3 mt-5">
              <div className="p-3 rounded-xl bg-brand-50 dark:bg-slate-800">
                <p className="text-[11px] text-slate-500 font-semibold">GPA</p>
                <p className="text-xl font-extrabold text-brand-700 dark:text-brand-400">{child.gpa}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <p className="text-[11px] text-slate-500 font-semibold">Attendance</p>
                <p className="text-xl font-extrabold">{child.attendance_pct}%</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-slate-800">
                <p className="text-[11px] text-slate-500 font-semibold">Fee Due</p>
                <p className="text-xl font-extrabold text-amber-700 dark:text-amber-400">₹{child.pending_fee.toLocaleString('en-IN')}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
