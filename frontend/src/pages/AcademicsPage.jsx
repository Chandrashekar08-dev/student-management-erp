import { useCallback, useEffect, useState } from 'react'
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import Badge from '../components/ui/Badge'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const PERIODS = [1, 2, 3, 4, 5, 6]

export default function AcademicsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const isAdmin = user?.role === 'admin'

  const [tab, setTab] = useState('timetable')
  const [departments, setDepartments] = useState([])
  const [courses, setCourses] = useState([])
  const [semesters, setSemesters] = useState([])
  const [subjects, setSubjects] = useState([])
  const [slots, setSlots] = useState([])
  const [selectedSem, setSelectedSem] = useState('')
  const [section, setSection] = useState('A')
  const [generating, setGenerating] = useState(false)

  const [modalType, setModalType] = useState(null)
  const [form, setForm] = useState({})

  const loadAll = useCallback(async () => {
    try {
      const [d, c, sem, sub] = await Promise.all([
        api.get('/departments/'), api.get('/courses/'), api.get('/semesters/'), api.get('/subjects/', { params: { page_size: 100 } }),
      ])
      setDepartments(d.data || [])
      setCourses(c.data || [])
      const semList = sem.data || []
      setSemesters(semList)
      setSubjects(sub.data.results || sub.data || [])
      if (!selectedSem && semList[0]) setSelectedSem(String(semList[0].id))
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [selectedSem, showToast])

  const loadTimetable = useCallback(async () => {
    if (!selectedSem) return
    try {
      const { data } = await api.get('/timetable/', { params: { semester: selectedSem, section } })
      setSlots(data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [selectedSem, section, showToast])

  useEffect(() => { loadAll() }, [loadAll])
  useEffect(() => { loadTimetable() }, [loadTimetable])

  const handleAutoGenerate = async () => {
    if (!selectedSem) return
    setGenerating(true)
    try {
      const { data } = await api.post('/timetable/auto-generate/', { semester: selectedSem, section, clear_existing: true })
      showToast(data.message)
      loadTimetable()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setGenerating(false)
    }
  }

  const submitForm = async (e) => {
    e.preventDefault()
    try {
      const endpoint = { dept: '/departments/', course: '/courses/', subject: '/subjects/' }[modalType]
      await api.post(endpoint, form)
      showToast('Record created successfully.')
      setModalType(null)
      setForm({})
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const removeItem = async (endpoint, id) => {
    if (!window.confirm('Delete this record?')) return
    try {
      await api.delete(`${endpoint}${id}/`)
      showToast('Deleted.')
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const getSlot = (dayIdx, period) => slots.find((s) => s.day_of_week === dayIdx && s.period_number === period)

  return (
    <div>
      <PageHeader
        title="Academic Management"
        subtitle="Departments, courses, semesters, subjects, and clash-free automatic timetable generation."
        actions={isAdmin && (
          <>
            <button onClick={() => { setForm({}); setModalType('dept') }} className="erp-btn-secondary"><Plus className="h-4 w-4" /> Dept</button>
            <button onClick={() => { setForm({ department: departments[0]?.id || '', duration_years: 4, total_semesters: 8 }); setModalType('course') }} className="erp-btn-secondary"><Plus className="h-4 w-4" /> Course</button>
            <button onClick={() => { setForm({ department: departments[0]?.id || '', course: courses[0]?.id || '', semester: semesters[0]?.id || '', credits: 3, weekly_hours: 3, subject_type: 'theory' }); setModalType('subject') }} className="erp-btn-primary"><Plus className="h-4 w-4" /> Subject</button>
          </>
        )}
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {[['timetable', 'Timetable & Auto-Gen'], ['departments', 'Departments'], ['courses', 'Courses'], ['subjects', 'Subjects']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={tab === k ? 'erp-btn-primary' : 'erp-btn-secondary'}>{l}</button>
        ))}
      </div>

      {tab === 'timetable' && (
        <div className="erp-card p-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="erp-label">Course & Semester</label>
                <select className="erp-input w-auto" value={selectedSem} onChange={(e) => setSelectedSem(e.target.value)}>
                  {semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label} ({s.academic_year})</option>)}
                </select>
              </div>
              <div>
                <label className="erp-label">Section</label>
                <input className="erp-input w-20" value={section} onChange={(e) => setSection(e.target.value.toUpperCase())} />
              </div>
            </div>
            {isAdmin && (
              <button onClick={handleAutoGenerate} disabled={generating} className="erp-btn-primary">
                <Sparkles className="h-4 w-4" /> {generating ? 'Generating...' : 'Auto-Generate Clash-Free Timetable'}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60">
                  <th className="p-3 text-xs font-bold uppercase text-slate-500 border border-slate-200 dark:border-slate-700 w-28">Day</th>
                  {PERIODS.map((p) => (
                    <th key={p} className="p-3 text-xs font-bold uppercase text-slate-500 border border-slate-200 dark:border-slate-700">Period {p}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day, dIdx) => (
                  <tr key={day}>
                    <td className="p-3 text-sm font-bold bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">{day}</td>
                    {PERIODS.map((p) => {
                      const slot = getSlot(dIdx, p)
                      return (
                        <td key={p} className="p-2 border border-slate-200 dark:border-slate-700 align-top h-24">
                          {slot ? (
                            <div className="rounded-xl bg-brand-50 dark:bg-brand-950/50 border border-brand-200 dark:border-brand-800 p-2 h-full">
                              <p className="text-xs font-extrabold text-brand-700 dark:text-brand-300">{slot.subject_code}</p>
                              <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200 line-clamp-1">{slot.subject_name}</p>
                              <p className="text-[10px] text-slate-500 mt-1">{slot.faculty_name}</p>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-[10px] font-mono text-slate-400">{slot.room_code}</span>
                                <span className="text-[10px] text-slate-400">{slot.start_time?.slice(0, 5)}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="h-full flex items-center justify-center text-[11px] text-slate-300 dark:text-slate-700">—</div>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <DataTable
          data={departments}
          columns={[
            { key: 'code', header: 'Code', render: (r) => <Badge variant="blue">{r.code}</Badge> },
            { key: 'name', header: 'Department Name', render: (r) => <span className="font-bold">{r.name}</span> },
            { key: 'head_name', header: 'HOD' },
            { key: 'student_count', header: 'Students' },
            { key: 'faculty_count', header: 'Faculty' },
            { key: 'course_count', header: 'Courses' },
            ...(isAdmin ? [{ key: 'actions', header: '', render: (r) => <button onClick={() => removeItem('/departments/', r.id)} className="text-rose-500 p-1"><Trash2 className="h-4 w-4" /></button> }] : []),
          ]}
        />
      )}

      {tab === 'courses' && (
        <DataTable
          data={courses}
          columns={[
            { key: 'code', header: 'Code', render: (r) => <Badge variant="blue">{r.code}</Badge> },
            { key: 'name', header: 'Course Name', render: (r) => <span className="font-bold">{r.name}</span> },
            { key: 'department_name', header: 'Department' },
            { key: 'duration_years', header: 'Duration', render: (r) => `${r.duration_years} Years` },
            { key: 'total_semesters', header: 'Semesters' },
            { key: 'student_count', header: 'Enrolled' },
          ]}
        />
      )}

      {tab === 'subjects' && (
        <DataTable
          data={subjects}
          columns={[
            { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-xs font-bold">{r.code}</span> },
            { key: 'name', header: 'Subject Name', render: (r) => <span className="font-semibold">{r.name}</span> },
            { key: 'course_code', header: 'Course' },
            { key: 'semester_label', header: 'Semester' },
            { key: 'subject_type', header: 'Type', render: (r) => <Badge variant="slate">{r.subject_type}</Badge> },
            { key: 'credits', header: 'Credits' },
            { key: 'weekly_hours', header: 'Hrs/Wk' },
          ]}
        />
      )}

      {/* Create Modals */}
      <Modal open={modalType === 'dept'} onClose={() => setModalType(null)} title="Add Department" maxWidth="max-w-md">
        <form onSubmit={submitForm} className="space-y-3">
          <div><label className="erp-label">Code *</label><input className="erp-input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
          <div><label className="erp-label">Name *</label><input className="erp-input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="erp-label">Head of Department</label><input className="erp-input" value={form.head_name || ''} onChange={(e) => setForm({ ...form, head_name: e.target.value })} /></div>
          <button type="submit" className="erp-btn-primary w-full">Create Department</button>
        </form>
      </Modal>

      <Modal open={modalType === 'course'} onClose={() => setModalType(null)} title="Add Course" maxWidth="max-w-md">
        <form onSubmit={submitForm} className="space-y-3">
          <div><label className="erp-label">Department *</label><select className="erp-input" required value={form.department || ''} onChange={(e) => setForm({ ...form, department: e.target.value })}>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div><label className="erp-label">Code *</label><input className="erp-input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
          <div><label className="erp-label">Course Name *</label><input className="erp-input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="erp-label">Years</label><input type="number" className="erp-input" value={form.duration_years || 4} onChange={(e) => setForm({ ...form, duration_years: e.target.value })} /></div>
            <div><label className="erp-label">Semesters</label><input type="number" className="erp-input" value={form.total_semesters || 8} onChange={(e) => setForm({ ...form, total_semesters: e.target.value })} /></div>
          </div>
          <button type="submit" className="erp-btn-primary w-full">Create Course</button>
        </form>
      </Modal>

      <Modal open={modalType === 'subject'} onClose={() => setModalType(null)} title="Add Subject" maxWidth="max-w-lg">
        <form onSubmit={submitForm} className="grid grid-cols-2 gap-3">
          <div><label className="erp-label">Code *</label><input className="erp-input" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
          <div><label className="erp-label">Name *</label><input className="erp-input" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="erp-label">Department</label><select className="erp-input" value={form.department || ''} onChange={(e) => setForm({ ...form, department: e.target.value })}>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div><label className="erp-label">Course</label><select className="erp-input" value={form.course || ''} onChange={(e) => setForm({ ...form, course: e.target.value })}>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="erp-label">Semester</label><select className="erp-input" value={form.semester || ''} onChange={(e) => setForm({ ...form, semester: e.target.value })}>{semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label}</option>)}</select></div>
          <div><label className="erp-label">Type</label><select className="erp-input" value={form.subject_type || 'theory'} onChange={(e) => setForm({ ...form, subject_type: e.target.value })}><option value="theory">Theory</option><option value="lab">Lab</option><option value="elective">Elective</option></select></div>
          <div><label className="erp-label">Credits</label><input type="number" className="erp-input" value={form.credits || 3} onChange={(e) => setForm({ ...form, credits: e.target.value })} /></div>
          <div><label className="erp-label">Weekly Hours</label><input type="number" className="erp-input" value={form.weekly_hours || 3} onChange={(e) => setForm({ ...form, weekly_hours: e.target.value })} /></div>
          <div className="col-span-2"><button type="submit" className="erp-btn-primary w-full">Create Subject</button></div>
        </form>
      </Modal>
    </div>
  )
}
