import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import axios from 'axios'

function Profile() {
  const { user, token, updateUser } = useAuth()
  
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    contactEmail: user?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })
  
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [activeTab, setActiveTab] = useState('profile')

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleProfileUpdate = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })

    try {
      const response = await axios.put('/api/users/profile', {
        fullName: formData.fullName
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      updateUser({ fullName: formData.fullName })
      setMessage({ type: 'success', text: 'Perfil actualizado exitosamente' })
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al actualizar perfil' })
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    
    if (formData.newPassword !== formData.confirmPassword) {
      setMessage({ type: 'error', text: 'Las contraseñas no coinciden' })
      return
    }

    if (formData.newPassword.length < 6) {
      setMessage({ type: 'error', text: 'La contraseña debe tener al menos 6 caracteres' })
      return
    }

    setLoading(true)
    setMessage({ type: '', text: '' })

    try {
      await axios.post('/api/auth/change-password', {
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      setMessage({ type: 'success', text: 'Contraseña actualizada exitosamente' })
      setFormData(prev => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      }))
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al cambiar contraseña' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Mi Perfil</h1>
        <p className="text-gray-500">Gestiona tu información personal</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-6 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'profile'
              ? 'border-amc-primary text-amc-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Datos Personales
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`px-6 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'security'
              ? 'border-amc-primary text-amc-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Seguridad
        </button>
      </div>

      {/* Mensaje */}
      {message.text && (
        <div className={`px-4 py-3 rounded-lg ${
          message.type === 'success' 
            ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
            : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {message.text}
        </div>
      )}

      {/* Tab: Perfil */}
      {activeTab === 'profile' && (
        <div className="card">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-20 h-20 bg-amc-primary rounded-full flex items-center justify-center text-white text-2xl font-bold">
              {user?.fullName?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">{user?.fullName}</h2>
              <p className="text-gray-500">{user?.institution}</p>
            </div>
          </div>

          <form onSubmit={handleProfileUpdate} className="space-y-4">
            <div>
              <label className="form-label">Nombre Completo</label>
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                className="form-input"
                required
              />
            </div>

            <div>
              <label className="form-label">Correo Electrónico</label>
              <input
                type="email"
                value={user?.email}
                className="form-input bg-gray-100"
                disabled
              />
              <p className="text-xs text-gray-500 mt-1">El correo no puede ser modificado</p>
            </div>

            <div>
              <label className="form-label">Nombre de Usuario</label>
              <input
                type="text"
                value={user?.username}
                className="form-input bg-gray-100"
                disabled
              />
            </div>

            <div>
              <label className="form-label">Rol</label>
              <input
                type="text"
                value={user?.role === 'superadmin' ? 'Administrador' : user?.role}
                className="form-input bg-gray-100"
                disabled
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </form>
        </div>
      )}

      {/* Tab: Seguridad */}
      {activeTab === 'security' && (
        <div className="card">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Cambiar Contraseña</h2>
          
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="form-label">Contraseña Actual</label>
              <input
                type="password"
                name="currentPassword"
                value={formData.currentPassword}
                onChange={handleChange}
                className="form-input"
                required
              />
            </div>

            <div>
              <label className="form-label">Nueva Contraseña</label>
              <input
                type="password"
                name="newPassword"
                value={formData.newPassword}
                onChange={handleChange}
                className="form-input"
                placeholder="Mínimo 6 caracteres"
                required
              />
            </div>

            <div>
              <label className="form-label">Confirmar Nueva Contraseña</label>
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                className="form-input"
                placeholder="Repita la nueva contraseña"
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Cambiando...' : 'Cambiar Contraseña'}
            </button>
          </form>
        </div>
      )}

      {/* Información de la cuenta */}
      <div className="card bg-gray-50">
        <h2 className="text-lg font-bold text-gray-800 mb-4">Información de la Cuenta</h2>
        
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-gray-500">ID de Usuario</dt>
            <dd className="font-medium">{user?.id}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Institución</dt>
            <dd className="font-medium">{user?.institution}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Último Acceso</dt>
            <dd className="font-medium">Ahora mismo</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

export default Profile
