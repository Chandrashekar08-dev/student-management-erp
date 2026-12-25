export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-slate-500 dark:text-slate-400">
      <div className="h-8 w-8 rounded-full border-[3px] border-brand-200 border-t-brand-600 animate-spin" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  )
}
