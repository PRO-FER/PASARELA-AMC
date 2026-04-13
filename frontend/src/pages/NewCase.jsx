import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api, { apiWithoutAuth } from '../services/api'

const ZONAS_QUITO = {
  'La Delicia': { lat: 0.0500, lng: -78.4800, direccion: 'Zona La Delicia, Quito' },
  'Calderón': { lat: 0.0200, lng: -78.4200, direccion: 'Zona Calderón, Quito' },
  'Eugenio Espejo': { lat: -0.1800, lng: -78.4833, direccion: 'Zona Eugenio Espejo, Quito' },
  'La Mariscal': { lat: -0.1989, lng: -78.4933, direccion: 'Zona La Mariscal, Quito' },
  'Manuela Sáenz': { lat: -0.2200, lng: -78.5100, direccion: 'Zona Manuela Sáenz, Quito' },
  'Eloy Alfaro': { lat: -0.2500, lng: -78.5300, direccion: 'Zona Eloy Alfaro, Quito' },
  'Quitumbe': { lat: -0.3000, lng: -78.5500, direccion: 'Zona Quitumbe, Quito' },
  'Los Chillos': { lat: -0.2833, lng: -78.4500, direccion: 'Zona Los Chillos, Quito' },
  'Tumbaco': { lat: -0.2083, lng: -78.4167, direccion: 'Zona Tumbaco, Quito' },
  'Chocó Andino': { lat: 0.2150, lng: -78.6833, direccion: 'Zona Chocó Andino, Quito' }
}

function NewCase() {
  const { token } = useAuth()
  const navigate = useNavigate()
  
  const [formData, setFormData] = useState({
    tramiteId: '',
    materiaId: '',
    priorityId: '',
    subject: '',
    description: '',
    declaration: '',
    cautionaryMeasures: '',
    locationAddress: '',
    locationZone: '',
    geoData: null
  })
  
  const [catalogs, setCatalogs] = useState({
    tramites: [],
    materias: [],
    priorities: [],
    zonas: []
  })
  
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingCatalogs, setLoadingCatalogs] = useState(true)
  const [geoLoading, setGeoLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [newCaseId, setNewCaseId] = useState(null)

  // Cargar catálogos
  useEffect(() => {
    fetchCatalogs()
  }, [])

  const fetchCatalogs = async () => {
    try {
      const [tramitesRes, materiasRes, prioritiesRes, zonasRes] = await Promise.all([
        apiWithoutAuth.get('/catalogs/tramites'),
        apiWithoutAuth.get('/catalogs/materias'),
        apiWithoutAuth.get('/catalogs/priorities'),
        apiWithoutAuth.get('/catalogs/zonas')
      ])
      
      setCatalogs({
        tramites: tramitesRes.data.data || [],
        materias: materiasRes.data.data || [],
        priorities: prioritiesRes.data.data || [],
        zonas: zonasRes.data.data || []
      })
    } catch (err) {
      console.error('Error cargando catálogos:', err)
      setError('Error al cargar los datos del formulario')
    } finally {
      setLoadingCatalogs(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    
    if (name === 'locationZone' && value && ZONAS_QUITO[value]) {
      const zonaData = ZONAS_QUITO[value]
      setFormData(prev => ({ 
        ...prev, 
        locationZone: value,
        geoData: {
          latitude: zonaData.lat,
          longitude: zonaData.lng,
          accuracy: 100
        },
        locationAddress: zonaData.direccion
      }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files))
  }

  const getCurrentLocation = () => {
    if ('geolocation' in navigator) {
      setGeoLoading(true)
      setError('')
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData(prev => ({
            ...prev,
            geoData: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy
            }
          }))
          setGeoLoading(false)
        },
        (err) => {
          console.error('Error obteniendo ubicación:', err)
          setError('No se pudo obtener la ubicación. Verifique los permisos de ubicación.')
          setGeoLoading(false)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      )
    } else {
      setError('Geolocalización no soportada por el navegador')
    }
  }

  const clearLocation = () => {
    setFormData(prev => ({ ...prev, geoData: null }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      // 1. Crear el caso
      const caseResponse = await api.post('/cases', {
        tramiteId: parseInt(formData.tramiteId),
        materiaId: parseInt(formData.materiaId),
        priorityId: parseInt(formData.priorityId),
        subject: formData.subject,
        description: formData.description,
        declaration: formData.declaration,
        cautionaryMeasures: formData.cautionaryMeasures,
        locationAddress: formData.locationAddress,
        locationZone: formData.locationZone,
        geoData: formData.geoData
      })

      const caseId = caseResponse.data.data.cas_id
      setNewCaseId(caseId)

      // 2. Subir archivos si hay
      if (files.length > 0) {
        const formDataFiles = new FormData()
        files.forEach(file => {
          formDataFiles.append('files', file)
        })
        formDataFiles.append('caseId', caseId)
        formDataFiles.append('type', 'evidence')

        await api.post('/documents/multiple', formDataFiles, {
          headers: { 
            'Content-Type': 'multipart/form-data'
          }
        })
      }

      setSuccess(true)
      
      // Redirigir después de 2 segundos
      setTimeout(() => {
        navigate(`/cases/${caseId}`)
      }, 2000)

    } catch (err) {
      console.error('Error creando caso:', err)
      setError(err.response?.data?.error || 'Error al crear el caso')
    } finally {
      setLoading(false)
    }
  }

  if (loadingCatalogs) {
    return (
      <div className="flex flex-col justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-amc-primary border-t-transparent mb-4"></div>
        <p className="text-gray-500">Cargando catálogos...</p>
      </div>
    )
  }

  if (success) {
    return (
      <div className="card text-center py-12 animate-fade-in">
        <svg className="w-16 h-16 mx-auto text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-2xl font-bold text-gray-800 mt-4">Caso Creado Exitosamente</h2>
        <p className="text-gray-600 mt-2">Serás redirigido al detalle del caso...</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Nuevo Caso</h1>
        <p className="text-gray-500">Completa el formulario para crear un nuevo requerimiento</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Datos básicos */}
        <div className="card">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Datos del Trámite</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Tipo de Trámite *</label>
              <select
                name="tramiteId"
                value={formData.tramiteId}
                onChange={handleChange}
                className="form-input"
                required
              >
                <option value="">Seleccionar trámite...</option>
                {catalogs.tramites.length > 0 ? (
                  catalogs.tramites.map((t) => (
                    <option key={t.tra_id} value={t.tra_id}>{t.tra_name}</option>
                  ))
                ) : (
                  <option disabled>No hay trámites disponibles</option>
                )}
              </select>
              <p className="text-xs text-gray-500 mt-1">{catalogs.tramites.length} trámites disponibles</p>
            </div>

            <div>
              <label className="form-label">Materia *</label>
              <select
                name="materiaId"
                value={formData.materiaId}
                onChange={handleChange}
                className="form-input"
                required
              >
                <option value="">Seleccionar materia...</option>
                {catalogs.materias.length > 0 ? (
                  catalogs.materias.map((m) => (
                    <option key={m.mat_id} value={m.mat_id}>{m.mat_name}</option>
                  ))
                ) : (
                  <option disabled>No hay materias disponibles</option>
                )}
              </select>
              <p className="text-xs text-gray-500 mt-1">{catalogs.materias.length} materias disponibles</p>
            </div>

            <div>
              <label className="form-label">Prioridad *</label>
              <select
                name="priorityId"
                value={formData.priorityId}
                onChange={handleChange}
                className="form-input"
                required
              >
                <option value="">Seleccionar prioridad...</option>
                {catalogs.priorities.map((p) => (
                  <option key={p.pri_id} value={p.pri_id}>{p.pri_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label className="form-label">Asunto/Delito *</label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              className="form-input"
              placeholder="Descripción breve del caso"
              required
            />
          </div>

          <div className="mt-4">
            <label className="form-label">Descripción Detallada *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="form-input min-h-[120px]"
              placeholder="Describe detalladamente los hechos..."
              required
            />
          </div>
        </div>

        {/* Ubicación */}
        <div className="card">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Ubicación del Incidente</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="form-label">Dirección</label>
              <input
                type="text"
                name="locationAddress"
                value={formData.locationAddress}
                onChange={handleChange}
                className="form-input"
                placeholder="Dirección exacta del incidente"
              />
            </div>

            <div>
              <label className="form-label">Zona del DMQ</label>
              <select
                name="locationZone"
                value={formData.locationZone}
                onChange={handleChange}
                className="form-input"
              >
                <option value="">Seleccionar zona...</option>
                {catalogs.zonas.map((z) => (
                  <option key={z.zon_id} value={z.zon_name}>{z.zon_name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Mapa Interactivo */}
          <div className="mt-4">
            <label className="form-label flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              Ubicación en el Mapa
            </label>
            
            <div className="border-2 border-gray-200 rounded-xl overflow-hidden bg-gray-50">
              {formData.geoData ? (
                <div className="relative">
                  <iframe
                    width="100%"
                    height="250"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${formData.geoData.longitude - 0.01},${formData.geoData.latitude - 0.01},${formData.geoData.longitude + 0.01},${formData.geoData.latitude + 0.01}&layer=mapnik&marker=${formData.geoData.latitude},${formData.geoData.longitude}`}
                    className="w-full"
                    title="Ubicación del caso"
                  />
                  <div className="absolute top-2 right-2 flex gap-2">
                    <button
                      type="button"
                      onClick={getCurrentLocation}
                      disabled={geoLoading}
                      className="bg-white px-3 py-1 rounded-lg shadow text-sm font-medium text-blue-600 hover:bg-blue-50 flex items-center gap-1"
                    >
                      {geoLoading ? (
                        <span className="animate-spin">⟳</span>
                      ) : (
                        <span>⟳</span>
                      )}
                      Actualizar
                    </button>
                    <button
                      type="button"
                      onClick={clearLocation}
                      className="bg-white px-3 py-1 rounded-lg shadow text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      ✕ Limpiar
                    </button>
                  </div>
                  <div className="bg-green-500 text-white px-4 py-2 flex items-center gap-2">
                    <span className="animate-pulse">●</span>
                    <span className="font-medium">Ubicación activa</span>
                    <span className="text-green-100 text-sm">
                      {formData.geoData.latitude.toFixed(6)}, {formData.geoData.longitude.toFixed(6)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <p className="text-gray-500 mb-4">Sin ubicación definida</p>
                  <button
                    type="button"
                    onClick={getCurrentLocation}
                    disabled={geoLoading}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                  >
                    {geoLoading ? (
                      <>
                        <span className="animate-spin">⟳</span>
                        Obteniendo ubicación...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Activar Geolocalización
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Declaración */}
        <div className="card">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Declaración y Medidas</h2>
          
          <div className="space-y-4">
            <div>
              <label className="form-label">Declaración del Denunciante</label>
              <textarea
                name="declaration"
                value={formData.declaration}
                onChange={handleChange}
                className="form-input min-h-[100px]"
                placeholder="Declare bajo juramento la veracidad de los hechos..."
              />
            </div>

            <div>
              <label className="form-label">Medidas Cautelares Solicitadas</label>
              <textarea
                name="cautionaryMeasures"
                value={formData.cautionaryMeasures}
                onChange={handleChange}
                className="form-input min-h-[80px]"
                placeholder="Indique las medidas que solicita..."
              />
            </div>
          </div>
        </div>

        {/* Archivos */}
        <div className="card">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Evidencia Adjunta</h2>
          
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <input
              type="file"
              id="files"
              multiple
              onChange={handleFileChange}
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.gif,.mp4,.mov,.mp3,.wav,.doc,.docx"
            />
            <label htmlFor="files" className="cursor-pointer">
              <svg className="w-12 h-12 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="mt-2 text-sm text-gray-600">
                <span className="text-amc-secondary font-medium">Haz clic para subir</span> o arrastra archivos aquí
              </p>
              <p className="text-xs text-gray-500 mt-1">
                PDF, imágenes, video o audio (máx. 50MB por archivo)
              </p>
            </label>
            
            {files.length > 0 && (
              <div className="mt-4 text-left">
                <p className="text-sm font-medium text-gray-700">{files.length} archivo(s) seleccionado(s):</p>
                <ul className="mt-2 space-y-1">
                  {files.map((file, index) => (
                    <li key={index} className="text-sm text-gray-600 flex items-center gap-2">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      {file.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Botones */}
        <div className="flex justify-end gap-4">
          <button
            type="button"
            onClick={() => navigate('/cases')}
            className="btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn-primary flex items-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Creando...
              </>
            ) : (
              'Crear Caso'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}

export default NewCase
