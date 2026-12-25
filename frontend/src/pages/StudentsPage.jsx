import { useCallback, useEffect, useState } from 'react'
import { Edit2, Eye, Plus, QrCode, Trash2 } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Badge, { statusVariant } from '../components/ui/Badge'
import DigitalIdCard from '../components/students/DigitalIdCard'

const INITIAL_FORM = {
  first_name: '', last_name: '', user_email: '', user_phone: '', user_username: '', user_password: '',
  user_gender: 'male', user_dob: '', user_address: '',
  roll_number: '', admission_number: '', department: '', course: '', semester: '',
  section: 'A', batch_year: '2026-30', guardian_name: '', guardian_phone: '',
  blood_group: 'O+', emergency_contact: '', status: 'active',
}

export default function StudentsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const isAdmin = user?.role === 'admin'

  const [students, setStudents] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const [departments, setDepartments] = useState([])
  const [courses, setCourses] = useState([])
  const [semesters, setSemesters] = useState([])

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(INITIAL_FORM)
  const [photoFile, setPhotoFile] = useState(null)
  const [saving, setSaving] = useState(false)

  const [idCardStudent, setIdCardStudent] = useState(null)
  const [viewStudent, setViewStudent] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const fetchStudents = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, search }
      if (deptFilter) params.department = deptFilter
      if (statusFilter) params.status = statusFilter
      const { data } = await api.get('/students/', { params })
      setStudents(data.results || data)
      setPagination(data.results ? data : null)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [page, search, deptFilter, statusFilter, showToast])

  useEffect(() => { fetchStudents() }, [fetchStudents])

  useEffect(() => {
    Promise.all([api.get('/departments/'), api.get('/courses/'), api.get('/semesters/')])
      .then(([d, c, s]) => {
        setDepartments(d.data || [])
        setCourses(c.data || [])
        setSemesters(s.data || [])
      })
      .catch(() => {})
  }, [])

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...INITIAL_FORM,
      department: departments[0]?.id || '',
      course: courses[0]?.id || '',
      semester: semesters[0]?.id || '',
    })
    setPhotoFile(null)
    setFormOpen(true)
  }

  const openEdit = (st) => {
    const parts = (st.full_name || '').split(' ')
    setEditing(st)
    setForm({
      first_name: parts[0] || '',
      last_name: parts.slice(1).join(' '),
      user_email: st.email || '',
      user_phone: st.phone || '',
      user_username: st.username || '',
      user_password: '',
      user_gender: st.gender || 'male',
      user_dob: st.date_of_birth || '',
      user_address: st.address || '',
      roll_number: st.roll_number,
      admission_number: st.admission_number,
      department: st.department,
      course: st.course,
      semester: st.semester,
      section: st.section,
      batch_year: st.batch_year,
      guardian_name: st.guardian_name || '',
      guardian_phone: st.guardian_phone || '',
      blood_group: st.blood_group || '',
      emergency_contact: st.emergency_contact || '',
      status: st.status,
    })
    setPhotoFile(null)
    setFormOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.first_name || !form.roll_number || !form.admission_number || !form.department || !form.course || !form.semester) {
      showToast('Please fill all required student fields.', 'error')
      return
    }
    setSaving(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v)
      })
      if (photoFile) fd.append('photo', photoFile)

      if (editing) {
        await api.patch(`/students/${editing.id}/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        showToast('Student record updated successfully.')
      } else {
        await api.post('/students/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        showToast('Student admitted successfully.')
      }
      setFormOpen(false)
      fetchStudents()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    try {
      await api.delete(`/students/${deleteTarget.id}/`)
      showToast('Student removed.')
      setDeleteTarget(null)
      fetchStudents()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const columns = [
    {
      key: 'student',
      header: 'Student',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-brand-100 dark:bg-brand-900/50 text-brand-700 dark:text-brand-300 font-bold text-xs flex items-center justify-center overflow-hidden shrink-0">
            {r.photo ? <img src={r.photo} alt="" className="h-full w-full object-cover" /> : r.full_name?.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">{r.full_name}</p>
            <p className="text-xs text-slate-500">{r.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'roll_number', header: 'Roll No.', render: (r) => <span className="font-mono font-semibold text-xs">{r.roll_number}</span> },
    { key: 'department', header: 'Dept / Course', render: (r) => <div><p className="font-medium">{r.department_code}</p><p className="text-xs text-slate-500">{r.course_code}</p></div> },
    { key: 'semester', header: 'Semester', render: (r) => <span>{r.semester_label} ({r.section})</span> },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button onClick={() => setViewStudent(r)} title="View Profile" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-brand-600"><Eye className="h-4 w-4" /></button>
          <button onClick={() => setIdCardStudent(r)} title="Digital QR ID Card" className="p-1.5 rounded-lg text-slate-500 hover:bg-brand-50 dark:hover:bg-slate-800 hover:text-brand-600"><QrCode className="h-4 w-4" /></button>
          {isAdmin && (
            <>
              <button onClick={() => openEdit(r)} title="Edit" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-600"><Edit2 className="h-4 w-4" /></button>
              <button onClick={() => setDeleteTarget(r)} title="Delete" className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 dark:hover:bg-slate-800 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Student Management"
        subtitle="Admissions, student profiles, academic allocation, and printable QR digital ID cards."
        actions={isAdmin && <button onClick={openCreate} className="erp-btn-primary"><Plus className="h-4 w-4" /> Admit Student</button>}
      />

      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1) }}
        searchPlaceholder="Search name, roll no, email..."
        pagination={pagination}
        onPageChange={setPage}
        filters={
          <>
            <select value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1) }} className="erp-input py-2 w-auto">
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="erp-input py-2 w-auto">
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="graduated">Graduated</option>
              <option value="suspended">Suspended</option>
            </select>
          </>
        }
      />

      {/* Admission / Edit Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Student Record' : 'New Student Admission'} maxWidth="max-w-3xl">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="erp-label">First Name *</label><input className="erp-input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></div>
          <div><label className="erp-label">Last Name</label><input className="erp-input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
          <div><label className="erp-label">Email *</label><input type="email" className="erp-input" value={form.user_email} onChange={(e) => setForm({ ...form, user_email: e.target.value })} required /></div>
          <div><label className="erp-label">Phone</label><input className="erp-input" value={form.user_phone} onChange={(e) => setForm({ ...form, user_phone: e.target.value })} /></div>
          <div><label className="erp-label">Roll Number *</label><input className="erp-input" value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} required /></div>
          <div><label className="erp-label">Admission No. *</label><input className="erp-input" value={form.admission_number} onChange={(e) => setForm({ ...form, admission_number: e.target.value })} required /></div>
          <div>
            <label className="erp-label">Department *</label>
            <select className="erp-input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} required>
              <option value="">Select</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="erp-label">Course *</label>
            <select className="erp-input" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} required>
              <option value="">Select</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="erp-label">Semester *</label>
            <select className="erp-input" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} required>
              <option value="">Select</option>
              {semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label}</option>)}
            </select>
          </div>
          <div><label className="erp-label">Section</label><input className="erp-input" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} /></div>
          <div><label className="erp-label">Batch Year</label><input className="erp-input" value={form.batch_year} onChange={(e) => setForm({ ...form, batch_year: e.target.value })} /></div>
          <div><label className="erp-label">Blood Group</label><input className="erp-input" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} /></div>
          <div><label className="erp-label">Guardian Name</label><input className="erp-input" value={form.guardian_name} onChange={(e) => setForm({ ...form, guardian_name: e.target.value })} /></div>
          <div><label className="erp-label">Guardian Phone</label><input className="erp-input" value={form.guardian_phone} onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })} /></div>
          {!editing && (
            <>
              <div><label className="erp-label">Login Username (optional)</label><input className="erp-input" value={form.user_username} onChange={(e) => setForm({ ...form, user_username: e.target.value })} placeholder="Defaults to roll no." /></div>
              <div><label className="erp-label">Initial Password</label><input type="password" className="erp-input" value={form.user_password} onChange={(e) => setForm({ ...form, user_password: e.target.value })} placeholder="Default: Student@123" /></div>
            </>
          )}
          <div>
            <label className="erp-label">Status</label>
            <select className="erp-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="graduated">Graduated</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          <div>
            <label className="erp-label">Student Photo</label>
            <input type="file" accept="image/*" className="erp-input py-1.5" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" className="erp-btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="erp-btn-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update Student' : 'Admit Student'}</button>
          </div>
        </form>
      </Modal>

      {/* Profile Drawer Modal */}
      <Modal open={!!viewStudent} onClose={() => setViewStudent(null)} title="Student Profile" maxWidth="max-w-xl">
        {viewStudent && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-2xl bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-300 font-extrabold text-xl flex items-center justify-center overflow-hidden">
                {viewStudent.photo ? <img src={viewStudent.photo} alt="" className="h-full w-full object-cover" /> : viewStudent.full_name?.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h3 className="text-lg font-extrabold">{viewStudent.full_name}</h3>
                <p className="text-sm text-brand-600 font-semibold">{viewStudent.roll_number} • {viewStudent.admission_number}</p>
                <Badge variant={statusVariant(viewStudent.status)} className="mt-1">{viewStudent.status}</Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl">
              <div><span className="text-xs text-slate-400 block">Department</span><strong>{viewStudent.department_name}</strong></div>
              <div><span className="text-xs text-slate-400 block">Course</span><strong>{viewStudent.course_name}</strong></div>
              <div><span className="text-xs text-slate-400 block">Semester / Section</span><strong>{viewStudent.semester_label} ({viewStudent.section})</strong></div>
              <div><span className="text-xs text-slate-400 block">Batch</span><strong>{viewStudent.batch_year}</strong></div>
              <div><span className="text-xs text-slate-400 block">Email</span><strong>{viewStudent.email || '—'}</strong></div>
              <div><span className="text-xs text-slate-400 block">Phone</span><strong>{viewStudent.phone || '—'}</strong></div>
              <div><span className="text-xs text-slate-400 block">Guardian</span><strong>{viewStudent.guardian_name || '—'}</strong></div>
              <div><span className="text-xs text-slate-400 block">Guardian Phone</span><strong>{viewStudent.guardian_phone || '—'}</strong></div>
              <div><span className="text-xs text-slate-400 block">Blood Group</span><strong>{viewStudent.blood_group || '—'}</strong></div>
              <div><span className="text-xs text-slate-400 block">Admission Date</span><strong>{viewStudent.admission_date}</strong></div>
            </div>
            <div className="flex justify-end">
              <button onClick={() => { setIdCardStudent(viewStudent); setViewStudent(null) }} className="erp-btn-primary">
                <QrCode className="h-4 w-4" /> Open Digital ID Card
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Digital QR ID Card Modal */}
      <Modal open={!!idCardStudent} onClose={() => setIdCardStudent(null)} title="Digital Student ID Card" maxWidth="max-w-md">
        <DigitalIdCard student={idCardStudent} />
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Student Record"
        message={`Remove ${deleteTarget?.full_name} (${deleteTarget?.roll_number})? This also removes their login account.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}
