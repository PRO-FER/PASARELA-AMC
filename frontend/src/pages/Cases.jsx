import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

function Cases() {
  const { token } = useAuth()
  const [cases, setCases] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    statusId: '',
    search: ''
  })
  const [catalogs, setCatalogs] = useState({
    status: [],
    priorities: []
  })

  useEffect(() => {
    fetchCatalogs()
    fetchCases()
  }, [token, filters])

  const fetchCatalogs = async () => {
    try {
      const [statusRes, prioritiesRes] = await Promise.all([
        api.get('/catalogs/status'),
        api.get('/catalogs/priorities')
      ])
      setCatalogs({
        status: statusRes.data.data,
        priorities: prioritiesRes.data.data
      })
    } catch (err) {
      console.error('Error cargando catálogos:', err)
    }
  }

  const fetchCases = async () => {
    try {
      const params = new URLSearchParams()
      if (filters.statusId) params.append('statusId', filters.statusId)
      if (filters.search) params.append('search', filters.search)
      
      const response = await api.get(`/cases?${params}`)
      setCases(response.data.data)
    } catch (err) {
      console.error('Error cargando casos:', err)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString('es-EC', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const handleSearch = (e) => {
    e.preventDefault()
    fetchCases()
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Mis Casos</h1>
          <p className="text-gray-500">Gestiona tus requerimientos y denuncias</p>
        </div>
        <Link to="/cases/new" className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nuevo Caso
        </Link>
      </div>

      {/* Filtros */}
      <div className="card">
        <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Buscar por asunto o descripción..."
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="form-input"
            />
          </div>
          <div className="w-full md:w-48">
            <select
              value={filters.statusId}
              onChange={(e) => setFilters(prev => ({ ...prev, statusId: e.target.value }))}
              className="form-input"
            >
              <option value="">Todos los estados</option>
              {catalogs.status.map((status) => (
                <option key={status.sta_id} value={status.sta_id}>
                  {status.sta_name}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary">
            Buscar
          </button>
        </form>
      </div>

      {/* Lista de casos */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-amc-primary border-t-transparent"></div>
        </div>
      ) : cases.length === 0 ? (
        <div className="card text-center py-12">
          <svg className="w-16 h-16 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">No hay casos</h3>
          <p className="mt-2 text-gray-500">Comienza creando tu primer caso</p>
          <Link to="/cases/new" className="btn-primary mt-4 inline-block">
            Crear Caso
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {cases.map((caseItem) => (
            <Link 
              key={caseItem.cas_id} 
              to={`/cases/${caseItem.cas_id}`}
              className="card hover:shadow-lg transition-shadow block"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-amc-primary bg-blue-50 px-2 py-1 rounded">
                      {caseItem.cas_expediente}
                    </span>
                    <span 
                      className="px-2 py-1 rounded-full text-xs font-medium"
                      style={{ 
                        backgroundColor: `${caseItem.priority_color}20`,
                        color: caseItem.priority_color 
                      }}
                    >
                      {caseItem.priority_name}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-800 mt-2">{caseItem.cas_subject}</h3>
                  {caseItem.cas_description && (
                    <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                      {caseItem.cas_description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                    <span>{caseItem.materia_name}</span>
                    <span>•</span>
                    <span>{caseItem.location_zone || 'Sin zona'}</span>
                    <span>•</span>
                    <span>{formatDate(caseItem.cas_created_at)}</span>
                    {caseItem.document_count > 0 && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                          </svg>
                          {caseItem.document_count}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <span 
                  className="px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap ml-4"
                  style={{ 
                    backgroundColor: `${caseItem.status_color}20`,
                    color: caseItem.status_color 
                  }}
                >
                  {caseItem.status_name}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default Cases
