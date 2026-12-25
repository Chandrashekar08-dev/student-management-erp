import { useCallback, useEffect, useState } from 'react'
import { Calendar, Plus, Trash2, BookOpen } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import Badge, { statusVariant } from '../components/ui/Badge'

export default function FacultyPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const isAdmin = user?.role === 'admin'

  const [faculty, setFaculty] = useState([])
  const [departments, setDepartments] = useState([])
  const [subjects, setSubjects] = useState([])
  const [semesters, setSemesters] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    first_name: '', last_name: '', user_email: '', user_phone: '', employee_id: '',
    department: '', designation: 'Assistant Professor', qualification: '', specialization: '', office_room: '',
  })

  const [allocOpen, setAllocOpen] = useState(false)
  const [allocForm, setAllocForm] = useState({ faculty: '', subject: '', semester: '', section: 'A', academic_year: '2026-27' })
  const [scheduleData, setScheduleData] = useState(null)

  const loadFaculty = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/faculty/', { params: { search } })
      setFaculty(data.results || data)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [search, showToast])

  useEffect(() => { loadFaculty() }, [loadFaculty])
  useEffect(() => {
    Promise.all([api.get('/departments/'), api.get('/subjects/'), api.get('/semesters/')]).then(([d, s, sem]) => {
      setDepartments(d.data || [])
      setSubjects(s.data.results || s.data || [])
      setSemesters(sem.data || [])
    }).catch(() => {})
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    try {
      await api.post('/faculty/', form)
      showToast('Faculty member registered.')
      setCreateOpen(false)
      loadFaculty()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleAllocate = async (e) => {
    e.preventDefault()
    try {
      await api.post('/allocations/', allocForm)
      showToast('Subject allocated to faculty.')
      setAllocOpen(false)
      loadFaculty()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const viewSchedule = async (fac) => {
    try {
      const { data } = await api.get(`/faculty/${fac.id}/schedule/`)
      setScheduleData(data)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const removeFaculty = async (fac) => {
    if (!window.confirm(`Remove ${fac.full_name}?`)) return
    try {
      await api.delete(`/faculty/${fac.id}/`)
      showToast('Faculty removed.')
      loadFaculty()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const columns = [
    {
      key: 'name', header: 'Faculty Member',
      render: (r) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{r.full_name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    { key: 'employee_id', header: 'Employee ID', render: (r) => <span className="font-mono text-xs font-semibold">{r.employee_id}</span> },
    { key: 'department_code', header: 'Department' },
    { key: 'designation', header: 'Designation' },
    { key: 'specialization', header: 'Specialization' },
    { key: 'allocated_subjects_count', header: 'Subjects', render: (r) => <Badge variant="blue">{r.allocated_subjects_count}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
    {
      key: 'actions', header: 'Actions', className: 'text-right', cellClassName: 'text-right',
      render: (r) => (
        <div className="inline-flex gap-1">
          <button onClick={() => viewSchedule(r)} className="erp-btn-secondary px-2.5 py-1.5 text-xs"><Calendar className="h-3.5 w-3.5" /> Schedule</button>
          {isAdmin && <button onClick={() => removeFaculty(r)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800"><Trash2 className="h-4 w-4" /></button>}
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Faculty Management"
        subtitle="Faculty directory, profiles, subject allocations, and teaching schedules."
        actions={isAdmin && (
          <>
            <button onClick={() => setAllocOpen(true)} className="erp-btn-secondary"><BookOpen className="h-4 w-4" /> Allocate Subject</button>
            <button onClick={() => { setForm({ ...form, department: departments[0]?.id || '' }); setCreateOpen(true) }} className="erp-btn-primary"><Plus className="h-4 w-4" /> Add Faculty</button>
          </>
        )}
      />

      <DataTable columns={columns} data={faculty} loading={loading} search={search} onSearchChange={setSearch} searchPlaceholder="Search faculty name, ID, specialization..." />

      {/* Register Faculty Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register Faculty Member">
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="erp-label">First Name *</label><input className="erp-input" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
          <div><label className="erp-label">Last Name</label><input className="erp-input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
          <div><label className="erp-label">Email *</label><input type="email" className="erp-input" required value={form.user_email} onChange={(e) => setForm({ ...form, user_email: e.target.value })} /></div>
          <div><label className="erp-label">Phone</label><input className="erp-input" value={form.user_phone} onChange={(e) => setForm({ ...form, user_phone: e.target.value })} /></div>
          <div><label className="erp-label">Employee ID *</label><input className="erp-input" required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} /></div>
          <div>
            <label className="erp-label">Department *</label>
            <select className="erp-input" required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="">Select</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div><label className="erp-label">Designation</label><input className="erp-input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
          <div><label className="erp-label">Qualification</label><input className="erp-input" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} /></div>
          <div><label className="erp-label">Specialization</label><input className="erp-input" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} /></div>
          <div><label className="erp-label">Office Room</label><input className="erp-input" value={form.office_room} onChange={(e) => setForm({ ...form, office_room: e.target.value })} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className="erp-btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="erp-btn-primary">Register Faculty</button>
          </div>
        </form>
      </Modal>

      {/* Allocate Subject Modal */}
      <Modal open={allocOpen} onClose={() => setAllocOpen(false)} title="Allocate Subject to Faculty" maxWidth="max-w-lg">
        <form onSubmit={handleAllocate} className="space-y-4">
          <div>
            <label className="erp-label">Faculty *</label>
            <select className="erp-input" required value={allocForm.faculty} onChange={(e) => setAllocForm({ ...allocForm, faculty: e.target.value })}>
              <option value="">Select faculty</option>
              {faculty.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_id})</option>)}
            </select>
          </div>
          <div>
            <label className="erp-label">Subject *</label>
            <select className="erp-input" required value={allocForm.subject} onChange={(e) => setAllocForm({ ...allocForm, subject: e.target.value })}>
              <option value="">Select subject</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Semester *</label>
              <select className="erp-input" required value={allocForm.semester} onChange={(e) => setAllocForm({ ...allocForm, semester: e.target.value })}>
                <option value="">Select semester</option>
                {semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label}</option>)}
              </select>
            </div>
            <div><label className="erp-label">Section</label><input className="erp-input" value={allocForm.section} onChange={(e) => setAllocForm({ ...allocForm, section: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="erp-btn-secondary" onClick={() => setAllocOpen(false)}>Cancel</button>
            <button type="submit" className="erp-btn-primary">Save Allocation</button>
          </div>
        </form>
      </Modal>

      {/* Teaching Schedule Modal */}
      <Modal open={!!scheduleData} onClose={() => setScheduleData(null)} title={`Teaching Schedule — ${scheduleData?.faculty?.full_name || ''}`} maxWidth="max-w-2xl">
        {scheduleData && (
          <div className="space-y-5">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Allocated Subjects</h4>
              <div className="flex flex-wrap gap-2">
                {scheduleData.allocations.map((a) => (
                  <Badge key={a.id} variant="blue">{a.subject_code}: {a.subject_name} (Sec {a.section})</Badge>
                ))}
                {scheduleData.allocations.length === 0 && <p className="text-sm text-slate-500">No subjects allocated yet.</p>}
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Weekly Timetable</h4>
              <div className="space-y-2">
                {scheduleData.schedule.map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm">
                    <div>
                      <strong className="text-brand-600">{slot.day_name} • Period {slot.period_number}</strong>
                      <p className="font-medium">{slot.subject_code} — {slot.subject_name}</p>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <p>{slot.start_time?.slice(0, 5)} – {slot.end_time?.slice(0, 5)}</p>
                      <p>Room {slot.room_code}</p>
                    </div>
                  </div>
                ))}
                {scheduleData.schedule.length === 0 && <p className="text-sm text-slate-500">No timetable slots assigned yet.</p>}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
