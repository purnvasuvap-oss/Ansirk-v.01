import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  Star,
  Target,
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
import DataTable from '../../components/ui/DataTable'
import FilterBar from '../../components/ui/FilterBar'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { inputClass } from '../../utils/uiClasses'

const schoolPerformance = [
  { school: 'Sri Vidya', avgScore: 78, practiceCompletion: 82, weakStudents: 12, improvingStudents: 34 },
  { school: 'Saraswathi', avgScore: 71, practiceCompletion: 68, weakStudents: 18, improvingStudents: 28 },
  { school: 'Little Flowers', avgScore: 85, practiceCompletion: 91, weakStudents: 6, improvingStudents: 41 },
  { school: 'New Era', avgScore: 74, practiceCompletion: 76, weakStudents: 15, improvingStudents: 32 },
  { school: 'Bright Future', avgScore: 69, practiceCompletion: 61, weakStudents: 22, improvingStudents: 19 },
  { school: 'Gurukul', avgScore: 81, practiceCompletion: 88, weakStudents: 9, improvingStudents: 38 },
]

const subjectWeakness = [
  { subject: 'Mathematics', weakCount: 342 },
  { subject: 'Science', weakCount: 218 },
  { subject: 'English Grammar', weakCount: 189 },
  { subject: 'Social Studies', weakCount: 156 },
  { subject: 'Hindi', weakCount: 134 },
  { subject: 'Telugu', weakCount: 98 },
]

const topImprovers = [
  { name: 'Arjun Reddy', school: 'Sri Vidya School', class: '7A', improvement: '+48%', startScore: 34, currentScore: 82 },
  { name: 'Meena Kumari', school: 'Gurukul Public School', class: '5B', improvement: '+41%', startScore: 41, currentScore: 82 },
  { name: 'Ravi Shankar', school: 'Saraswathi High School', class: '9A', improvement: '+39%', startScore: 45, currentScore: 84 },
  { name: 'Anitha Devi', school: 'New Era Academy', class: '6C', improvement: '+36%', startScore: 38, currentScore: 74 },
  { name: 'Kiran Kumar', school: 'Sri Vidya School', class: '8B', improvement: '+35%', startScore: 42, currentScore: 77 },
]

const platformUsage = [
  { day: 'Mon', sessions: 4820 },
  { day: 'Tue', sessions: 5210 },
  { day: 'Wed', sessions: 4990 },
  { day: 'Thu', sessions: 5480 },
  { day: 'Fri', sessions: 5820 },
  { day: 'Sat', sessions: 3240 },
  { day: 'Sun', sessions: 2180 },
]

const weakTopics = [
  { subject: 'Mathematics', topic: 'Fractions and decimals', students: 146 },
  { subject: 'Science', topic: 'Electric circuits', students: 92 },
  { subject: 'English Grammar', topic: 'Tenses', students: 88 },
  { subject: 'Social Studies', topic: 'Map reading', students: 63 },
]

const tooltipStyle = {
  background: '#1E293B',
  border: '1px solid #334155',
  borderRadius: 12,
  color: '#F1F5F9',
}

function ChartPanel({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
      <h2 className="mb-4 text-lg font-bold text-slate-100">{title}</h2>
      {children}
    </section>
  )
}

export default function Analytics() {
  const { showToast } = useOutletContext()
  const [schoolFilter, setSchoolFilter] = useState('All Schools')
  const [gradeFilter, setGradeFilter] = useState('All Grades')
  const [period, setPeriod] = useState('This Month')

  const filteredPerformance = useMemo(() => {
    if (schoolFilter === 'All Schools') {
      return schoolPerformance
    }
    return schoolPerformance.filter((item) => schoolFilter.startsWith(item.school))
  }, [schoolFilter])

  const activeStudents = 12480
  const avgCompletion = Math.round(filteredPerformance.reduce((sum, item) => sum + item.practiceCompletion, 0) / filteredPerformance.length)
  const supportStudents = filteredPerformance.reduce((sum, item) => sum + item.weakStudents, 0)
  const improvers = filteredPerformance.reduce((sum, item) => sum + item.improvingStudents, 0)

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Analytics" subtitle="Track student growth, practice completion, weak topics, and platform usage" />

      <FilterBar>
        <select className={inputClass(true)} value={schoolFilter} onChange={(event) => setSchoolFilter(event.target.value)}>
          <option>All Schools</option>
          {['Sri Vidya School', 'Saraswathi High School', 'Little Flowers Academy', 'New Era Academy', 'Bright Future School', 'Gurukul Public School'].map((school) => (
            <option key={school}>{school}</option>
          ))}
        </select>
        <select className={inputClass(true)} value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)}>
          <option>All Grades</option>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((grade) => (
            <option key={grade}>Grade {grade}</option>
          ))}
        </select>
        <select className={inputClass(true)} value={period} onChange={(event) => setPeriod(event.target.value)}>
          <option>This Week</option>
          <option>This Month</option>
          <option>This Year</option>
        </select>
      </FilterBar>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Active Students" value={activeStudents.toLocaleString('en-IN')} icon={Users} color="blue" />
        <StatCard title="Practice Completion" value={`${avgCompletion}%`} icon={Activity} color="emerald" />
        <StatCard title="Need Support" value={supportStudents} icon={Target} color="amber" />
        <StatCard title="Top Improvers" value={improvers} icon={Star} color="violet" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartPanel title="School-Wise Average Score">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredPerformance}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="school" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="avgScore" fill="#3B82F6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        <ChartPanel title="Subject Weakness Distribution">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectWeakness} layout="vertical" margin={{ left: 28 }}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis type="category" dataKey="subject" tick={{ fill: '#94A3B8', fontSize: 11 }} width={100} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="weakCount" fill="#F59E0B" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartPanel title="Platform Daily Sessions">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={platformUsage}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="sessions" stroke="#10B981" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        <ChartPanel title="Practice Completion by School">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredPerformance}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="school" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="practiceCompletion" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>
      </div>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <h2 className="mb-4 text-lg font-bold text-slate-100">Top Improvers</h2>
        <DataTable columns={['Student Name', 'School', 'Class', 'Starting Score', 'Current Score', 'Improvement %', 'Action']} minWidth="920px">
          {topImprovers.map((student) => (
            <tr key={student.name} className="border-t border-slate-700">
              <td className="py-3 font-semibold text-slate-100">{student.name}</td>
              <td className="py-3 text-slate-400">{student.school}</td>
              <td className="py-3 text-slate-300">{student.class}</td>
              <td className="py-3 text-slate-300">{student.startScore}%</td>
              <td className="py-3 text-slate-300">{student.currentScore}%</td>
              <td className="py-3 font-bold text-emerald-400">
                <span className="inline-flex items-center gap-1">
                  <ArrowUpRight size={15} />
                  {student.improvement}
                </span>
              </td>
              <td className="py-3">
                <button
                  type="button"
                  onClick={() => showToast(`Appreciation sent to ${student.name}!`, 'success')}
                  className="flex h-9 items-center gap-2 rounded-xl border border-amber-500/40 px-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"
                >
                  <Star size={15} />
                  Appreciate
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
        <h2 className="mb-4 text-lg font-bold text-slate-100">Weak Topics Alert Panel</h2>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {weakTopics.map((item) => (
            <div key={`${item.subject}-${item.topic}`} className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-100">{item.subject}</p>
                  <p className="mt-1 text-sm text-slate-400">{item.topic}</p>
                  <p className="mt-2 text-xs font-semibold text-amber-300">{item.students} struggling students</p>
                </div>
                <button type="button" onClick={() => showToast(`Opening details for ${item.topic}`, 'info')} className="text-sm font-semibold text-blue-400 hover:text-blue-300">
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
