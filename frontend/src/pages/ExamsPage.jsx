import { useCallback, useEffect, useState } from 'react'
import { Download, Plus, CheckCircle2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api, { downloadProtectedFile, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import Badge, { statusVariant } from '../components/ui/Badge'

export default function ExamsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const canManage = ['admin', 'faculty'].includes(user?.role)

  const [tab, setTab] = useState('schedules')
  const [exams, setExams] = useState([])
  const [results, setResults] = useState([])
  const [subjects, setSubjects] = useState([])
  const [semesters, setSemesters] = useState([])
  const [students, setStudents] = useState([])
  const [analytics, setAnalytics] = useState({ subject_performance: [], grade_distribution: [] })
  const [sheet, setSheet] = useState(null)
  const [selectedStudentId, setSelectedStudentId] = useState('')

  const [examModal, setExamModal] = useState(false)
  const [examForm, setExamForm] = useState({
    title: '', exam_type: 'midterm', semester: '', subject: '', exam_date: '', start_time: '10:00', max_marks: 100, pass_marks: 40, is_published: false,
  })

  const [marksModalExam, setMarksModalExam] = useState(null)
  const [marksEntries, setMarksEntries] = useState({})

  const loadData = useCallback(async () => {
    try {
      const [eRes, rRes, aRes] = await Promise.all([
        api.get('/exams/', { params: { page_size: 50 } }),
        api.get('/results/', { params: { page_size: 100 } }),
        api.get('/results/analytics/'),
      ])
      setExams(eRes.data.results || eRes.data || [])
      setResults(rRes.data.results || rRes.data || [])
      setAnalytics(aRes.data)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [showToast])

  useEffect(() => { loadData() }, [loadData])
  useEffect(() => {
    Promise.all([
      api.get('/subjects/', { params: { page_size: 100 } }),
      api.get('/semesters/'),
      api.get('/students/', { params: { page_size: 100 } }),
    ]).then(([sub, sem, st]) => {
      setSubjects(sub.data.results || sub.data || [])
      setSemesters(sem.data || [])
      const stList = st.data.results || st.data || []
      setStudents(stList)
      if (stList[0]) setSelectedStudentId(String(stList[0].id))
    }).catch(() => {})
  }, [])

  const loadSheet = useCallback(async (sid) => {
    if (!sid && user?.role !== 'student') return
    try {
      const { data } = await api.get('/results/result-sheet/', { params: sid ? { student: sid } : {} })
      setSheet(data)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [user, showToast])

  useEffect(() => {
    if (tab === 'sheet') loadSheet(user?.role === 'student' ? undefined : selectedStudentId)
  }, [tab, selectedStudentId, user, loadSheet])

  const createExam = async (e) => {
    e.preventDefault()
    try {
      await api.post('/exams/', examForm)
      showToast('Exam scheduled successfully.')
      setExamModal(false)
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const togglePublish = async (exam) => {
    try {
      await api.patch(`/exams/${exam.id}/`, { is_published: !exam.is_published })
      showToast(exam.is_published ? 'Exam unpublished.' : 'Exam results published!')
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const saveBulkMarks = async (e) => {
    e.preventDefault()
    const entries = Object.entries(marksEntries)
      .filter(([, v]) => v !== '' && v !== null)
      .map(([student, marks_obtained]) => ({ student: Number(student), marks_obtained }))
    try {
      const { data } = await api.post('/results/bulk-enter/', { exam: marksModalExam.id, entries })
      showToast(data.message)
      setMarksModalExam(null)
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const downloadPdf = async () => {
    try {
      const sid = user?.role === 'student' ? user.student_id : selectedStudentId
      await downloadProtectedFile(`/results/result-sheet/?student=${sid}&format=pdf`, `result_sheet_${sid}.pdf`)
      showToast('Result sheet PDF downloaded.')
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to download PDF.'), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Examinations & Results"
        subtitle="Exam scheduling, marks entry, automatic GPA calculation, result sheets, and analytics."
        actions={canManage && (
          <button onClick={() => { setExamForm({ ...examForm, semester: semesters[0]?.id || '', subject: subjects[0]?.id || '' }); setExamModal(true) }} className="erp-btn-primary">
            <Plus className="h-4 w-4" /> Schedule Exam
          </button>
        )}
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {[['schedules', 'Exam Schedules'], ['results', 'All Results'], ['sheet', 'Result Sheet & GPA'], ['analytics', 'Performance Analytics']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={tab === k ? 'erp-btn-primary' : 'erp-btn-secondary'}>{l}</button>
        ))}
      </div>

      {tab === 'schedules' && (
        <DataTable
          data={exams}
          columns={[
            { key: 'title', header: 'Exam Title', render: (r) => <span className="font-bold">{r.title}</span> },
            { key: 'subject', header: 'Subject', render: (r) => `${r.subject_code} — ${r.subject_name}` },
            { key: 'exam_type', header: 'Type', render: (r) => <Badge variant="blue">{r.exam_type}</Badge> },
            { key: 'exam_date', header: 'Date & Time', render: (r) => `${r.exam_date} • ${r.start_time?.slice(0, 5)}` },
            { key: 'max_marks', header: 'Max/Pass', render: (r) => `${r.max_marks} / ${r.pass_marks}` },
            { key: 'is_published', header: 'Status', render: (r) => <Badge variant={r.is_published ? 'green' : 'amber'}>{r.is_published ? 'Published' : 'Draft'}</Badge> },
            ...(canManage ? [{
              key: 'actions', header: 'Actions', className: 'text-right', cellClassName: 'text-right',
              render: (r) => (
                <div className="inline-flex gap-1.5">
                  <button onClick={() => { setMarksModalExam(r); setMarksEntries({}) }} className="erp-btn-secondary px-2.5 py-1 text-xs">Enter Marks</button>
                  <button onClick={() => togglePublish(r)} className="erp-btn-secondary px-2.5 py-1 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {r.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                </div>
              ),
            }] : []),
          ]}
        />
      )}

      {tab === 'results' && (
        <DataTable
          data={results}
          columns={[
            { key: 'student_roll', header: 'Roll No.', render: (r) => <span className="font-mono text-xs font-semibold">{r.student_roll}</span> },
            { key: 'student_name', header: 'Student', render: (r) => <span className="font-bold">{r.student_name}</span> },
            { key: 'subject_code', header: 'Subject', render: (r) => `${r.subject_code} — ${r.subject_name}` },
            { key: 'exam_title', header: 'Exam' },
            { key: 'marks_obtained', header: 'Marks', render: (r) => <strong>{r.marks_obtained} / {r.max_marks}</strong> },
            { key: 'grade', header: 'Grade', render: (r) => <Badge variant={statusVariant(r.grade)}>{r.grade} ({r.grade_point})</Badge> },
          ]}
        />
      )}

      {tab === 'sheet' && (
        <div className="erp-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            {user?.role !== 'student' ? (
              <select className="erp-input w-auto" value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}>
                {students.map((s) => <option key={s.id} value={s.id}>{s.roll_number} — {s.full_name}</option>)}
              </select>
            ) : <div />}
            <button onClick={downloadPdf} className="erp-btn-primary">
              <Download className="h-4 w-4" /> Download Result Sheet PDF
            </button>
          </div>
          {sheet && (
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 p-4 rounded-xl bg-brand-50/70 dark:bg-slate-800">
                <div><p className="text-xs text-slate-500">Student</p><p className="font-extrabold">{sheet.student?.full_name}</p><p className="text-xs font-mono text-brand-600">{sheet.student?.roll_number}</p></div>
                <div><p className="text-xs text-slate-500">Program</p><p className="font-bold">{sheet.student?.course_name}</p><p className="text-xs text-slate-500">{sheet.student?.semester_label}</p></div>
                <div className="sm:text-right"><p className="text-xs text-slate-500">Cumulative GPA</p><p className="text-3xl font-extrabold text-brand-700 dark:text-brand-400">{sheet.gpa}</p></div>
              </div>
              <DataTable
                data={sheet.results || []}
                columns={[
                  { key: 'subject_code', header: 'Code' },
                  { key: 'subject_name', header: 'Subject' },
                  { key: 'exam_title', header: 'Exam' },
                  { key: 'marks_obtained', header: 'Marks', render: (r) => `${r.marks_obtained} / ${r.max_marks}` },
                  { key: 'grade', header: 'Grade', render: (r) => <Badge variant={statusVariant(r.grade)}>{r.grade}</Badge> },
                  { key: 'grade_point', header: 'Grade Point' },
                ]}
              />
            </div>
          )}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="erp-card p-5">
            <h3 className="font-bold mb-4">Average Marks by Subject</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.subject_performance || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                  <XAxis dataKey="subject" stroke="#94a3b8" />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" />
                  <Tooltip />
                  <Bar dataKey="avg_marks" name="Avg Marks" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="erp-card p-5">
            <h3 className="font-bold mb-4">Grade Distribution</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.grade_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                  <XAxis dataKey="grade" stroke="#94a3b8" />
                  <YAxis allowDecimals={false} stroke="#94a3b8" />
                  <Tooltip />
                  <Bar dataKey="count" name="Students" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Exam Modal */}
      <Modal open={examModal} onClose={() => setExamModal(false)} title="Schedule New Exam">
        <form onSubmit={createExam} className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><label className="erp-label">Exam Title *</label><input className="erp-input" required value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} /></div>
          <div><label className="erp-label">Semester *</label><select className="erp-input" required value={examForm.semester} onChange={(e) => setExamForm({ ...examForm, semester: e.target.value })}>{semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label}</option>)}</select></div>
          <div><label className="erp-label">Subject *</label><select className="erp-input" required value={examForm.subject} onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}</select></div>
          <div><label className="erp-label">Type</label><select className="erp-input" value={examForm.exam_type} onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })}><option value="midterm">Mid-Term</option><option value="final">Final</option><option value="quiz">Quiz</option><option value="practical">Practical</option></select></div>
          <div><label className="erp-label">Date *</label><input type="date" className="erp-input" required value={examForm.exam_date} onChange={(e) => setExamForm({ ...examForm, exam_date: e.target.value })} /></div>
          <div><label className="erp-label">Start Time</label><input type="time" className="erp-input" value={examForm.start_time} onChange={(e) => setExamForm({ ...examForm, start_time: e.target.value })} /></div>
          <div><label className="erp-label">Max Marks</label><input type="number" className="erp-input" value={examForm.max_marks} onChange={(e) => setExamForm({ ...examForm, max_marks: e.target.value })} /></div>
          <div className="col-span-2 flex justify-end gap-2"><button type="button" className="erp-btn-secondary" onClick={() => setExamModal(false)}>Cancel</button><button type="submit" className="erp-btn-primary">Schedule</button></div>
        </form>
      </Modal>

      {/* Bulk Marks Entry Modal */}
      <Modal open={!!marksModalExam} onClose={() => setMarksModalExam(null)} title={`Enter Marks — ${marksModalExam?.title || ''} (${marksModalExam?.subject_code || ''})`}>
        {marksModalExam && (
          <form onSubmit={saveBulkMarks} className="space-y-3">
            <p className="text-xs text-slate-500">Maximum Marks: {marksModalExam.max_marks} • Grades and grade points are auto-calculated.</p>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {students.filter((s) => s.semester === marksModalExam.semester).map((st) => (
                <div key={st.id} className="flex items-center justify-between py-2.5 gap-3">
                  <div>
                    <p className="text-sm font-bold">{st.full_name}</p>
                    <p className="text-xs font-mono text-slate-500">{st.roll_number}</p>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={marksModalExam.max_marks}
                    step="0.5"
                    placeholder="Marks"
                    className="erp-input w-28 text-right"
                    value={marksEntries[st.id] ?? ''}
                    onChange={(e) => setMarksEntries({ ...marksEntries, [st.id]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button type="button" className="erp-btn-secondary" onClick={() => setMarksModalExam(null)}>Cancel</button>
              <button type="submit" className="erp-btn-primary">Save Marks</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
