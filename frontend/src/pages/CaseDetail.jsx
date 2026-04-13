import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

function StatusBadge({ status, color }) {
  return (
    <span 
      className="px-4 py-2 rounded-full text-sm font-bold shadow"
      style={{ 
        backgroundColor: `${color}20`,
        color: color 
      }}
    >
      {status}
    </span>
  )
}

function CaseDetail() {
  const { id } = useParams()
  const { token } = useAuth()
  const [caseData, setCaseData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadingDoc, setDownloadingDoc] = useState(null)

  useEffect(() => {
    fetchCaseDetail()
  }, [id, token])

  const fetchCaseDetail = async () => {
    try {
      const response = await api.get(`/cases/${id}`)
      setCaseData(response.data.data)
    } catch (err) {
      console.error('Error cargando caso:', err)
      setError(err.response?.data?.error || 'Error al cargar el caso')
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

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B'
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`
  }

  const downloadDocument = async (docId, filename) => {
    try {
      setDownloadingDoc(docId)
      const response = await axios.get(`/api/documents/${docId}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      })
      
      // Crear link de descarga
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Error descargando documento:', err)
    } finally {
      setDownloadingDoc(null)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-amc-primary border-t-transparent"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <svg className="w-16 h-16 mx-auto text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-xl font-bold text-gray-800 mt-4">{error}</h2>
        <Link to="/cases" className="btn-primary mt-4 inline-block">
          Volver a Casos
        </Link>
      </div>
    )
  }

  if (!caseData) return null

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <Link to="/cases" className="text-amc-secondary hover:underline text-sm flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Volver a Casos
          </Link>
          <h1 className="text-2xl font-bold text-gray-800 mt-2">{caseData.cas_subject}</h1>
          <p className="text-gray-500 text-sm mt-1">Expediente: {caseData.cas_expediente}</p>
        </div>
        <StatusBadge status={caseData.cas_status_name} color={caseData.cas_status_color} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contenido principal */}
        <div className="lg:col-span-2 space-y-6">
          {/* Datos del caso */}
          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Datos del Caso</h2>
            
            <dl className="space-y-4">
              <div>
                <dt className="text-sm font-medium text-gray-500">Asunto</dt>
                <dd className="text-gray-800 mt-1">{caseData.cas_subject}</dd>
              </div>
              
              <div>
                <dt className="text-sm font-medium text-gray-500">Descripción</dt>
                <dd className="text-gray-800 mt-1 whitespace-pre-wrap">{caseData.cas_description}</dd>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Tipo de Trámite</dt>
                  <dd className="text-gray-800 mt-1">{caseData.tramite_name || 'N/A'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Materia</dt>
                  <dd className="text-gray-800 mt-1">{caseData.materia_name || 'N/A'}</dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Declaración */}
          {caseData.cas_declaration && (
            <div className="card">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Declaración</h2>
              <p className="text-gray-700 whitespace-pre-wrap">{caseData.cas_declaration}</p>
            </div>
          )}

          {/* Medidas cautelares */}
          {caseData.cas_cautionary_measures && (
            <div className="card">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Medidas Cautelares</h2>
              <p className="text-gray-700 whitespace-pre-wrap">{caseData.cas_cautionary_measures}</p>
            </div>
          )}

          {/* Respuesta AMC */}
          {caseData.cas_institution_response && (
            <div className="card bg-blue-50 border border-blue-200">
              <h2 className="text-lg font-bold text-blue-800 mb-4">Respuesta de AMC</h2>
              <p className="text-blue-700 whitespace-pre-wrap">{caseData.cas_institution_response}</p>
            </div>
          )}

          {/* Documentos */}
          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4">
              Documentos Adjuntos ({caseData.documents?.length || 0})
            </h2>
            
            {caseData.documents && caseData.documents.length > 0 ? (
              <div className="space-y-3">
                {caseData.documents.map((doc) => (
                  <div 
                    key={doc.doc_id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <div>
                        <p className="font-medium text-gray-800">{doc.doc_original_name}</p>
                        <p className="text-sm text-gray-500">
                          {formatFileSize(doc.doc_size)} • {formatDate(doc.doc_created_at)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => downloadDocument(doc.doc_id, doc.doc_original_name)}
                      disabled={downloadingDoc === doc.doc_id}
                      className="btn-secondary text-sm flex items-center gap-2"
                    >
                      {downloadingDoc === doc.doc_id ? (
                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      )}
                      Descargar
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">No hay documentos adjuntos</p>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Usuario */}
          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Información del Denunciante</h2>
            
            <dl className="space-y-3">
              <div>
                <dt className="text-sm font-medium text-gray-500">Nombre</dt>
                <dd className="text-gray-800">{caseData.user_full_name}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="text-gray-800">{caseData.user_email}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Institución</dt>
                <dd className="text-gray-800">{caseData.institution_name}</dd>
              </div>
            </dl>
          </div>

          {/* Ubicación */}
          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Ubicación</h2>
            
            <dl className="space-y-3">
              <div>
                <dt className="text-sm font-medium text-gray-500">Dirección</dt>
                <dd className="text-gray-800">{caseData.cas_location_address || 'No especificada'}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Zona</dt>
                <dd className="text-gray-800">{caseData.cas_location_zone || 'No especificada'}</dd>
              </div>
              {caseData.cas_geo_data && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Coordenadas</dt>
                  <dd className="text-gray-800 font-mono text-sm">
                    {caseData.cas_geo_data.latitude?.toFixed(6)}, {caseData.cas_geo_data.longitude?.toFixed(6)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Historial */}
          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Historial</h2>
            
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-gray-500">Creado</dt>
                <dd className="text-gray-800">{formatDate(caseData.cas_created_at)}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Última actualización</dt>
                <dd className="text-gray-800">{formatDate(caseData.cas_updated_at)}</dd>
              </div>
              {caseData.cas_closed_at && (
                <div>
                  <dt className="text-gray-500">Cerrado</dt>
                  <dd className="text-gray-800">{formatDate(caseData.cas_closed_at)}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Notas admin */}
          {caseData.cas_admin_notes && (
            <div className="card bg-amber-50 border border-amber-200">
              <h2 className="text-lg font-bold text-amber-800 mb-2">Notas Internas</h2>
              <p className="text-amber-700 text-sm whitespace-pre-wrap">{caseData.cas_admin_notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CaseDetail
