import { useCallback, useEffect, useState } from 'react'
import { BookOpen, Plus, RotateCcw } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import Badge, { statusVariant } from '../components/ui/Badge'

export default function LibraryPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const isAdmin = user?.role === 'admin'

  const [tab, setTab] = useState('catalog')
  const [books, setBooks] = useState([])
  const [issues, setIssues] = useState([])
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')

  const [bookModal, setBookModal] = useState(false)
  const [bookForm, setBookForm] = useState({
    isbn: '', title: '', author: '', publisher: '', category: 'Computer Science', publication_year: 2024, shelf_location: 'A-10', total_copies: 5, available_copies: 5,
  })
  const [issueModal, setIssueModal] = useState(false)
  const [issueForm, setIssueForm] = useState({ book: '', borrower: '', due_date: '' })

  const load = useCallback(async () => {
    try {
      const [bRes, iRes] = await Promise.all([
        api.get('/books/', { params: { search, page_size: 100 } }),
        api.get('/book-issues/', { params: { page_size: 100 } }),
      ])
      setBooks(bRes.data.results || bRes.data || [])
      setIssues(iRes.data.results || iRes.data || [])
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }, [search, showToast])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (isAdmin) {
      api.get('/users/').then((r) => setUsers(r.data || [])).catch(() => {})
    }
  }, [isAdmin])

  const addBook = async (e) => {
    e.preventDefault()
    try {
      await api.post('/books/', { ...bookForm, available_copies: bookForm.total_copies })
      showToast('Book added to catalog.')
      setBookModal(false)
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const issueBook = async (e) => {
    e.preventDefault()
    try {
      await api.post('/book-issues/', issueForm)
      showToast('Book issued successfully.')
      setIssueModal(false)
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const returnBook = async (issueId) => {
    try {
      const { data } = await api.post(`/book-issues/${issueId}/return/`)
      showToast(`Book returned. Fine: ₹${data.fine_amount || 0}`)
      load()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Library Management"
        subtitle="Book inventory, circulation tracking, due dates, and overdue fine management."
        actions={isAdmin && (
          <>
            <button onClick={() => { setIssueForm({ book: books.find((b) => b.available_copies > 0)?.id || '', borrower: users[0]?.id || '', due_date: '' }); setIssueModal(true) }} className="erp-btn-secondary">
              <BookOpen className="h-4 w-4" /> Issue Book
            </button>
            <button onClick={() => setBookModal(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Add Book
            </button>
          </>
        )}
      />

      <div className="flex gap-2 mb-5">
        <button onClick={() => setTab('catalog')} className={tab === 'catalog' ? 'erp-btn-primary' : 'erp-btn-secondary'}>Book Catalog ({books.length})</button>
        <button onClick={() => setTab('issues')} className={tab === 'issues' ? 'erp-btn-primary' : 'erp-btn-secondary'}>Issued & Overdue ({issues.length})</button>
      </div>

      {tab === 'catalog' && (
        <DataTable
          data={books}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search title, author, ISBN, category..."
          columns={[
            { key: 'title', header: 'Book', render: (r) => <div><p className="font-bold">{r.title}</p><p className="text-xs text-slate-500">{r.author}</p></div> },
            { key: 'isbn', header: 'ISBN', render: (r) => <span className="font-mono text-xs">{r.isbn}</span> },
            { key: 'category', header: 'Category', render: (r) => <Badge variant="blue">{r.category}</Badge> },
            { key: 'shelf_location', header: 'Shelf' },
            {
              key: 'availability', header: 'Availability',
              render: (r) => <Badge variant={r.available_copies > 0 ? 'green' : 'red'}>{r.available_copies} / {r.total_copies} available</Badge>,
            },
          ]}
        />
      )}

      {tab === 'issues' && (
        <DataTable
          data={issues}
          columns={[
            { key: 'book_title', header: 'Book', render: (r) => <span className="font-bold">{r.book_title}</span> },
            { key: 'borrower_name', header: 'Borrower', render: (r) => <div><p className="font-medium">{r.borrower_name}</p><p className="text-xs capitalize text-slate-500">{r.borrower_role}</p></div> },
            { key: 'issue_date', header: 'Issued' },
            { key: 'due_date', header: 'Due Date' },
            { key: 'fine_amount', header: 'Fine', render: (r) => `₹${Number(r.fine_amount || 0).toFixed(2)}` },
            { key: 'status', header: 'Status', render: (r) => <Badge variant={statusVariant(r.is_overdue ? 'overdue' : r.status)}>{r.is_overdue ? 'overdue' : r.status}</Badge> },
            ...(isAdmin ? [{
              key: 'actions', header: '', className: 'text-right', cellClassName: 'text-right',
              render: (r) => r.status !== 'returned' ? (
                <button onClick={() => returnBook(r.id)} className="erp-btn-secondary px-2.5 py-1.5 text-xs">
                  <RotateCcw className="h-3.5 w-3.5" /> Return
                </button>
              ) : null,
            }] : []),
          ]}
        />
      )}

      <Modal open={bookModal} onClose={() => setBookModal(false)} title="Add Book to Catalog">
        <form onSubmit={addBook} className="grid grid-cols-2 gap-3">
          <div><label className="erp-label">ISBN *</label><input className="erp-input" required value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} /></div>
          <div><label className="erp-label">Title *</label><input className="erp-input" required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} /></div>
          <div><label className="erp-label">Author *</label><input className="erp-input" required value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} /></div>
          <div><label className="erp-label">Category</label><input className="erp-input" value={bookForm.category} onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })} /></div>
          <div><label className="erp-label">Publisher</label><input className="erp-input" value={bookForm.publisher} onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })} /></div>
          <div><label className="erp-label">Shelf</label><input className="erp-input" value={bookForm.shelf_location} onChange={(e) => setBookForm({ ...bookForm, shelf_location: e.target.value })} /></div>
          <div><label className="erp-label">Year</label><input type="number" className="erp-input" value={bookForm.publication_year} onChange={(e) => setBookForm({ ...bookForm, publication_year: e.target.value })} /></div>
          <div><label className="erp-label">Total Copies</label><input type="number" min="1" className="erp-input" value={bookForm.total_copies} onChange={(e) => setBookForm({ ...bookForm, total_copies: Number(e.target.value) })} /></div>
          <div className="col-span-2"><button type="submit" className="erp-btn-primary w-full">Save Book</button></div>
        </form>
      </Modal>

      <Modal open={issueModal} onClose={() => setIssueModal(false)} title="Issue Book" maxWidth="max-w-md">
        <form onSubmit={issueBook} className="space-y-4">
          <div><label className="erp-label">Book *</label><select className="erp-input" required value={issueForm.book} onChange={(e) => setIssueForm({ ...issueForm, book: e.target.value })}>{books.filter((b) => b.available_copies > 0).map((b) => <option key={b.id} value={b.id}>{b.title} ({b.available_copies} left)</option>)}</select></div>
          <div><label className="erp-label">Borrower *</label><select className="erp-input" required value={issueForm.borrower} onChange={(e) => setIssueForm({ ...issueForm, borrower: e.target.value })}>{users.map((u) => <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>)}</select></div>
          <div><label className="erp-label">Due Date (optional — default 14 days)</label><input type="date" className="erp-input" value={issueForm.due_date} onChange={(e) => setIssueForm({ ...issueForm, due_date: e.target.value })} /></div>
          <button type="submit" className="erp-btn-primary w-full">Issue Book</button>
        </form>
      </Modal>
    </div>
  )
}
