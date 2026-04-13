/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Colores oficiales de la AMC
        'amc': {
          'primary': '#1E3A8A',      // Azul oscuro AMC
          'secondary': '#3B82F6',    // Azul claro
          'accent': '#F59E0B',       // Amarillo/Ámbar
          'success': '#10B981',      // Verde éxito
          'danger': '#EF4444',       // Rojo error
          'warning': '#F59E0B',      // Amarillo warning
          'dark': '#1E293B',         // Gris oscuro
          'light': '#F8FAFC',        // Gris muy claro
        }
      }
    },
  },
  plugins: [],
}
