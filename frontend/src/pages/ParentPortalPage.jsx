import { useEffect, useState } from 'react'
import { Award, Bell, CalendarCheck2, CreditCard, GraduationCap } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import Badge, { statusVariant } from '../components/ui/Badge'
import LoadingSpinner from '../components/ui/LoadingSpinner'

export default function ParentPortalPage() {
  const { showToast } = useToast()
  const [data, setData] = useState(null)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/parent-portal/')
      .then((res) => setData(res.data))
      .catch((err) => showToast(extractErrorMessage(err), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  if (loading) return <LoadingSpinner label="Loading linked student records..." />
  if (!data) return null

  const children = data.children || []
  const current = children[selectedIdx]

  return (
    <div>
      <PageHeader
        title="Parent Portal"
        subtitle="Monitor your child's attendance, exam results, fee status, predicted performance, and announcements."
        actions={children.length > 1 && (
          <select value={selectedIdx} onChange={(e) => setSelectedIdx(Number(e.target.value))} className="erp-input w-auto">
            {children.map((c, idx) => <option key={c.student.id} value={idx}>{c.student.full_name} ({c.student.roll_number})</option>)}
          </select>
        )}
      />

      {!current ? (
        <div className="erp-card p-10 text-center text-slate-500">No students are currently linked to this parent account.</div>
      ) : (
        <div className="space-y-6">
          {/* Student Header */}
          <div className="erp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-brand-50 to-white dark:from-slate-900 dark:to-slate-900">
            <div>
              <h2 className="text-xl font-extrabold">{current.student.full_name}</h2>
              <p className="text-sm text-slate-500">{current.student.roll_number} • {current.student.department_name} • {current.student.semester_label}</p>
            </div>
            <Badge variant={statusVariant(current.analytics?.risk_level)} className="px-3 py-1">
              {current.analytics?.risk_label}
            </Badge>
          </div>

          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard title="Attendance" value={`${current.attendance.percentage}%`} subtitle={`${current.attendance.present}/${current.attendance.total} present`} icon={CalendarCheck2} color={current.attendance.percentage < 75 ? 'red' : 'green'} />
            <StatCard title="Current GPA" value={current.academics.gpa} subtitle="Published exams" icon={GraduationCap} color="blue" />
            <StatCard title="Predicted GPA" value={current.analytics?.predicted_gpa ?? '—'} subtitle="Smart forecast" icon={Award} color="indigo" />
            <StatCard title="Pending Fee" value={`₹${current.fees.pending_balance.toLocaleString('en-IN')}`} subtitle={`Paid ₹${current.fees.total_paid.toLocaleString('en-IN')}`} icon={CreditCard} color={current.fees.pending_balance > 0 ? 'amber' : 'green'} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Results */}
            <div className="erp-card p-5">
              <h3 className="font-bold mb-4">Academic Results</h3>
              <div className="space-y-2.5">
                {current.academics.results.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div>
                      <p className="font-semibold text-sm">{r.subject_code} — {r.subject_name}</p>
                      <p className="text-xs text-slate-500">{r.exam_title}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{r.marks_obtained}/{r.max_marks}</span>
                      <Badge variant={statusVariant(r.grade)}>{r.grade}</Badge>
                    </div>
                  </div>
                ))}
                {current.academics.results.length === 0 && <p className="text-sm text-slate-500">No published results yet.</p>}
              </div>
            </div>

            {/* Fees & Announcements */}
            <div className="space-y-6">
              <div className="erp-card p-5">
                <h3 className="font-bold mb-4">Fee Status</h3>
                <div className="space-y-2.5">
                  {current.fees.invoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <div>
                        <p className="font-semibold text-sm">{inv.fee_title}</p>
                        <p className="text-xs font-mono text-slate-500">{inv.invoice_number} • Due {inv.due_date}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm">₹{Number(inv.balance_amount).toLocaleString('en-IN')} due</p>
                        <Badge variant={statusVariant(inv.status)}>{inv.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="erp-card p-5">
                <h3 className="font-bold mb-3 flex items-center gap-2"><Bell className="h-4 w-4 text-brand-600" /> Announcements</h3>
                <div className="space-y-2.5">
                  {(data.announcements || []).map((n) => (
                    <div key={n.id} className="p-3 rounded-xl bg-brand-50/50 dark:bg-slate-800/60">
                      <p className="font-bold text-sm">{n.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
