import { QRCodeSVG } from 'qrcode.react'
import { GraduationCap, Printer, Mail, Phone, Droplet } from 'lucide-react'

export default function DigitalIdCard({ student }) {
  if (!student) return null
  const qrPayload = `EDUPULSE-ID|${student.roll_number}|${student.full_name}|${student.department_code}|${student.qr_token}`

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full max-w-sm rounded-2xl overflow-hidden shadow-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
        {/* Card Header */}
        <div className="bg-gradient-to-r from-brand-800 via-brand-700 to-brand-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-extrabold text-sm tracking-tight">EduPulse University</h4>
              <p className="text-[10px] uppercase tracking-widest text-brand-100">Digital Student ID Card</p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-white/15 px-2 py-0.5 rounded-full">
            {student.batch_year || '2024-28'}
          </span>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col items-center text-center">
          <div className="h-24 w-24 rounded-2xl border-4 border-brand-100 dark:border-brand-900 overflow-hidden bg-brand-50 dark:bg-slate-800 flex items-center justify-center shadow-sm">
            {student.photo ? (
              <img src={student.photo} alt={student.full_name} className="h-full w-full object-cover" />
            ) : (
              <span className="text-2xl font-extrabold text-brand-600 dark:text-brand-400">
                {student.full_name
                  ?.split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')}
              </span>
            )}
          </div>

          <h3 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">{student.full_name}</h3>
          <p className="text-xs font-bold text-brand-600 dark:text-brand-400 tracking-wide">
            {student.roll_number} • {student.course_code}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {student.department_name} ({student.semester_label})
          </p>

          <div className="mt-4 w-full grid grid-cols-2 gap-2 text-left bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
              <Mail className="h-3.5 w-3.5 text-brand-500 shrink-0" />
              <span className="truncate">{student.email || '—'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
              <Phone className="h-3.5 w-3.5 text-brand-500 shrink-0" />
              <span className="truncate">{student.phone || '—'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Droplet className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              <span>Blood: {student.blood_group || '—'}</span>
            </div>
            <div className="text-slate-600 dark:text-slate-300">
              Section: <strong className="text-slate-800 dark:text-white">{student.section}</strong>
            </div>
          </div>

          {/* QR Code */}
          <div className="mt-4 p-3 bg-white rounded-xl border border-slate-200 shadow-sm">
            <QRCodeSVG value={qrPayload} size={112} fgColor="#1e3a8a" level="M" />
          </div>
          <p className="mt-1.5 text-[10px] font-mono text-slate-400">
            Admission: {student.admission_number}
          </p>
        </div>

        <div className="bg-brand-50 dark:bg-slate-800 px-4 py-2 text-center text-[10px] font-semibold text-brand-800 dark:text-brand-300">
          Valid for Campus Library, Lab & Examination Entry
        </div>
      </div>

      <button onClick={() => window.print()} className="no-print erp-btn-primary">
        <Printer className="h-4 w-4" /> Print Digital ID Card
      </button>
    </div>
  )
}
