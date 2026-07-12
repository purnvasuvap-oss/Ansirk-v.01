import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle,
  Clock,
  MapPin,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import {
  firebaseErrorMessage,
  seedMissingSchools,
  schoolsSeed,
  subscribeToSchools,
} from '../../data/schoolsRepository'

const alertIcons = {
  warning: AlertCircle,
  success: CheckCircle,
  info: Clock,
  danger: AlertCircle,
}

const tooltipStyle = {
  background: '#1E293B',
  border: '1px solid #334155',
  borderRadius: 12,
  color: '#F1F5F9',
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

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-IN')
}

function groupSchools(schools, key, valueKey = null) {
  const grouped = schools.reduce((result, school) => {
    const label = school[key] || 'Unknown'
    const current = result[label] || { label, schools: 0, students: 0 }
    current.schools += 1
    current.students += Number(school[valueKey || 'students'] || 0)
    result[label] = current
    return result
  }, {})

  return Object.values(grouped).sort((a, b) => b.students - a.students || b.schools - a.schools)
}

function joinedTime(school) {
  const time = Date.parse(school.joined || '')
  return Number.isNaN(time) ? 0 : time
}

export default function Dashboard() {
  const [schools, setSchools] = useState([])
  const [schoolsLoading, setSchoolsLoading] = useState(true)
  const [databaseReady, setDatabaseReady] = useState(false)
  const [databaseError, setDatabaseError] = useState('')

  useEffect(() => {
    let unsubscribe = () => {}
    let cancelled = false

    const connectSchools = async () => {
      try {
        await seedMissingSchools()

        unsubscribe = subscribeToSchools(
          (items) => {
            if (cancelled) return
            setSchools(items)
            setSchoolsLoading(false)
            setDatabaseReady(true)
            setDatabaseError('')
          },
          (error) => {
            if (cancelled) return
            setSchools(schoolsSeed)
            setSchoolsLoading(false)
            setDatabaseReady(false)
            setDatabaseError(firebaseErrorMessage(error))
          },
        )
      } catch (error) {
        if (cancelled) return
        setSchools(schoolsSeed)
        setSchoolsLoading(false)
        setDatabaseReady(false)
        setDatabaseError(firebaseErrorMessage(error))
      }
    }

    connectSchools()

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const schoolSummary = useMemo(() => {
    const totalSchools = schools.length
    const activeSchools = schools.filter((school) => school.status === 'Active').length
    const pendingSchools = schools.filter((school) => school.status === 'Pending').length
    const inactiveSchools = schools.filter((school) => school.status === 'Inactive').length
    const totalStudents = schools.reduce((sum, school) => sum + Number(school.students || 0), 0)
    const statesCovered = new Set(schools.map((school) => school.state).filter(Boolean)).size
    const syllabusesCovered = new Set(schools.map((school) => school.syllabus).filter(Boolean)).size
    const averageStudents = totalSchools ? Math.round(totalStudents / totalSchools) : 0

    return {
      totalSchools,
      activeSchools,
      pendingSchools,
      inactiveSchools,
      totalStudents,
      statesCovered,
      syllabusesCovered,
      averageStudents,
    }
  }, [schools])

  const stats = [
    {
      title: 'Total Schools',
      value: formatNumber(schoolSummary.totalSchools),
      icon: Building2,
      color: 'blue',
      change: `${schoolSummary.activeSchools} active`,
      changeType: 'up',
    },
    {
      title: 'Total Students',
      value: formatNumber(schoolSummary.totalStudents),
      icon: Users,
      color: 'violet',
      change: `${formatNumber(schoolSummary.averageStudents)} avg / school`,
      changeType: 'up',
    },
    {
      title: 'Pending Schools',
      value: formatNumber(schoolSummary.pendingSchools),
      icon: Clock,
      color: 'amber',
      change: `${schoolSummary.inactiveSchools} inactive`,
      changeType: schoolSummary.pendingSchools ? 'down' : 'up',
    },
    {
      title: 'States Covered',
      value: formatNumber(schoolSummary.statesCovered),
      icon: MapPin,
      color: 'emerald',
      change: `${schoolSummary.syllabusesCovered} syllabus types`,
      changeType: 'up',
    },
  ]

  const studentsBySyllabus = useMemo(() => groupSchools(schools, 'syllabus'), [schools])
  const schoolsByState = useMemo(() => groupSchools(schools, 'state').map((item) => ({
    ...item,
    label: item.label.length > 14 ? `${item.label.slice(0, 13)}...` : item.label,
  })), [schools])

  const recentSchools = useMemo(() => {
    return [...schools].sort((a, b) => joinedTime(b) - joinedTime(a)).slice(0, 6)
  }, [schools])

  const alerts = useMemo(() => {
    const pending = schools
      .filter((school) => school.status === 'Pending')
      .slice(0, 3)
      .map((school) => ({ type: 'warning', message: `${school.name} - onboarding approval pending` }))

    const inactive = schools
      .filter((school) => school.status === 'Inactive')
      .slice(0, 2)
      .map((school) => ({ type: 'danger', message: `${school.name} - school account inactive` }))

    if (!pending.length && !inactive.length && schools.length) {
      return [{ type: 'success', message: 'All schools are active with no pending onboarding alerts' }]
    }

    return [...pending, ...inactive]
  }, [schools])

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Dashboard" subtitle="Live school overview from Firebase" />

      <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
        databaseReady
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
      }`}>
        {databaseReady
          ? 'Firebase linked: school totals, charts, alerts, and recent schools are reading from Firestore.'
          : databaseError || 'Connecting dashboard to Firebase schools collection...'}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[3fr_2fr]">
        <ChartCard title="Students by Syllabus">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={studentsBySyllabus}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip formatter={(value) => formatNumber(value)} contentStyle={tooltipStyle} />
                <Bar dataKey="students" fill="#3B82F6" radius={[8, 8, 0, 0]} name="Students" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="School Alerts">
          {schoolsLoading ? (
            <p className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-400">Loading school alerts from Firebase.</p>
          ) : (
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
          )}
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="Schools by State">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={schoolsByState}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="schools" fill="#10B981" radius={[8, 8, 0, 0]} name="Schools" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <h2 className="mb-4 text-lg font-bold text-slate-100">Recent Schools</h2>
          {schoolsLoading ? (
            <p className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-400">Loading schools from Firebase.</p>
          ) : (
            <DataTable columns={['School', 'Location', 'Students', 'Syllabus', 'Joined', 'Status']} minWidth="760px">
              {recentSchools.map((school) => (
                <tr key={school.id || school.name} className="border-t border-slate-700">
                  <td className="py-3 font-semibold text-slate-100">{school.name}</td>
                  <td className="py-3 text-slate-400">{school.location}, {school.state}</td>
                  <td className="py-3 text-slate-300">{formatNumber(school.students)}</td>
                  <td className="py-3 text-slate-300">{school.syllabus}</td>
                  <td className="py-3 text-slate-400">{school.joined}</td>
                  <td className="py-3">
                    <Badge label={school.status} type={badgeType(school.status)} />
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </section>
      </div>
    </div>
  )
}
