import { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'

// Crear contexto de autenticación
const AuthContext = createContext(null)

// URL base del API Gateway (usar /api para que Vite proxy lo maneje)
const API_URL = '/api'

export function AuthProvider({ children }) {
  // Estado para almacenar datos del usuario
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Configurar axios con interceptores
  useEffect(() => {
    const api = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // Interceptor para agregar token a todas las peticiones
    api.interceptors.request.use(
      (config) => {
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // Interceptor para manejar respuestas de error
    api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          logout()
        }
        return Promise.reject(error)
      }
    )

    // Verificar token al cargar la aplicación
    if (token) {
      verifyToken()
    } else {
      setLoading(false)
    }
  }, [token])

  // Función para verificar si el token es válido
  const verifyToken = async () => {
    try {
      const response = await axios.get(`${API_URL}/auth/verify`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setUser(response.data.user)
      setError(null)
    } catch (err) {
      console.error('Token inválido:', err)
      logout()
    } finally {
      setLoading(false)
    }
  }

  // Función para iniciar sesión
  const login = async (email, password) => {
    try {
      setError(null)
      const response = await axios.post(`${API_URL}/auth/login`, {
        email,
        password
      })
      
      const { user: userData, token: newToken } = response.data
      
      // Guardar token en localStorage
      localStorage.setItem('token', newToken)
      setToken(newToken)
      setUser(userData)
      
      return { success: true }
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Error al iniciar sesión'
      setError(errorMessage)
      return { success: false, error: errorMessage }
    }
  }

  // Función para registrar usuario
  const register = async (userData) => {
    try {
      setError(null)
      const response = await axios.post(`${API_URL}/auth/register`, userData)
      
      const { user: newUser, token: newToken } = response.data
      
      // Guardar token en localStorage
      localStorage.setItem('token', newToken)
      setToken(newToken)
      setUser(newUser)
      
      return { success: true }
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Error al registrar usuario'
      setError(errorMessage)
      return { success: false, error: errorMessage }
    }
  }

  // Función para cerrar sesión
  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
    setError(null)
  }

  // Función para actualizar datos del usuario
  const updateUser = (userData) => {
    setUser(prev => ({ ...prev, ...userData }))
  }

  // Valor del contexto
  const value = {
    user,
    token,
    loading,
    error,
    login,
    register,
    logout,
    updateUser,
    isAuthenticated: !!token && !!user
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// Hook personalizado para usar el contexto de autenticación
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider')
  }
  return context
}
