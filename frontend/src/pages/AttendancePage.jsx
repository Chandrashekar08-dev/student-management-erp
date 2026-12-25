import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Bell, Check, CalendarCheck2 } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import DataTable from '../components/ui/DataTable'
import Badge, { statusVariant } from '../components/ui/Badge'

export default function AttendancePage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const canMark = ['admin', 'faculty'].includes(user?.role)

  const [tab, setTab] = useState(canMark ? 'mark' : 'report')
  const [subjects, setSubjects] = useState([])
  const [students, setStudents] = useState([])
  const [selectedSubject, setSelectedSubject] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [marks, setMarks] = useState({})
  const [saving, setSaving] = useState(false)

  const [month, setMonth] = useState('')
  const [summary, setSummary] = useState({ threshold: 75, records: [], low_attendance_alerts: [] })
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    Promise.all([api.get('/subjects/', { params: { page_size: 100 } }), api.get('/students/', { params: { page_size: 100 } })])
      .then(([subRes, stRes]) => {
        const subList = subRes.data.results || subRes.data || []
        const stList = stRes.data.results || stRes.data || []
        setSubjects(subList)
        setStudents(stList)
        if (subList[0]) setSelectedSubject(String(subList[0].id))
        const init = {}
        stList.forEach((s) => { init[s.id] = 'present' })
        setMarks(init)
      }).catch(() => {})
  }, [])

  const loadReports = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (month) params.month = month
      const [sumRes, recRes] = await Promise.all([
        api.get('/attendance/summary/', { params }),
        api.get('/attendance/', { params: { page_size: 50 } }),
      ])
      setSummary(sumRes.data)
      setRecords(recRes.data.results || recRes.data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [month, showToast])

  useEffect(() => {
    if (tab !== 'mark') loadReports()
  }, [tab, loadReports])

  const filteredStudents = selectedSubject
    ? students.filter((s) => {
        const sub = subjects.find((x) => String(x.id) === String(selectedSubject))
        return !sub || s.semester === sub.semester
      })
    : students

  const handleBulkSave = async () => {
    if (!selectedSubject) {
      showToast('Select a subject first.', 'error')
      return
    }
    setSaving(true)
    try {
      const payload = filteredStudents.map((s) => ({ student: s.id, status: marks[s.id] || 'present' }))
      const { data } = await api.post('/attendance/bulk-mark/', { subject: selectedSubject, date, records: payload })
      showToast(data.message)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const sendLowAlerts = async () => {
    try {
      const { data } = await api.post('/attendance/send-low-alerts/')
      showToast(data.message)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Attendance Management"
        subtitle="Daily subject-wise marking, percentage reports, and automated low-attendance alerts."
        actions={canMark && (
          <button onClick={sendLowAlerts} className="erp-btn-secondary">
            <Bell className="h-4 w-4 text-rose-500" /> Send Shortage Alerts
          </button>
        )}
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {canMark && (
          <button onClick={() => setTab('mark')} className={tab === 'mark' ? 'erp-btn-primary' : 'erp-btn-secondary'}>
            <CalendarCheck2 className="h-4 w-4" /> Mark Attendance
          </button>
        )}
        <button onClick={() => setTab('report')} className={tab === 'report' ? 'erp-btn-primary' : 'erp-btn-secondary'}>
          Summary & Monthly Report
        </button>
        <button onClick={() => setTab('alerts')} className={tab === 'alerts' ? 'erp-btn-primary' : 'erp-btn-secondary'}>
          <AlertTriangle className="h-4 w-4" /> Low Attendance ({summary.low_attendance_alerts?.length || 0})
        </button>
        <button onClick={() => setTab('history')} className={tab === 'history' ? 'erp-btn-primary' : 'erp-btn-secondary'}>
          Recent Records
        </button>
      </div>

      {tab === 'mark' && canMark && (
        <div className="erp-card p-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
            <div>
              <label className="erp-label">Subject</label>
              <select className="erp-input" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="erp-label">Date</label>
              <input type="date" className="erp-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex items-end">
              <button onClick={handleBulkSave} disabled={saving} className="erp-btn-primary w-full">
                <Check className="h-4 w-4" /> {saving ? 'Saving...' : `Save (${filteredStudents.length} Students)`}
              </button>
            </div>
          </div>

          <div className="flex gap-2 mb-3">
            <button onClick={() => { const m = { ...marks }; filteredStudents.forEach((s) => { m[s.id] = 'present' }); setMarks(m) }} className="text-xs font-semibold text-emerald-600 hover:underline">Mark All Present</button>
            <span className="text-slate-300">|</span>
            <button onClick={() => { const m = { ...marks }; filteredStudents.forEach((s) => { m[s.id] = 'absent' }); setMarks(m) }} className="text-xs font-semibold text-rose-600 hover:underline">Mark All Absent</button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs uppercase text-slate-500">
                  <th className="py-2.5 px-3">Roll No.</th>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStudents.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3 px-3 font-mono font-semibold text-xs">{st.roll_number}</td>
                    <td className="py-3 px-3 font-medium">{st.full_name}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                        {['present', 'absent', 'leave'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setMarks({ ...marks, [st.id]: opt })}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                              marks[st.id] === opt
                                ? opt === 'present' ? 'bg-emerald-600 text-white' : opt === 'absent' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'report' && (
        <DataTable
          loading={loading}
          data={summary.records || []}
          filters={
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="erp-input py-2 w-auto" />
          }
          columns={[
            { key: 'roll_number', header: 'Roll No.', render: (r) => <span className="font-mono text-xs font-semibold">{r.roll_number}</span> },
            { key: 'student_name', header: 'Student', render: (r) => <span className="font-bold">{r.student_name}</span> },
            { key: 'department', header: 'Dept' },
            { key: 'present', header: 'Present' },
            { key: 'absent', header: 'Absent' },
            { key: 'leave', header: 'Leave' },
            {
              key: 'percentage', header: 'Attendance %',
              render: (r) => (
                <div className="flex items-center gap-2 min-w-[130px]">
                  <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full ${r.is_low ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, r.percentage)}%` }} />
                  </div>
                  <span className={`font-bold text-xs ${r.is_low ? 'text-rose-600' : 'text-emerald-600'}`}>{r.percentage}%</span>
                </div>
              ),
            },
            { key: 'status', header: 'Alert', render: (r) => <Badge variant={r.is_low ? 'red' : 'green'}>{r.is_low ? 'Shortage' : 'Good'}</Badge> },
          ]}
        />
      )}

      {tab === 'alerts' && (
        <DataTable
          loading={loading}
          data={summary.low_attendance_alerts || []}
          emptyTitle="No attendance shortages!"
          emptyDescription={`All students meet the ${summary.threshold}% attendance requirement.`}
          columns={[
            { key: 'roll_number', header: 'Roll No.', render: (r) => <span className="font-mono text-xs font-semibold">{r.roll_number}</span> },
            { key: 'student_name', header: 'Student', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-400">{r.student_name}</span> },
            { key: 'department', header: 'Dept' },
            { key: 'absent', header: 'Classes Missed' },
            { key: 'total', header: 'Total Classes' },
            { key: 'percentage', header: 'Attendance %', render: (r) => <Badge variant="red">{r.percentage}%</Badge> },
          ]}
        />
      )}

      {tab === 'history' && (
        <DataTable
          loading={loading}
          data={records}
          columns={[
            { key: 'date', header: 'Date' },
            { key: 'student_roll', header: 'Roll No.', render: (r) => <span className="font-mono text-xs">{r.student_roll}</span> },
            { key: 'student_name', header: 'Student' },
            { key: 'subject_code', header: 'Subject', render: (r) => <span>{r.subject_code} — {r.subject_name}</span> },
            { key: 'status', header: 'Status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
          ]}
        />
      )}
    </div>
  )
}
