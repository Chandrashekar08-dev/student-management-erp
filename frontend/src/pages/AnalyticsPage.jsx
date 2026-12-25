import { useEffect, useState } from 'react'
import { AlertTriangle, BrainCircuit, CheckCircle2, TrendingUp } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts'
import api, { extractErrorMessage } from '../api/client'
import { useToast } from '../components/ui/Toast'
import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import DataTable from '../components/ui/DataTable'
import Badge, { statusVariant } from '../components/ui/Badge'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const RISK_COLORS = { high: '#ef4444', medium: '#f59e0b', low: '#10b981' }

export default function AnalyticsPage() {
  const { showToast } = useToast()
  const [data, setData] = useState(null)
  const [riskFilter, setRiskFilter] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/smart-analytics/')
      .then((res) => setData(res.data))
      .catch((err) => showToast(extractErrorMessage(err), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  if (loading) return <LoadingSpinner label="Running predictive performance model..." />
  if (!data) return null

  const { summary, risk_distribution, department_summary, students } = data
  const filtered = riskFilter ? students.filter((s) => s.risk_level === riskFilter) : students

  return (
    <div>
      <PageHeader
        title="Smart Academic Analytics"
        subtitle="Predictive performance modeling using historical exam scores, attendance trends, and assignment timeliness."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard title="Students Analyzed" value={summary.total_analyzed} icon={BrainCircuit} color="blue" />
        <StatCard title="Predicted Avg Score" value={`${summary.avg_predicted_score}%`} subtitle="Weighted model output" icon={TrendingUp} color="indigo" />
        <StatCard title="Needs Support (High Risk)" value={summary.high_risk_count} subtitle={`${summary.medium_risk_count} to monitor`} icon={AlertTriangle} color="red" />
        <StatCard title="On Track" value={summary.low_risk_count} subtitle={`Avg att: ${summary.avg_attendance_pct}%`} icon={CheckCircle2} color="green" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Risk Pie */}
        <div className="erp-card p-5">
          <h3 className="font-bold mb-4">Academic Risk Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={risk_distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={84} paddingAngle={4}>
                  {risk_distribution.map((e) => <Cell key={e.key} fill={RISK_COLORS[e.key]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Dept Comparison */}
        <div className="erp-card p-5">
          <h3 className="font-bold mb-4">Department Predicted Score vs Attendance</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={department_summary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                <XAxis dataKey="department" stroke="#94a3b8" />
                <YAxis domain={[0, 100]} stroke="#94a3b8" />
                <Tooltip />
                <Legend />
                <Bar dataKey="avg_predicted_score" name="Predicted Score %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avg_attendance" name="Attendance %" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scatter Correlation */}
        <div className="erp-card p-5">
          <h3 className="font-bold mb-4">Attendance vs Predicted Score</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                <XAxis type="number" dataKey="attendance_pct" name="Attendance" unit="%" domain={[0, 100]} stroke="#94a3b8" />
                <YAxis type="number" dataKey="predicted_score" name="Predicted" unit="%" domain={[0, 100]} stroke="#94a3b8" />
                <ZAxis range={[60, 120]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter name="Students" data={students} fill="#2563eb" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Early Warning & Support Table */}
      <DataTable
        data={filtered}
        filters={
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="erp-input py-2 w-auto">
            <option value="">All Risk Levels</option>
            <option value="high">High Risk (Immediate Support)</option>
            <option value="medium">Medium Risk (Monitor)</option>
            <option value="low">On Track</option>
          </select>
        }
        columns={[
          {
            key: 'student', header: 'Student',
            render: (r) => <div><p className="font-bold">{r.student_name}</p><p className="text-xs font-mono text-slate-500">{r.roll_number} • {r.department}</p></div>,
          },
          { key: 'attendance_pct', header: 'Attendance', render: (r) => <span className={r.attendance_pct < 75 ? 'text-rose-600 font-bold' : 'font-semibold'}>{r.attendance_pct}%</span> },
          { key: 'avg_marks_pct', header: 'Avg Marks', render: (r) => `${r.avg_marks_pct}%` },
          { key: 'predicted_score', header: 'Predicted Score', render: (r) => <strong className="text-brand-700 dark:text-brand-400">{r.predicted_score}% (GPA {r.predicted_gpa})</strong> },
          { key: 'risk_level', header: 'Support Tier', render: (r) => <Badge variant={statusVariant(r.risk_level)}>{r.risk_label}</Badge> },
          {
            key: 'recommendation', header: 'Insights & Recommended Action',
            render: (r) => (
              <div className="max-w-xs">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{r.recommendation}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{r.reasons.join(' • ')}</p>
              </div>
            ),
          },
        ]}
      />
    </div>
  )
}
