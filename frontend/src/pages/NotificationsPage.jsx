import { useCallback, useEffect, useState } from 'react'
import { Bell, CheckCheck, Plus, MailOpen } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import Modal from '../components/ui/Modal'
import Badge, { statusVariant } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'

export default function NotificationsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const canSend = ['admin', 'faculty'].includes(user?.role)

  const [items, setItems] = useState([])
  const [category, setCategory] = useState('')
  const [composeOpen, setComposeOpen] = useState(false)
  const [form, setForm] = useState({ title: '', message: '', category: 'announcement', priority: 'normal', target_role: 'all' })

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications/', { params: { category: category || undefined, page_size: 50 } })
      setItems(data.results || data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [category, showToast])

  useEffect(() => { load() }, [load])

  const markRead = async (id) => {
    try {
      await api.post(`/notifications/${id}/mark-read/`)
      load()
    } catch {}
  }

  const markAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read/')
      showToast('All notifications marked as read.')
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const sendNotification = async (e) => {
    e.preventDefault()
    try {
      await api.post('/notifications/', form)
      showToast('Announcement sent!')
      setComposeOpen(false)
      setForm({ title: '', message: '', category: 'announcement', priority: 'normal', target_role: 'all' })
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Notifications & Announcements"
        subtitle="Exam reminders, attendance shortage alerts, assignment deadlines, fee dues, and campus news."
        actions={
          <>
            <button onClick={markAllRead} className="erp-btn-secondary"><CheckCheck className="h-4 w-4" /> Mark All Read</button>
            {canSend && <button onClick={() => setComposeOpen(true)} className="erp-btn-primary"><Plus className="h-4 w-4" /> Broadcast</button>}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {[['', 'All'], ['announcement', 'Announcements'], ['exam', 'Exams'], ['attendance', 'Attendance'], ['assignment', 'Assignments'], ['fee', 'Fees'], ['library', 'Library']].map(([k, l]) => (
          <button key={k || 'all'} onClick={() => setCategory(k)} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${category === k ? 'bg-brand-600 text-white border-brand-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="erp-card"><EmptyState icon={Bell} title="You're all caught up!" description="No notifications in this category." /></div>
        ) : items.map((n) => (
          <div
            key={n.id}
            className={`erp-card p-5 flex items-start justify-between gap-4 transition ${
              !n.is_read ? 'border-l-4 border-l-brand-600 bg-brand-50/30 dark:bg-brand-950/20' : ''
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">{n.category}</Badge>
                <Badge variant={statusVariant(n.priority)}>{n.priority}</Badge>
                <span className="text-xs text-slate-400">To: {n.target_role}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{n.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
              <p className="text-[11px] text-slate-400">From {n.sender_name} • {n.created_at}</p>
            </div>
            {!n.is_read && (
              <button onClick={() => markRead(n.id)} title="Mark as read" className="erp-btn-secondary px-2.5 py-1.5 text-xs shrink-0">
                <MailOpen className="h-3.5 w-3.5" /> Read
              </button>
            )}
          </div>
        ))}
      </div>

      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Send Announcement / Notification" maxWidth="max-w-lg">
        <form onSubmit={sendNotification} className="space-y-4">
          <div><label className="erp-label">Title *</label><input className="erp-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><label className="erp-label">Message *</label><textarea rows={4} className="erp-input" required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="erp-label">Category</label><select className="erp-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="announcement">Announcement</option><option value="exam">Exam</option><option value="attendance">Attendance</option><option value="assignment">Assignment</option><option value="fee">Fee</option><option value="library">Library</option></select></div>
            <div><label className="erp-label">Priority</label><select className="erp-input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option><option value="low">Low</option></select></div>
            <div><label className="erp-label">Audience</label><select className="erp-input" value={form.target_role} onChange={(e) => setForm({ ...form, target_role: e.target.value })}><option value="all">All Users</option><option value="student">Students</option><option value="faculty">Faculty</option><option value="parent">Parents</option></select></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="erp-btn-secondary" onClick={() => setComposeOpen(false)}>Cancel</button>
            <button type="submit" className="erp-btn-primary">Send Now</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
