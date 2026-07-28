import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) throw authError

      const { data: perfilData, error: perfilError } = await supabase
        .from('perfiles')
        .select('rol')
        .eq('id', authData.user.id)
        .single()

      if (perfilError) throw perfilError

      // ¡El Enrutador Inteligente! Redirigir según el rol
      if (perfilData.rol === 'admin') {
        navigate('/panel-admin')
      } else if (perfilData.rol === 'usuario') {
        navigate('/panel-usuarios')
      } else {
        navigate('/dashboard')
      }

    } catch (error) {
      console.error('Error en login:', error.message)
      setError('Correo o contraseña incorrectos, o hubo un problema al validar tu perfil.')
    } finally {
      setLoading(false)
    }
  }

  return (
    // Agregamos flexDirection: 'column' para que el logo y el cuadro se apilen verticalmente
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: '#f4f6f9', padding: '20px' }}>
      
      {/* --- LOGO POR FUERA, MÁS GRANDE Y CENTRADO --- */}
      <div style={{ marginBottom: '20px', textAlign: 'center', width: '100%', maxWidth: '400px' }}>
        <img 
          src="/logo.png" 
          alt="Logo de Era Group" 
          style={{ width: '100%', maxWidth: '300px', height: 'auto', display: 'block', margin: '0 auto' }} 
        />
      </div>
      {/* --------------------------------------------- */}

      {/* --- CAJA BLANCA DEL LOGIN --- */}
      <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', width: '100%', maxWidth: '400px' }}>
        
        <h2 style={{ textAlign: 'center', color: '#333', marginTop: 0, marginBottom: '30px' }}>Iniciar Sesión</h2>
        
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '5px', color: '#666', fontSize: '14px', fontWeight: '500' }}>Correo Electrónico</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
              style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '5px', color: '#666', fontSize: '14px', fontWeight: '500' }}>Contraseña</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
              style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            />
          </div>

          {error && <p style={{ color: '#dc3545', fontSize: '14px', margin: 0, textAlign: 'center' }}>{error}</p>}
          
          <button 
            type="submit" 
            disabled={loading} 
            style={{ width: '100%', padding: '12px', backgroundColor: '#0056b3', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px', marginTop: '10px', fontWeight: 'bold' }}
          >
            {loading ? 'Validando...' : 'Entrar'}
          </button>
        </form>
      </div>

    </div>
  )
}