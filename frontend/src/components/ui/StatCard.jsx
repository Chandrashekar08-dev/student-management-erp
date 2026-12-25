export default function StatCard({ title, value, subtitle, icon: Icon, color = 'blue', trend }) {
  const colors = {
    blue: 'bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    red: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    cyan: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400',
  }

  return (
    <div className="erp-card p-5 flex items-start justify-between gap-4 hover:shadow-md hover:border-brand-200 dark:hover:border-slate-700 transition">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
          {title}
        </p>
        <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {value}
        </p>
        {(subtitle || trend) && (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            {trend && <span className="font-semibold text-emerald-600 dark:text-emerald-400">{trend}</span>}
            <span>{subtitle}</span>
          </p>
        )}
      </div>
      {Icon && (
        <div className={`p-3 rounded-xl shrink-0 ${colors[color] || colors.blue}`}>
          <Icon className="h-6 w-6" />
        </div>
      )}
    </div>
  )
}
