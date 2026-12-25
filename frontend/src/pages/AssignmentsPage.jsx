import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, FileText, Plus, Upload } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import Modal from '../components/ui/Modal'
import Badge, { statusVariant } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'

export default function AssignmentsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const canCreate = ['admin', 'faculty'].includes(user?.role)
  const isStudent = user?.role === 'student'

  const [assignments, setAssignments] = useState([])
  const [subjects, setSubjects] = useState([])
  const [semesters, setSemesters] = useState([])
  const [loading, setLoading] = useState(true)

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', subject: '', semester: '', section: 'A', due_date: '', max_marks: 20 })

  const [submitTarget, setSubmitTarget] = useState(null)
  const [subText, setSubText] = useState('')
  const [subFile, setSubFile] = useState(null)

  const [subsModal, setSubsModal] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [grading, setGrading] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/assignments/', { params: { page_size: 50 } })
      setAssignments(data.results || data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    Promise.all([api.get('/subjects/', { params: { page_size: 100 } }), api.get('/semesters/')]).then(([s, sem]) => {
      setSubjects(s.data.results || s.data || [])
      setSemesters(sem.data || [])
    }).catch(() => {})
  }, [])

  const createAssignment = async (e) => {
    e.preventDefault()
    try {
      await api.post('/assignments/', form)
      showToast('Assignment published and students notified!')
      setCreateOpen(false)
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const submitWork = async (e) => {
    e.preventDefault()
    const fd = new FormData()
    fd.append('submission_text', subText)
    if (subFile) fd.append('submission_file', subFile)
    try {
      await api.post(`/assignments/${submitTarget.id}/submit/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      showToast('Assignment submitted successfully!')
      setSubmitTarget(null)
      setSubText('')
      setSubFile(null)
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const openSubmissions = async (asn) => {
    setSubsModal(asn)
    try {
      const { data } = await api.get(`/assignments/${asn.id}/submissions/`)
      setSubmissions(data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const gradeSubmission = async (subId) => {
    const g = grading[subId] || {}
    try {
      await api.post(`/submissions/${subId}/grade/`, { marks_awarded: g.marks, feedback: g.feedback || '' })
      showToast('Submission graded!')
      openSubmissions(subsModal)
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Assignment Management"
        subtitle="Create coursework, upload student submissions, track deadlines, and record grades & feedback."
        actions={canCreate && (
          <button onClick={() => { setForm({ ...form, subject: subjects[0]?.id || '', semester: semesters[0]?.id || '' }); setCreateOpen(true) }} className="erp-btn-primary">
            <Plus className="h-4 w-4" /> Create Assignment
          </button>
        )}
      />

      {!loading && assignments.length === 0 ? (
        <div className="erp-card"><EmptyState title="No assignments yet" description="Assignments for your courses will appear here." /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {assignments.map((a) => (
            <div key={a.id} className="erp-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="blue">{a.subject_code}</Badge>
                  <Badge variant={a.is_overdue ? 'red' : 'green'}>{a.is_overdue ? 'Deadline Passed' : 'Open'}</Badge>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">{a.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">{a.description}</p>
                <div className="mt-4 space-y-1 text-xs text-slate-500">
                  <p>Subject: <strong className="text-slate-700 dark:text-slate-200">{a.subject_name}</strong></p>
                  <p>Faculty: <strong className="text-slate-700 dark:text-slate-200">{a.faculty_name}</strong></p>
                  <p>Due: <strong className={a.is_overdue ? 'text-rose-600' : 'text-slate-700 dark:text-slate-200'}>{a.due_date}</strong></p>
                  <p>Max Marks: <strong>{a.max_marks}</strong> • Submissions: <strong>{a.submission_count}</strong></p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                {isStudent ? (
                  a.my_submission ? (
                    <div className="w-full flex items-center justify-between">
                      <Badge variant={statusVariant(a.my_submission.status)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> {a.my_submission.status}
                        {a.my_submission.marks_awarded != null && ` (${a.my_submission.marks_awarded}/${a.max_marks})`}
                      </Badge>
                      <button onClick={() => { setSubmitTarget(a); setSubText(a.my_submission.submission_text || '') }} className="text-xs font-semibold text-brand-600 hover:underline">Resubmit</button>
                    </div>
                  ) : (
                    <button onClick={() => setSubmitTarget(a)} className="erp-btn-primary w-full py-2 text-xs">
                      <Upload className="h-3.5 w-3.5" /> Submit Assignment
                    </button>
                  )
                ) : (
                  <button onClick={() => openSubmissions(a)} className="erp-btn-secondary w-full py-2 text-xs">
                    <FileText className="h-3.5 w-3.5" /> Review & Grade ({a.submission_count})
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Assignment Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Assignment">
        <form onSubmit={createAssignment} className="space-y-4">
          <div><label className="erp-label">Title *</label><input className="erp-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><label className="erp-label">Instructions *</label><textarea rows={3} className="erp-input" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="erp-label">Subject *</label><select className="erp-input" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}</select></div>
            <div><label className="erp-label">Semester *</label><select className="erp-input" required value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>{semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label}</option>)}</select></div>
            <div><label className="erp-label">Due Date & Time *</label><input type="datetime-local" className="erp-input" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
            <div><label className="erp-label">Max Marks</label><input type="number" className="erp-input" value={form.max_marks} onChange={(e) => setForm({ ...form, max_marks: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="erp-btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="erp-btn-primary">Publish Assignment</button>
          </div>
        </form>
      </Modal>

      {/* Student Submission Modal */}
      <Modal open={!!submitTarget} onClose={() => setSubmitTarget(null)} title={`Submit — ${submitTarget?.title || ''}`} maxWidth="max-w-lg">
        <form onSubmit={submitWork} className="space-y-4">
          <div><label className="erp-label">Notes / Answer Summary</label><textarea rows={4} className="erp-input" value={subText} onChange={(e) => setSubText(e.target.value)} placeholder="Describe your solution or include repo link..." /></div>
          <div><label className="erp-label">Upload File (PDF, ZIP, DOCX)</label><input type="file" className="erp-input py-2" onChange={(e) => setSubFile(e.target.files?.[0] || null)} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="erp-btn-secondary" onClick={() => setSubmitTarget(null)}>Cancel</button>
            <button type="submit" className="erp-btn-primary">Submit Work</button>
          </div>
        </form>
      </Modal>

      {/* Faculty Grading Modal */}
      <Modal open={!!subsModal} onClose={() => setSubsModal(null)} title={`Submissions — ${subsModal?.title || ''}`} maxWidth="max-w-2xl">
        <div className="space-y-4">
          {submissions.length === 0 ? (
            <p className="text-sm text-slate-500">No submissions received yet.</p>
          ) : submissions.map((s) => (
            <div key={s.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">{s.student_name} <span className="font-mono text-xs text-slate-400">({s.student_roll})</span></p>
                  <p className="text-xs text-slate-500">Submitted: {s.submitted_at}</p>
                </div>
                <Badge variant={statusVariant(s.status)}>{s.status}</Badge>
              </div>
              {s.submission_text && <p className="text-sm bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg">{s.submission_text}</p>}
              {s.submission_file && (
                <a href={s.submission_file} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline">
                  <FileText className="h-3.5 w-3.5" /> Download Attached File
                </a>
              )}
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <input type="number" max={subsModal?.max_marks} placeholder={`Marks / ${subsModal?.max_marks}`} className="erp-input sm:w-32 py-1.5" value={grading[s.id]?.marks ?? s.marks_awarded ?? ''} onChange={(e) => setGrading({ ...grading, [s.id]: { ...grading[s.id], marks: e.target.value } })} />
                <input type="text" placeholder="Feedback comment..." className="erp-input flex-1 py-1.5" value={grading[s.id]?.feedback ?? s.feedback ?? ''} onChange={(e) => setGrading({ ...grading, [s.id]: { ...grading[s.id], feedback: e.target.value } })} />
                <button onClick={() => gradeSubmission(s.id)} className="erp-btn-primary py-1.5 text-xs">Save Grade</button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  )
}
