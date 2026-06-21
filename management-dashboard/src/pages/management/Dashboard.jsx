import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Bell, Calendar, ClipboardCheck, GraduationCap } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { attendanceTrend, dashboardStats, feeTrend, operationalAlerts, schoolProfile, todaySchedule } from '../../data/managementData'

const statIcons = [GraduationCap, ClipboardCheck, Calendar, Bell]

export default function Dashboard() {
  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Management Dashboard" subtitle={`${schoolProfile.name} - ${schoolProfile.location}`} />

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-300">School Context</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-100">{schoolProfile.name}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {schoolProfile.syllabus} school with {schoolProfile.classes}, {schoolProfile.sections} sections, and {schoolProfile.language} language support.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['Students', schoolProfile.students],
              ['Teachers', schoolProfile.teachers],
              ['School Code', schoolProfile.code],
              ['Syllabus', schoolProfile.syllabus],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-900/60 p-3">
                <p className="text-slate-500">{label}</p>
                <p className="mt-1 font-bold text-slate-100">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {dashboardStats.map((stat, index) => (
          <StatCard key={stat.title} {...stat} icon={statIcons[index]} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="text-lg font-bold text-slate-100">Attendance Trend</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="month" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12 }} />
                <Legend />
                <Line type="monotone" dataKey="students" stroke="#3b82f6" strokeWidth={3} name="Students %" />
                <Line type="monotone" dataKey="teachers" stroke="#10b981" strokeWidth={3} name="Teachers %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="text-lg font-bold text-slate-100">Fee Collection</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={feeTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="month" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12 }} />
                <Legend />
                <Bar dataKey="collected" fill="#2563eb" radius={[8, 8, 0, 0]} name="Collected" />
                <Bar dataKey="pending" fill="#f59e0b" radius={[8, 8, 0, 0]} name="Pending" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="text-lg font-bold text-slate-100">Today&apos;s Operations</h2>
          <div className="mt-4 space-y-3">
            {todaySchedule.map((item) => (
              <div key={`${item.time}-${item.title}`} className="flex items-center justify-between gap-4 rounded-xl bg-slate-900/60 p-3">
                <div>
                  <p className="font-semibold text-slate-100">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-400">{item.time} - {item.owner}</p>
                </div>
                <Badge label={item.status} type={item.status === 'Done' ? 'success' : 'warning'} />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="text-lg font-bold text-slate-100">Operational Alerts</h2>
          <div className="mt-4 space-y-3">
            {operationalAlerts.map((alert) => (
              <div key={alert.title} className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3">
                <Bell size={18} className="mt-0.5 text-blue-300" />
                <div>
                  <p className="text-sm font-semibold text-slate-100">{alert.title}</p>
                  <Badge label={alert.type} type={alert.type} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
