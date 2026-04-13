import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

function Dashboard() {
  const { user, token } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [token])

  const fetchStats = async () => {
    try {
      const response = await api.get('/cases/stats')
      setStats(response.data.data)
    } catch (err) {
      console.error('Error cargando estadísticas:', err)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString('es-EC', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-amc-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Encabezado */}
      <div className="card bg-gradient-to-r from-amc-primary to-blue-600 text-white">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Bienvenido, {user?.fullName}</h1>
            <p className="text-blue-100 mt-1">{user?.institution}</p>
          </div>
          <Link 
            to="/cases/new" 
            className="mt-4 md:mt-0 bg-white text-amc-primary px-6 py-3 rounded-lg font-medium hover:bg-blue-50 transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nuevo Caso
          </Link>
        </div>
      </div>

      {/* Estadísticas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total casos */}
        <div className="card bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Casos</p>
              <p className="text-3xl font-bold text-gray-800">{stats?.totals?.total_cases || 0}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-amc-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Pendientes */}
        <div className="card bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Pendientes</p>
              <p className="text-3xl font-bold text-amber-600">{stats?.totals?.pending_cases || 0}</p>
            </div>
            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* En Proceso */}
        <div className="card bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">En Proceso</p>
              <p className="text-3xl font-bold text-blue-600">{stats?.totals?.in_progress_cases || 0}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
          </div>
        </div>

        {/* Resueltos */}
        <div className="card bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Resueltos</p>
              <p className="text-3xl font-bold text-emerald-600">{stats?.totals?.resolved_cases || 0}</p>
            </div>
            <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Casos por prioridad */}
      <div className="card">
        <h2 className="text-lg font-bold text-gray-800 mb-4">Casos por Prioridad</h2>
        <div className="space-y-3">
          {stats?.byPriority?.map((priority) => (
            <div key={priority.pri_name} className="flex items-center gap-4">
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: priority.pri_color }}></div>
              <span className="flex-1 text-gray-700">{priority.pri_name}</span>
              <span className="font-bold text-gray-800">{priority.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Último caso */}
      {stats?.lastCase && (
        <div className="card">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Último Caso</h2>
          <Link 
            to={`/cases/${stats.lastCase.cas_id}`}
            className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-sm text-amc-primary">{stats.lastCase.cas_expediente}</p>
                <p className="font-medium text-gray-800 mt-1">{stats.lastCase.cas_subject}</p>
                <p className="text-sm text-gray-500 mt-1">{formatDate(stats.lastCase.cas_created_at)}</p>
              </div>
              <span 
                className="px-3 py-1 rounded-full text-sm font-medium"
                style={{ 
                  backgroundColor: `${stats.lastCase.sta_color}20`,
                  color: stats.lastCase.sta_color 
                }}
              >
                {stats.lastCase.sta_name}
              </span>
            </div>
          </Link>
        </div>
      )}

      {/* Casos de este mes */}
      <div className="card bg-gradient-to-r from-emerald-500 to-emerald-600 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-emerald-100">Casos este mes</p>
            <p className="text-4xl font-bold mt-1">{stats?.totals?.cases_this_month || 0}</p>
          </div>
          <svg className="w-16 h-16 text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
