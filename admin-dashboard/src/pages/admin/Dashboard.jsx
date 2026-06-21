import { useOutletContext } from 'react-router-dom'
import {
  AlertCircle,
  BookMarked,
  Building2,
  CheckCircle,
  Clock,
  DollarSign,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'

const stats = [
  { title: 'Total Schools', value: '24', icon: Building2, color: 'blue', change: '+2 this month', changeType: 'up' },
  { title: 'Total Students', value: '12,480', icon: Users, color: 'violet', change: '+340 this month', changeType: 'up' },
  { title: 'Publications', value: '86', icon: BookMarked, color: 'emerald', change: '+5 this month', changeType: 'up' },
  { title: 'Revenue (INR)', value: '₹4,82,000', icon: DollarSign, color: 'amber', change: '+₹42,000 this month', changeType: 'up' },
]

const monthlyGrowth = [
  { month: 'Jan', students: 9800, schools: 18, revenue: 320000 },
  { month: 'Feb', students: 10200, schools: 19, revenue: 355000 },
  { month: 'Mar', students: 10800, schools: 20, revenue: 390000 },
  { month: 'Apr', students: 11200, schools: 21, revenue: 420000 },
  { month: 'May', students: 11800, schools: 23, revenue: 455000 },
  { month: 'Jun', students: 12480, schools: 24, revenue: 482000 },
]

const recentSchools = [
  { name: 'Sri Vidya School', location: 'Hyderabad', students: 820, status: 'Active', syllabus: 'CBSE', joined: '12 May 2026' },
  { name: 'Saraswathi High School', location: 'Vijayawada', students: 650, status: 'Active', syllabus: 'State Board', joined: '08 May 2026' },
  { name: 'Little Flowers Academy', location: 'Bengaluru', students: 430, status: 'Pending', syllabus: 'ICSE', joined: '01 Jun 2026' },
  { name: 'New Era Academy', location: 'Chennai', students: 570, status: 'Active', syllabus: 'CBSE', joined: '22 Apr 2026' },
  { name: 'Bright Future School', location: 'Mumbai', students: 390, status: 'Inactive', syllabus: 'CBSE', joined: '15 Mar 2026' },
]

const alerts = [
  { type: 'warning', message: 'Little Flowers Academy - onboarding approval pending' },
  { type: 'success', message: 'Sri Vidya School - subscription payment received ₹18,000' },
  { type: 'info', message: 'New publication upload pending Gemini AI processing' },
  { type: 'danger', message: 'Bright Future School - subscription overdue by 12 days' },
]

const alertIcons = {
  warning: AlertCircle,
  success: CheckCircle,
  info: Clock,
  danger: AlertCircle,
}

function ChartCard({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
      <h2 className="mb-4 text-lg font-bold text-slate-100">{title}</h2>
      {children}
    </section>
  )
}

function badgeType(status) {
  if (status === 'Active') return 'success'
  if (status === 'Pending') return 'warning'
  if (status === 'Inactive') return 'danger'
  return 'neutral'
}

const tooltipStyle = {
  background: '#1E293B',
  border: '1px solid #334155',
  borderRadius: 12,
  color: '#F1F5F9',
}

export default function Dashboard() {
  useOutletContext()

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Dashboard" subtitle="Overview of Ansirk schools, curriculum, revenue, and operations" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[3fr_2fr]">
        <ChartCard title="Student Growth">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyGrowth}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="students" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Alerts">
          <div className="space-y-3">
            {alerts.map((alert) => {
              const Icon = alertIcons[alert.type]
              const colors = {
                warning: 'text-amber-400 bg-amber-500/10',
                success: 'text-emerald-400 bg-emerald-500/10',
                info: 'text-blue-400 bg-blue-500/10',
                danger: 'text-red-400 bg-red-500/10',
              }

              return (
                <div key={alert.message} className="flex gap-3 rounded-2xl border border-slate-700 bg-slate-900/50 p-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${colors[alert.type]}`}>
                    <Icon size={18} />
                  </div>
                  <p className="text-sm leading-6 text-slate-300">{alert.message}</p>
                </div>
              )
            })}
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="Revenue">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyGrowth}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip formatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} contentStyle={tooltipStyle} />
                <Bar dataKey="revenue" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="mb-4 text-lg font-bold text-slate-100">Recent Schools</h2>
          <DataTable columns={['School', 'Location', 'Students', 'Syllabus', 'Joined', 'Status']} minWidth="720px">
            {recentSchools.map((school) => (
              <tr key={school.name} className="border-t border-slate-700">
                <td className="py-3 font-semibold text-slate-100">{school.name}</td>
                <td className="py-3 text-slate-400">{school.location}</td>
                <td className="py-3 text-slate-300">{school.students.toLocaleString('en-IN')}</td>
                <td className="py-3 text-slate-300">{school.syllabus}</td>
                <td className="py-3 text-slate-400">{school.joined}</td>
                <td className="py-3">
                  <Badge label={school.status} type={badgeType(school.status)} />
                </td>
              </tr>
            ))}
          </DataTable>
        </section>
      </div>
    </div>
  )
}
