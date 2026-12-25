import { useState } from 'react'
import { KeyRound, Save, UserCircle2 } from 'lucide-react'
import api, { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import Badge from '../components/ui/Badge'

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth()
  const { showToast } = useToast()
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
  })
  const [pwd, setPwd] = useState({ old_password: '', new_password: '', confirm: '' })
  const [saving, setSaving] = useState(false)

  const saveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.patch('/auth/me/', form)
      await refreshProfile()
      showToast('Profile updated successfully.')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async (e) => {
    e.preventDefault()
    if (pwd.new_password !== pwd.confirm) {
      showToast('New passwords do not match.', 'error')
      return
    }
    try {
      await api.post('/auth/change-password/', { old_password: pwd.old_password, new_password: pwd.new_password })
      setPwd({ old_password: '', new_password: '', confirm: '' })
      showToast('Password changed successfully.')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  return (
    <div className="max-w-4xl">
      <PageHeader title="My Profile" subtitle="Manage your personal information and security settings." />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="erp-card p-6 text-center">
          <div className="mx-auto h-20 w-20 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white font-extrabold text-2xl flex items-center justify-center">
            {user?.first_name?.[0] || user?.username?.[0]?.toUpperCase()}
          </div>
          <h3 className="mt-4 text-lg font-extrabold">{user?.full_name}</h3>
          <p className="text-xs text-slate-500 mb-2">@{user?.username}</p>
          <Badge variant="blue">{user?.role}</Badge>
          {user?.department_name && <p className="text-xs text-slate-500 mt-3">{user.department_name}</p>}
          {user?.roll_number && <p className="text-xs font-mono font-semibold mt-1">{user.roll_number}</p>}
          {user?.employee_id && <p className="text-xs font-mono font-semibold mt-1">{user.employee_id}</p>}
        </div>

        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={saveProfile} className="erp-card p-6 space-y-4">
            <h3 className="font-bold flex items-center gap-2"><UserCircle2 className="h-5 w-5 text-brand-600" /> Personal Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="erp-label">First Name</label><input className="erp-input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
              <div><label className="erp-label">Last Name</label><input className="erp-input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
              <div><label className="erp-label">Email</label><input type="email" className="erp-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><label className="erp-label">Phone</label><input className="erp-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="erp-label">Address</label><textarea rows={2} className="erp-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="erp-btn-primary"><Save className="h-4 w-4" /> Save Changes</button>
            </div>
          </form>

          <form onSubmit={changePassword} className="erp-card p-6 space-y-4">
            <h3 className="font-bold flex items-center gap-2"><KeyRound className="h-5 w-5 text-brand-600" /> Change Password</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className="erp-label">Current Password</label><input type="password" className="erp-input" required value={pwd.old_password} onChange={(e) => setPwd({ ...pwd, old_password: e.target.value })} /></div>
              <div><label className="erp-label">New Password</label><input type="password" className="erp-input" required minLength={6} value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} /></div>
              <div><label className="erp-label">Confirm Password</label><input type="password" className="erp-input" required minLength={6} value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} /></div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="erp-btn-secondary">Update Password</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
