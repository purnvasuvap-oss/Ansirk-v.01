import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Bus, MapPin, Navigation, Plus, Radio, UserRound } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { inputClass, textareaClass } from '../../utils/uiClasses'

const initialRoutes = [
  {
    id: 'BUS001',
    bus: 'Bus 1',
    number: 'AP 09 AB 1111',
    route: 'Jubilee Hills Loop',
    driver: 'Mahesh Goud',
    phone: '+91 90000 11122',
    helper: 'Raju',
    students: 46,
    status: 'On Route',
    liveStatus: 'Driver GPS shared',
    currentLocation: { label: 'Road No. 36 signal', x: 58, y: 38, updatedAt: '08:32 AM' },
    pickupCheckpoints: [
      { id: 'P0', type: 'School', label: 'Sri Vidya School', student: '-', eta: '07:05 AM', status: 'Passed', x: 10, y: 72 },
      { id: 'P1', type: 'Pickup', label: 'Jubilee Checkpost', student: 'Ananya Das', eta: '07:25 AM', status: 'Passed', x: 28, y: 56 },
      { id: 'P2', type: 'Pickup', label: 'Road No. 36', student: 'Arjun Reddy', eta: '07:42 AM', status: 'Current', x: 58, y: 38 },
      { id: 'P3', type: 'Pickup', label: 'Film Nagar', student: 'Sneha Patel', eta: '07:55 AM', status: 'Upcoming', x: 82, y: 24 },
      { id: 'P4', type: 'School', label: 'Sri Vidya School Arrival', student: '-', eta: '08:25 AM', status: 'Upcoming', x: 90, y: 70 },
    ],
    dropCheckpoints: [
      { id: 'D0', type: 'School', label: 'Sri Vidya School', student: '-', eta: '03:40 PM', status: 'Upcoming', x: 90, y: 70 },
      { id: 'D1', type: 'Drop', label: 'Film Nagar', student: 'Sneha Patel', eta: '04:05 PM', status: 'Upcoming', x: 82, y: 24 },
      { id: 'D2', type: 'Drop', label: 'Road No. 36', student: 'Arjun Reddy', eta: '04:18 PM', status: 'Upcoming', x: 58, y: 38 },
      { id: 'D3', type: 'Drop', label: 'Jubilee Checkpost', student: 'Ananya Das', eta: '04:35 PM', status: 'Upcoming', x: 28, y: 56 },
    ],
  },
  {
    id: 'BUS002',
    bus: 'Bus 2',
    number: 'AP 09 AB 2222',
    route: 'Madhapur Route',
    driver: 'Ravi Teja',
    phone: '+91 90000 22334',
    helper: 'Imran',
    students: 51,
    status: 'Delayed',
    liveStatus: 'Driver GPS shared',
    currentLocation: { label: 'Madhapur Metro', x: 52, y: 45, updatedAt: '08:40 AM' },
    pickupCheckpoints: [
      { id: 'P0', type: 'School', label: 'Sri Vidya School', student: '-', eta: '07:00 AM', status: 'Passed', x: 12, y: 74 },
      { id: 'P1', type: 'Pickup', label: 'Hi-Tech City', student: 'Meena Sharma', eta: '07:28 AM', status: 'Passed', x: 35, y: 52 },
      { id: 'P2', type: 'Pickup', label: 'Madhapur Metro', student: 'Kiran Kumar', eta: '07:50 AM', status: 'Current', x: 52, y: 45 },
      { id: 'P3', type: 'Pickup', label: 'Ayyappa Society', student: 'Ravi Teja', eta: '08:05 AM', status: 'Delayed', x: 75, y: 34 },
      { id: 'P4', type: 'School', label: 'Sri Vidya School Arrival', student: '-', eta: '08:35 AM', status: 'Upcoming', x: 88, y: 72 },
    ],
    dropCheckpoints: [
      { id: 'D0', type: 'School', label: 'Sri Vidya School', student: '-', eta: '03:45 PM', status: 'Upcoming', x: 88, y: 72 },
      { id: 'D1', type: 'Drop', label: 'Ayyappa Society', student: 'Ravi Teja', eta: '04:10 PM', status: 'Upcoming', x: 75, y: 34 },
      { id: 'D2', type: 'Drop', label: 'Madhapur Metro', student: 'Kiran Kumar', eta: '04:28 PM', status: 'Upcoming', x: 52, y: 45 },
      { id: 'D3', type: 'Drop', label: 'Hi-Tech City', student: 'Meena Sharma', eta: '04:45 PM', status: 'Upcoming', x: 35, y: 52 },
    ],
  },
]

function badgeType(value = '') {
  if (['On Route', 'Passed', 'Driver GPS shared'].includes(value)) return 'success'
  if (['Delayed', 'Current'].includes(value)) return 'warning'
  if (['Field Trip', 'Drop', 'Pickup'].includes(value)) return 'violet'
  if (['Missed'].includes(value)) return 'danger'
  return 'neutral'
}

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-1.5 block text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function checkpointColor(status) {
  if (status === 'Passed') return 'bg-emerald-400 ring-emerald-400/30'
  if (status === 'Current') return 'bg-amber-300 ring-amber-300/30'
  if (status === 'Delayed') return 'bg-orange-400 ring-orange-400/30'
  if (status === 'Missed') return 'bg-red-400 ring-red-400/30'
  return 'bg-blue-400 ring-blue-400/30'
}

function RouteMap({ route, mode }) {
  const checkpoints = mode === 'pickup' ? route.pickupCheckpoints : route.dropCheckpoints
  const polyline = checkpoints.map((point) => `${point.x},${point.y}`).join(' ')

  return (
    <div className="relative h-[360px] overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
      <div className="absolute inset-0 opacity-60" style={{ backgroundImage: 'linear-gradient(rgba(71,85,105,.24) 1px, transparent 1px), linear-gradient(90deg, rgba(71,85,105,.24) 1px, transparent 1px)', backgroundSize: '34px 34px' }} />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points={polyline} fill="none" stroke="#3b82f6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4 2" />
      </svg>
      {checkpoints.map((point, index) => (
        <div key={point.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${point.x}%`, top: `${point.y}%` }}>
          <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-slate-950 ring-8 ${checkpointColor(point.status)}`}>
            {index + 1}
          </div>
          <div className="mt-2 w-36 rounded-xl border border-slate-700 bg-slate-900/95 p-2 shadow-xl">
            <p className="truncate text-xs font-bold text-slate-100">{point.label}</p>
            <p className="mt-1 truncate text-[11px] text-slate-400">{point.student}</p>
          </div>
        </div>
      ))}
      <div className="absolute right-4 top-4 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-3 text-sm text-blue-100">
        <div className="flex items-center gap-2 font-semibold">
          <Radio size={16} />
          Live GPS: {route.currentLocation.label}
        </div>
        <p className="mt-1 text-xs text-blue-100/75">Updated {route.currentLocation.updatedAt} from driver device permission.</p>
      </div>
    </div>
  )
}

function parseCheckpoints(value, prefix, type) {
  return value.split(',').map((label, index, list) => {
    const cleanLabel = label.trim()
    const progress = list.length > 1 ? index / (list.length - 1) : 0
    return {
      id: `${prefix}${index}`,
      type,
      label: cleanLabel,
      student: index === 0 ? '-' : 'Assign student',
      eta: '-',
      status: index === 0 ? 'Passed' : 'Upcoming',
      x: 10 + Math.round(progress * 78),
      y: 72 - Math.round(Math.sin(progress * Math.PI) * 44),
    }
  }).filter((item) => item.label)
}

export default function Transport() {
  const { showToast } = useOutletContext()
  const [routes, setRoutes] = useState(initialRoutes)
  const [selectedRoute, setSelectedRoute] = useState(initialRoutes[0])
  const [selectedMode, setSelectedMode] = useState('pickup')
  const [driverRoute, setDriverRoute] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [driverDraft, setDriverDraft] = useState({ driver: '', phone: '', helper: '', gpsPermission: 'Granted', note: '' })
  const [routeDraft, setRouteDraft] = useState({ bus: '', number: '', route: '', driver: '', phone: '', helper: '', students: '', status: 'Standby', pickupStops: 'Sri Vidya School, Pickup Zone 1, Pickup Zone 2, Sri Vidya School Arrival', dropStops: 'Sri Vidya School, Drop Zone 1, Drop Zone 2' })

  const activeCheckpoints = selectedMode === 'pickup' ? selectedRoute.pickupCheckpoints : selectedRoute.dropCheckpoints

  const openDriverModal = (route) => {
    setDriverRoute(route)
    setDriverDraft({ driver: route.driver, phone: route.phone, helper: route.helper, gpsPermission: 'Granted', note: '' })
  }

  const saveDriver = () => {
    if (!driverRoute || !driverDraft.driver.trim() || !driverDraft.phone.trim()) {
      showToast('Driver name and phone are required.', 'warning')
      return
    }
    setRoutes((current) => current.map((route) => (route.id === driverRoute.id ? { ...route, driver: driverDraft.driver, phone: driverDraft.phone, helper: driverDraft.helper, liveStatus: `Driver GPS ${driverDraft.gpsPermission.toLowerCase()}` } : route)))
    setSelectedRoute((current) => (current?.id === driverRoute.id ? { ...current, driver: driverDraft.driver, phone: driverDraft.phone, helper: driverDraft.helper, liveStatus: `Driver GPS ${driverDraft.gpsPermission.toLowerCase()}` } : current))
    setDriverRoute(null)
    showToast('Driver and GPS permission status updated.', 'success')
  }

  const saveRoute = () => {
    if (!routeDraft.bus.trim() || !routeDraft.route.trim() || !routeDraft.pickupStops.trim() || !routeDraft.dropStops.trim()) {
      showToast('Bus, route, pickup checkpoints, and drop checkpoints are required.', 'warning')
      return
    }

    const pickupCheckpoints = parseCheckpoints(routeDraft.pickupStops, 'P', 'Pickup')
    const dropCheckpoints = parseCheckpoints(routeDraft.dropStops, 'D', 'Drop')
    const route = {
      id: `BUS${Date.now()}`,
      bus: routeDraft.bus,
      number: routeDraft.number,
      route: routeDraft.route,
      driver: routeDraft.driver,
      phone: routeDraft.phone,
      helper: routeDraft.helper,
      students: Number(routeDraft.students || 0),
      status: routeDraft.status,
      liveStatus: 'Driver GPS pending',
      currentLocation: { label: pickupCheckpoints[0]?.label || 'School campus', x: pickupCheckpoints[0]?.x || 10, y: pickupCheckpoints[0]?.y || 72, updatedAt: 'Not started' },
      pickupCheckpoints,
      dropCheckpoints,
    }
    setRoutes((current) => [...current, route])
    setSelectedRoute(route)
    setRouteDraft({ bus: '', number: '', route: '', driver: '', phone: '', helper: '', students: '', status: 'Standby', pickupStops: 'Sri Vidya School, Pickup Zone 1, Pickup Zone 2, Sri Vidya School Arrival', dropStops: 'Sri Vidya School, Drop Zone 1, Drop Zone 2' })
    setAddOpen(false)
    showToast('Map checkpoint route added.', 'success')
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <PageHeader title="Transport" subtitle="Map-style pickup and drop routes, checkpoint dots, parent drop-point clarity, and driver GPS live tracking readiness" action={{ label: 'Add Route', icon: Plus, onClick: () => setAddOpen(true) }} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard title="Buses" value={routes.length} icon={Bus} color="blue" />
        <StatCard title="Students Assigned" value={routes.reduce((sum, route) => sum + Number(route.students || 0), 0)} icon={UserRound} color="emerald" />
        <StatCard title="Live GPS Routes" value={routes.filter((route) => route.liveStatus.includes('shared')).length} icon={Navigation} color="violet" />
        <StatCard title="Checkpoints" value={routes.reduce((sum, route) => sum + route.pickupCheckpoints.length + route.dropCheckpoints.length, 0)} icon={MapPin} color="amber" />
      </div>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_1fr]">
        <div className="space-y-3">
          {routes.map((route) => (
            <button key={route.id} type="button" onClick={() => setSelectedRoute(route)} className={`w-full rounded-2xl border p-4 text-left shadow-lg transition ${selectedRoute.id === route.id ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 bg-slate-800 hover:bg-slate-700/70'}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-100">{route.bus}</p>
                  <p className="mt-1 text-sm text-slate-400">{route.number} | {route.route}</p>
                </div>
                <Badge label={route.status} type={badgeType(route.status)} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
                <span>Pickup points: {route.pickupCheckpoints.length}</span>
                <span>Drop points: {route.dropCheckpoints.length}</span>
                <span>Driver: {route.driver}</span>
                <span>{route.phone}</span>
              </div>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-lg">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-100">{selectedRoute.route}</h2>
              <p className="mt-1 text-sm text-slate-400">Driver: {selectedRoute.driver} | {selectedRoute.phone} | {selectedRoute.liveStatus}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ['pickup', 'Morning Pickup'],
                ['drop', 'Evening Drop'],
              ].map(([mode, label]) => (
                <button key={mode} type="button" onClick={() => setSelectedMode(mode)} className={`h-10 rounded-xl px-4 text-sm font-semibold ${selectedMode === mode ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                  {label}
                </button>
              ))}
              <button type="button" onClick={() => openDriverModal(selectedRoute)} className="h-10 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700">Driver GPS</button>
            </div>
          </div>

          <RouteMap route={selectedRoute} mode={selectedMode} />

          <div className="mt-5">
            <DataTable columns={['Seq', 'Checkpoint', 'Type', 'Student / Parent Point', 'ETA', 'Status']} minWidth="860px">
              {activeCheckpoints.map((checkpoint, index) => (
                <tr key={checkpoint.id} className="border-t border-slate-700">
                  <td className="py-3 pr-4 font-semibold text-slate-100">{index + 1}</td>
                  <td className="py-3 pr-4 text-slate-300">{checkpoint.label}</td>
                  <td className="py-3 pr-4"><Badge label={checkpoint.type} type={badgeType(checkpoint.type)} /></td>
                  <td className="py-3 pr-4 text-slate-300">{checkpoint.student}</td>
                  <td className="py-3 pr-4 text-slate-300">{checkpoint.eta}</td>
                  <td className="py-3 pr-4"><Badge label={checkpoint.status} type={badgeType(checkpoint.status)} /></td>
                </tr>
              ))}
            </DataTable>
          </div>
        </div>
      </section>

      <Modal isOpen={Boolean(driverRoute)} onClose={() => setDriverRoute(null)} title={driverRoute ? `Driver GPS - ${driverRoute.bus}` : 'Driver GPS'} size="lg">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Driver Name"><input className={inputClass(true)} value={driverDraft.driver} onChange={(event) => setDriverDraft((current) => ({ ...current, driver: event.target.value }))} /></Field>
          <Field label="Driver Phone"><input className={inputClass(true)} value={driverDraft.phone} onChange={(event) => setDriverDraft((current) => ({ ...current, phone: event.target.value }))} /></Field>
          <Field label="Helper"><input className={inputClass(true)} value={driverDraft.helper} onChange={(event) => setDriverDraft((current) => ({ ...current, helper: event.target.value }))} /></Field>
          <Field label="GPS Permission">
            <select className={inputClass(true)} value={driverDraft.gpsPermission} onChange={(event) => setDriverDraft((current) => ({ ...current, gpsPermission: event.target.value }))}>
              {['Granted', 'Pending', 'Denied'].map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Tracking Note"><textarea className={textareaClass} value={driverDraft.note} onChange={(event) => setDriverDraft((current) => ({ ...current, note: event.target.value }))} placeholder="Driver app/browser location permission note" /></Field>
        </div>
        <div className="mt-6 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
          Live location must come from the driver device GPS after permission is granted. Phone number is used to identify the driver, not to fetch location by itself.
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setDriverRoute(null)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveDriver} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Save GPS Status</button>
        </div>
      </Modal>

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Map Checkpoint Route" size="xl">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              ['bus', 'Bus Name'],
              ['number', 'Bus Number'],
              ['route', 'Route Name'],
              ['driver', 'Driver'],
              ['phone', 'Driver Phone'],
              ['helper', 'Helper'],
              ['students', 'Assigned Students Count'],
            ].map(([key, label]) => (
              <Field key={key} label={label}>
                <input className={inputClass(true)} value={routeDraft[key]} onChange={(event) => setRouteDraft((current) => ({ ...current, [key]: event.target.value }))} />
              </Field>
            ))}
            <Field label="Status">
              <select className={inputClass(true)} value={routeDraft.status} onChange={(event) => setRouteDraft((current) => ({ ...current, status: event.target.value }))}>
                {['Standby', 'On Route', 'Delayed', 'Field Trip'].map((status) => <option key={status}>{status}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Morning Pickup Checkpoints">
            <textarea className={textareaClass} value={routeDraft.pickupStops} onChange={(event) => setRouteDraft((current) => ({ ...current, pickupStops: event.target.value }))} />
          </Field>
          <Field label="Evening Drop Checkpoints">
            <textarea className={textareaClass} value={routeDraft.dropStops} onChange={(event) => setRouteDraft((current) => ({ ...current, dropStops: event.target.value }))} />
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-3 border-t border-slate-700 pt-4">
          <button type="button" onClick={() => setAddOpen(false)} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700">Cancel</button>
          <button type="button" onClick={saveRoute} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600">Add Route</button>
        </div>
      </Modal>
    </div>
  )
}
