import { useCallback, useEffect, useState } from 'react'
import { Bell, CreditCard, Download, Plus, IndianRupee } from 'lucide-react'
import api, { downloadProtectedFile, extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import Badge, { statusVariant } from '../components/ui/Badge'

export default function FeesPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const isAdmin = user?.role === 'admin'

  const [tab, setTab] = useState('invoices')
  const [summary, setSummary] = useState({})
  const [invoices, setInvoices] = useState([])
  const [payments, setPayments] = useState([])
  const [structures, setStructures] = useState([])
  const [courses, setCourses] = useState([])
  const [semesters, setSemesters] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [payInvoice, setPayInvoice] = useState(null)
  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'upi', transaction_ref: '' })
  const [structModal, setStructModal] = useState(false)
  const [structForm, setStructForm] = useState({
    course: '', semester: '', title: '', tuition_fee: 45000, lab_fee: 5000, library_fee: 1500, exam_fee: 2500, misc_fee: 1000, due_date: '',
  })

  const loadData = useCallback(async () => {
    try {
      const [sumRes, invRes, payRes, stRes] = await Promise.all([
        api.get('/fee-invoices/summary/'),
        api.get('/fee-invoices/', { params: { search, status: statusFilter || undefined, page_size: 50 } }),
        api.get('/fee-payments/', { params: { page_size: 50 } }),
        api.get('/fee-structures/', { params: { page_size: 50 } }),
      ])
      setSummary(sumRes.data)
      setInvoices(invRes.data.results || invRes.data || [])
      setPayments(payRes.data.results || payRes.data || [])
      setStructures(stRes.data.results || stRes.data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [search, statusFilter, showToast])

  useEffect(() => { loadData() }, [loadData])
  useEffect(() => {
    Promise.all([api.get('/courses/'), api.get('/semesters/')]).then(([c, s]) => {
      setCourses(c.data || [])
      setSemesters(s.data || [])
    }).catch(() => {})
  }, [])

  const recordPayment = async (e) => {
    e.preventDefault()
    try {
      await api.post('/fee-payments/', { ...payForm, invoice: payInvoice.id })
      showToast('Payment recorded and receipt generated!')
      setPayInvoice(null)
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const sendReminders = async () => {
    try {
      const { data } = await api.post('/fee-invoices/send-reminders/')
      showToast(data.message)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const createStructure = async (e) => {
    e.preventDefault()
    try {
      await api.post('/fee-structures/', structForm)
      showToast('Fee structure created.')
      setStructModal(false)
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const generateInvoices = async (fsId) => {
    try {
      const { data } = await api.post(`/fee-structures/${fsId}/generate-invoices/`)
      showToast(data.message)
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const downloadReceipt = async (payment) => {
    try {
      await downloadProtectedFile(`/fee-payments/${payment.id}/receipt/`, `receipt_${payment.receipt_number}.pdf`)
      showToast('Fee receipt downloaded.')
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to download receipt.'), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Fee Management"
        subtitle="Fee structures, student invoices, payments, downloadable PDF receipts, and due-date reminders."
        actions={isAdmin && (
          <>
            <button onClick={sendReminders} className="erp-btn-secondary"><Bell className="h-4 w-4 text-amber-500" /> Send Reminders</button>
            <button onClick={() => { setStructForm({ ...structForm, course: courses[0]?.id || '', semester: semesters[0]?.id || '' }); setStructModal(true) }} className="erp-btn-primary"><Plus className="h-4 w-4" /> Fee Structure</button>
          </>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Billed" value={`₹${(summary.total_billed || 0).toLocaleString('en-IN')}`} icon={IndianRupee} color="blue" />
        <StatCard title="Collected" value={`₹${(summary.total_collected || 0).toLocaleString('en-IN')}`} subtitle={`${summary.paid_count || 0} paid`} icon={CreditCard} color="green" />
        <StatCard title="Pending Dues" value={`₹${(summary.total_pending || 0).toLocaleString('en-IN')}`} subtitle={`${summary.pending_count || 0} pending`} icon={IndianRupee} color="amber" />
        <StatCard title="Overdue Invoices" value={summary.overdue_count || 0} icon={Bell} color={summary.overdue_count > 0 ? 'red' : 'green'} />
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {[['invoices', 'Invoices'], ['payments', 'Payment Records & Receipts'], ['structures', 'Fee Structures']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={tab === k ? 'erp-btn-primary' : 'erp-btn-secondary'}>{l}</button>
        ))}
      </div>

      {tab === 'invoices' && (
        <DataTable
          data={invoices}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search invoice or roll no..."
          filters={
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="erp-input py-2 w-auto">
              <option value="">All Status</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="pending">Pending</option>
              <option value="overdue">Overdue</option>
            </select>
          }
          columns={[
            { key: 'invoice_number', header: 'Invoice #', render: (r) => <span className="font-mono text-xs font-semibold">{r.invoice_number}</span> },
            { key: 'student_name', header: 'Student', render: (r) => <div><p className="font-bold">{r.student_name}</p><p className="text-xs text-slate-500">{r.student_roll}</p></div> },
            { key: 'fee_title', header: 'Fee Title' },
            { key: 'total_amount', header: 'Total', render: (r) => `₹${Number(r.total_amount).toLocaleString('en-IN')}` },
            { key: 'paid_amount', header: 'Paid', render: (r) => `₹${Number(r.paid_amount).toLocaleString('en-IN')}` },
            { key: 'balance_amount', header: 'Balance', render: (r) => <strong className={Number(r.balance_amount) > 0 ? 'text-rose-600' : 'text-emerald-600'}>₹{Number(r.balance_amount).toLocaleString('en-IN')}</strong> },
            { key: 'due_date', header: 'Due Date' },
            { key: 'status', header: 'Status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
            ...(isAdmin ? [{
              key: 'actions', header: '', className: 'text-right', cellClassName: 'text-right',
              render: (r) => Number(r.balance_amount) > 0 ? (
                <button onClick={() => { setPayInvoice(r); setPayForm({ amount: r.balance_amount, payment_method: 'upi', transaction_ref: '' }) }} className="erp-btn-primary px-3 py-1.5 text-xs">
                  Record Payment
                </button>
              ) : null,
            }] : []),
          ]}
        />
      )}

      {tab === 'payments' && (
        <DataTable
          data={payments}
          columns={[
            { key: 'receipt_number', header: 'Receipt #', render: (r) => <span className="font-mono text-xs font-semibold">{r.receipt_number}</span> },
            { key: 'student_name', header: 'Student', render: (r) => `${r.student_name} (${r.student_roll})` },
            { key: 'amount', header: 'Amount', render: (r) => <strong>₹{Number(r.amount).toLocaleString('en-IN')}</strong> },
            { key: 'payment_method', header: 'Method', render: (r) => <Badge variant="blue">{r.payment_method}</Badge> },
            { key: 'payment_date', header: 'Date' },
            { key: 'transaction_ref', header: 'Ref #' },
            {
              key: 'receipt', header: 'Receipt', className: 'text-right', cellClassName: 'text-right',
              render: (r) => (
                <button onClick={() => downloadReceipt(r)} className="erp-btn-secondary px-2.5 py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              ),
            },
          ]}
        />
      )}

      {tab === 'structures' && (
        <DataTable
          data={structures}
          columns={[
            { key: 'title', header: 'Title', render: (r) => <span className="font-bold">{r.title}</span> },
            { key: 'course_code', header: 'Course' },
            { key: 'semester_label', header: 'Semester' },
            { key: 'tuition_fee', header: 'Tuition', render: (r) => `₹${Number(r.tuition_fee).toLocaleString('en-IN')}` },
            { key: 'total_fee', header: 'Total Fee', render: (r) => <strong>₹{Number(r.total_fee).toLocaleString('en-IN')}</strong> },
            { key: 'due_date', header: 'Due Date' },
            ...(isAdmin ? [{
              key: 'actions', header: '', className: 'text-right', cellClassName: 'text-right',
              render: (r) => <button onClick={() => generateInvoices(r.id)} className="erp-btn-secondary px-3 py-1.5 text-xs">Generate Invoices</button>,
            }] : []),
          ]}
        />
      )}

      <Modal open={!!payInvoice} onClose={() => setPayInvoice(null)} title={`Record Payment — ${payInvoice?.invoice_number || ''}`} maxWidth="max-w-md">
        {payInvoice && (
          <form onSubmit={recordPayment} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm">
              <p className="font-bold">{payInvoice.student_name}</p>
              <p className="text-xs text-slate-500">Pending Balance: ₹{Number(payInvoice.balance_amount).toLocaleString('en-IN')}</p>
            </div>
            <div><label className="erp-label">Amount (INR) *</label><input type="number" step="0.01" required max={payInvoice.balance_amount} className="erp-input" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></div>
            <div><label className="erp-label">Payment Method</label><select className="erp-input" value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="cash">Cash</option><option value="online">Online Portal</option></select></div>
            <div><label className="erp-label">Transaction Reference</label><input className="erp-input" value={payForm.transaction_ref} onChange={(e) => setPayForm({ ...payForm, transaction_ref: e.target.value })} placeholder="Optional ref ID" /></div>
            <button type="submit" className="erp-btn-primary w-full">Save Payment & Issue Receipt</button>
          </form>
        )}
      </Modal>

      <Modal open={structModal} onClose={() => setStructModal(false)} title="Create Fee Structure">
        <form onSubmit={createStructure} className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className="erp-label">Title *</label><input className="erp-input" required value={structForm.title} onChange={(e) => setStructForm({ ...structForm, title: e.target.value })} /></div>
          <div><label className="erp-label">Course</label><select className="erp-input" value={structForm.course} onChange={(e) => setStructForm({ ...structForm, course: e.target.value })}>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="erp-label">Semester</label><select className="erp-input" value={structForm.semester} onChange={(e) => setStructForm({ ...structForm, semester: e.target.value })}>{semesters.map((s) => <option key={s.id} value={s.id}>{s.course_code} — {s.label}</option>)}</select></div>
          <div><label className="erp-label">Tuition Fee</label><input type="number" className="erp-input" value={structForm.tuition_fee} onChange={(e) => setStructForm({ ...structForm, tuition_fee: e.target.value })} /></div>
          <div><label className="erp-label">Lab Fee</label><input type="number" className="erp-input" value={structForm.lab_fee} onChange={(e) => setStructForm({ ...structForm, lab_fee: e.target.value })} /></div>
          <div><label className="erp-label">Library Fee</label><input type="number" className="erp-input" value={structForm.library_fee} onChange={(e) => setStructForm({ ...structForm, library_fee: e.target.value })} /></div>
          <div><label className="erp-label">Exam Fee</label><input type="number" className="erp-input" value={structForm.exam_fee} onChange={(e) => setStructForm({ ...structForm, exam_fee: e.target.value })} /></div>
          <div><label className="erp-label">Misc Fee</label><input type="number" className="erp-input" value={structForm.misc_fee} onChange={(e) => setStructForm({ ...structForm, misc_fee: e.target.value })} /></div>
          <div><label className="erp-label">Due Date *</label><input type="date" className="erp-input" required value={structForm.due_date} onChange={(e) => setStructForm({ ...structForm, due_date: e.target.value })} /></div>
          <div className="col-span-2"><button type="submit" className="erp-btn-primary w-full">Create Fee Structure</button></div>
        </form>
      </Modal>
    </div>
  )
}
