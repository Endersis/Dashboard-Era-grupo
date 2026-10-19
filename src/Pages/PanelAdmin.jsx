import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'

import Dashboard from './Dashboard'

// FUNCIÓN UNIVERSAL PARA LEER PROYECTOS ASIGNADOS DESDE COLUMNA TEXT O JSON
const parsearProyectos = (dato) => {
  if (!dato) return [];
  if (Array.isArray(dato)) return dato;
  if (typeof dato === 'string') {
    try {
      const parsed = JSON.parse(dato);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      return dato.replace(/^\{|\}$/g, '').split(',').map(s => s.replace(/^"\vert{}"$/g, '').trim()).filter(Boolean);
    }
  }
  return [];
}

export default function PanelAdmin() {
  const [vistaActiva, setVistaActiva] = useState('gestion')

  const [pmActual, setPmActual] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const [usuarios, setUsuarios] = useState([])
  const [empresasCatalogo, setEmpresasCatalogo] = useState([])
  const [proyectos, setProyectos] = useState([]) 

  const [isEmpresaModalOpen, setIsEmpresaModalOpen] = useState(false)
  const [nuevaEmpresaNombre, setNuevaEmpresaNombre] = useState('')
  const [archivoLogo, setArchivoLogo] = useState(null)

  const [isEditLogoModalOpen, setIsEditLogoModalOpen] = useState(false)
  const [empresaEditandoLogo, setEmpresaEditandoLogo] = useState(null)
  const [nuevoArchivoLogo, setNuevoArchivoLogo] = useState(null)

  const [isAsociarModalOpen, setIsAsociarModalOpen] = useState(false)
  const [empresaDestino, setEmpresaDestino] = useState('')
  const [usuarioSeleccionadoId, setUsuarioSeleccionadoId] = useState('')

  const [isUserModalOpen, setIsUserModalOpen] = useState(false)
  const [usuarioEditando, setUsuarioEditando] = useState(null)
  
  const [isCrearUserModalOpen, setIsCrearUserModalOpen] = useState(false)
  const [nuevoUsuarioCredenciales, setNuevoUsuarioCredenciales] = useState({ email: '', password: '' })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: perfil } = await supabase.from('perfiles').select('rol').eq('id', user.id).single()
      
      if (perfil?.rol !== 'admin' && perfil?.rol !== 'project_manager') {
        alert('Acceso denegado. Solo Project Managers.')
        navigate('/')
        return
      }
      setPmActual(user)

      const { data: perfilesData } = await supabase.from('perfiles').select('*').order('email')
      const usuariosNormalizados = (perfilesData || []).map(u => ({
        ...u,
        proyectos_asignados: parsearProyectos(u.proyectos_asignados)
      }))
      setUsuarios(usuariosNormalizados)

      const { data: empData } = await supabase.from('empresas').select('*').order('nombre')
      setEmpresasCatalogo(empData || [])

      const { data: projData } = await supabase.from('proyectos').select('*')
      setProyectos(projData || [])

    } catch (error) {
      console.error('Error cargando datos del Project Manager:', error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

  const subirLogoABucket = async (file, nombreEmpresa) => {
    if (!file) return null
    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${nombreEmpresa.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(fileName, file)

      if (uploadError) throw uploadError

      const { data } = supabase.storage.from('logos').getPublicUrl(fileName)
      return data.publicUrl
    } catch (error) {
      console.error('Error subiendo logo:', error.message)
      alert('Error al subir el logo: ' + error.message)
      return null
    }
  }

  const handleCrearEmpresa = async (e) => {
    e.preventDefault()
    if (!nuevaEmpresaNombre.trim()) return
    try {
      let logoUrl = ''
      if (archivoLogo) logoUrl = await subirLogoABucket(archivoLogo, nuevaEmpresaNombre.trim())

      const { error } = await supabase.from('empresas').insert([{ 
        nombre: nuevaEmpresaNombre.trim(),
        logo_url: logoUrl || null
      }])

      if (error) throw error

      setIsEmpresaModalOpen(false)
      setNuevaEmpresaNombre('')
      setArchivoLogo(null)
      fetchData()
      alert('Empresa creada con éxito')
    } catch (error) { 
      alert('Hubo un error al crear la empresa: ' + error.message) 
    }
  }

  const handleEliminarEmpresa = async (idEmpresa, nombreEmpresa) => {
    if (proyectos.some(p => p.empresa === nombreEmpresa)) return alert(`Operación denegada. No se puede eliminar la empresa porque tiene proyectos asignados.`)
    if (usuarios.some(u => u.empresa === nombreEmpresa)) return alert(`Operación denegada. No se puede eliminar la empresa porque hay usuarios vinculados.`)
    if (!window.confirm(`Estás a punto de eliminar la empresa. ¿Deseas continuar?`)) return

    try {
      const { error } = await supabase.from('empresas').delete().eq('id', idEmpresa)
      if (error) throw error
      fetchData()
      alert('Empresa eliminada con éxito del catálogo.')
    } catch (error) {
      alert('Hubo un error al eliminar la empresa: ' + error.message)
    }
  }

  const abrirModalEditarLogo = (empresa) => {
    setEmpresaEditandoLogo(empresa)
    setNuevoArchivoLogo(null)
    setIsEditLogoModalOpen(true)
  }

  const handleActualizarLogo = async (e) => {
    e.preventDefault()
    if (!nuevoArchivoLogo) return alert("Por favor selecciona un archivo de imagen.")
    try {
      const logoUrl = await subirLogoABucket(nuevoArchivoLogo, empresaEditandoLogo.nombre)
      if (!logoUrl) throw new Error("No se pudo obtener la URL de la imagen.")

      const { error } = await supabase.from('empresas').update({ logo_url: logoUrl }).eq('id', empresaEditandoLogo.id)
      if (error) throw error

      setIsEditLogoModalOpen(false)
      setEmpresaEditandoLogo(null)
      setNuevoArchivoLogo(null)
      fetchData()
      alert('Logo actualizado exitosamente')
    } catch (error) {
      alert('Hubo un error al actualizar el logo: ' + error.message)
    }
  }

  const abrirModalAsociar = (nombreEmpresa) => {
    setEmpresaDestino(nombreEmpresa)
    setUsuarioSeleccionadoId('')
    setIsAsociarModalOpen(true)
  }

  const handleAsociarCliente = async (e) => {
    e.preventDefault()
    if (!usuarioSeleccionadoId) return
    try {
      const { error } = await supabase.from('perfiles').update({ empresa: empresaDestino, rol: 'cliente' }).eq('id', usuarioSeleccionadoId)
      if (error) throw error
      setUsuarios(prev => prev.map(u => u.id === usuarioSeleccionadoId ? { ...u, empresa: empresaDestino, rol: 'cliente' } : u))
      setIsAsociarModalOpen(false)
      fetchData()
      alert('Cliente asociado exitosamente')
    } catch (error) { alert('Error al asociar el cliente.') }
  }

  const abrirModalUsuario = (user) => {
    setUsuarioEditando({ 
      ...user, 
      // Agregamos los valores por defecto asegurando que los nuevos módulos existan
      vistas_dashboard: user.vistas_dashboard || { 
        ver_mapa: true, ver_tarjetas: true, ver_dona: true, 
        ver_barras: true, ver_tabla: true, ver_comentarios: true, ver_reportes: true 
      },
      proyectos_asignados: parsearProyectos(user.proyectos_asignados)
    })
    setIsUserModalOpen(true)
  }

  const handleUserChange = (e) => {
    if (e.target.name === 'empresa') {
      setUsuarioEditando({ ...usuarioEditando, [e.target.name]: e.target.value, proyectos_asignados: [] })
    } else {
      setUsuarioEditando({ ...usuarioEditando, [e.target.name]: e.target.value })
    }
  }
  
  const handleCheckboxChange = (e) => setUsuarioEditando({
    ...usuarioEditando, vistas_dashboard: { ...usuarioEditando.vistas_dashboard, [e.target.name]: e.target.checked }
  })

  const handleProyectoToggle = (tituloMacro) => {
    const asignados = parsearProyectos(usuarioEditando.proyectos_asignados);
    if (asignados.includes(tituloMacro)) {
      setUsuarioEditando({ ...usuarioEditando, proyectos_asignados: asignados.filter(t => t !== tituloMacro) });
    } else {
      setUsuarioEditando({ ...usuarioEditando, proyectos_asignados: [...asignados, tituloMacro] });
    }
  }

  const handleGuardarUsuario = async (e) => {
    e.preventDefault()
    try {
      const listaLimpia = usuarioEditando.rol === 'cliente' ? parsearProyectos(usuarioEditando.proyectos_asignados) : [];
      const payloadEmpresa = usuarioEditando.rol === 'cliente' ? usuarioEditando.empresa : null;
      const textoParaSupabase = JSON.stringify(listaLimpia);

      const { data, error } = await supabase.from('perfiles').update({
        rol: usuarioEditando.rol,
        empresa: payloadEmpresa,
        proyectos_asignados: textoParaSupabase,
        vistas_dashboard: usuarioEditando.vistas_dashboard
      }).eq('id', usuarioEditando.id).select()
      
      if (error) throw error
      if (!data || data.length === 0) return alert('Advertencia de Seguridad: Supabase bloqueó la actualización. Revisa las políticas RLS de tu tabla "perfiles".');

      setUsuarios(prev => prev.map(u => 
        u.id === usuarioEditando.id 
          ? { ...u, rol: usuarioEditando.rol, empresa: payloadEmpresa, proyectos_asignados: listaLimpia, vistas_dashboard: usuarioEditando.vistas_dashboard }
          : u
      ))

      setIsUserModalOpen(false)
      fetchData()
      alert('Perfil de usuario actualizado exitosamente.')
    } catch (error) { alert('Error al actualizar el usuario: ' + error.message) }
  }

  const handleCrearNuevoUsuario = async (e) => {
    e.preventDefault()
    try {
      const { error } = await supabase.auth.signUp({ email: nuevoUsuarioCredenciales.email, password: nuevoUsuarioCredenciales.password })
      if (error) throw error
      alert('Usuario creado. Tu sesión se cerró automáticamente para aplicar los permisos correctamente.')
      navigate('/')
    } catch (error) { alert('Error al crear usuario: ' + error.message) }
  }

  const handleEliminarUsuario = async (id) => {
    if (!window.confirm('¿Estás seguro de eliminar el perfil público de este usuario?')) return
    try {
      const { error } = await supabase.from('perfiles').delete().eq('id', id)
      if (error) throw error
      fetchData()
    } catch (error) {
      alert('Error al eliminar usuario: ' + error.message)
    }
  }

  const pms = usuarios.filter(u => u.rol === 'admin' || u.rol === 'project_manager')
  const operativos = usuarios.filter(u => u.rol === 'usuario' || u.rol === 'operativo')
  const clientes = usuarios.filter(u => u.rol === 'cliente')
  const clientesSinEmpresa = clientes.filter(c => !c.empresa)

  if (loading) return <div style={{ padding: '30px' }}>Cargando Panel de Project Manager...</div>

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', backgroundColor: '#e9ecef', minHeight: '100vh' }}>
      
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: '#003366', color: 'white', padding: '15px 20px', borderRadius: '8px', gap: '15px' }}>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '20px' }}>
          <h2 style={{ margin: 0, color: 'white', fontSize: '20px' }}>Centro de Mando</h2>
          
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button 
              onClick={() => setVistaActiva('gestion')} 
              style={{ padding: '6px 12px', backgroundColor: vistaActiva === 'gestion' ? '#17a2b8' : 'transparent', color: 'white', border: vistaActiva === 'gestion' ? 'none' : '1px solid white', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Panel Project Manager
            </button>
            <button 
              onClick={() => setVistaActiva('dashboard')} 
              style={{ padding: '6px 12px', backgroundColor: vistaActiva === 'dashboard' ? '#17a2b8' : 'transparent', color: 'white', border: vistaActiva === 'dashboard' ? 'none' : '1px solid white', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Ver Dashboard
            </button>
            <button 
              onClick={() => navigate('/panel-usuarios')} 
              style={{ padding: '6px 12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Ir a Operativo
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <span style={{ fontSize: '14px' }}>PM: {pmActual?.email}</span>
          <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cerrar Sesión</button>
        </div>
      </div>

      {vistaActiva === 'dashboard' ? (
        <Dashboard modoEmbebido={true} />
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '15px', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, color: '#333' }}>Gestión de Accesos y Cuentas</h3>
            <button onClick={() => setIsCrearUserModalOpen(true)} style={{ padding: '10px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Crear Nuevo Usuario</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', overflowX: 'auto' }}>
              <h4 style={{ margin: '0 0 15px 0', color: '#0083C8' }}>Project Managers</h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', minWidth: '250px' }}>
                <tbody>
                  {pms.map(u => (
                    <tr key={u.id} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '10px' }}>{u.email}</td>
                      <td style={{ padding: '10px', textAlign: 'right' }}>
                        <button onClick={() => abrirModalUsuario(u)} style={{ padding: '4px 8px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Editar Rol</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', overflowX: 'auto' }}>
              <h4 style={{ margin: '0 0 15px 0', color: '#003366' }}>Equipo Operativo (Solo lectura)</h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', minWidth: '250px' }}>
                <tbody>
                  {operativos.map(u => (
                    <tr key={u.id} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '10px' }}>{u.email}</td>
                      <td style={{ padding: '10px', textAlign: 'right' }}>
                        <button onClick={() => abrirModalUsuario(u)} style={{ padding: '4px 8px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Editar Rol</button>
                      </td>
                    </tr>
                  ))}
                  {operativos.length === 0 && <tr><td style={{ padding: '10px', color: '#666', fontStyle: 'italic' }}>No hay usuarios operativos registrados.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '30px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h4 style={{ margin: 0, color: '#003366', fontSize: '18px' }}>2. Clientes y Empresas</h4>
              <button onClick={() => setIsEmpresaModalOpen(true)} style={{ padding: '8px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Crear Nueva Empresa</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
              {empresasCatalogo.map(emp => {
                const clientesDeEstaEmpresa = clientes.filter(c => c.empresa === emp.nombre)
                return (
                  <div key={emp.id} style={{ border: '1px solid #dee2e6', borderRadius: '8px', padding: '15px', backgroundColor: '#f8f9fa' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: '2px solid #003366', paddingBottom: '8px' }}>
                      <h5 style={{ margin: 0, fontSize: '16px', color: '#333' }}>
                        {emp.nombre}
                      </h5>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {emp.logo_url && (
                          <img src={emp.logo_url} alt={`Logo ${emp.nombre}`} style={{ maxHeight: '30px', maxWidth: '80px', objectFit: 'contain' }} />
                        )}
                        <button onClick={() => abrirModalEditarLogo(emp)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', color: '#007bff' }} title="Actualizar Logo">Editar Logo</button>
                        <button onClick={() => handleEliminarEmpresa(emp.id, emp.nombre)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', color: '#dc3545' }} title="Eliminar Empresa">Eliminar</button>
                      </div>
                    </div>
                    
                    {clientesDeEstaEmpresa.length === 0 ? (
                      <p style={{ fontSize: '12px', color: '#6c757d', fontStyle: 'italic' }}>No hay correos asociados a esta empresa.</p>
                    ) : (
                      <div style={{ marginBottom: '15px', display: 'grid', gap: '8px' }}>
                        {clientesDeEstaEmpresa.map(c => {
                          const listaProyectos = parsearProyectos(c.proyectos_asignados);
                          
                          return (
                            <div key={c.id} style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'white', padding: '8px', borderRadius: '4px', border: '1px solid #eee', fontSize: '13px' }}>
                              <div style={{ overflow: 'hidden' }}>
                                <span style={{ fontWeight: 'bold', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#333' }}>
                                   {c.email}
                                </span>
                                <span style={{ fontSize: '11px', color: listaProyectos.length > 0 ? '#28a745' : '#dc3545', fontWeight: 'bold', display: 'block', marginTop: '2px' }}>
                                   Acceso: {listaProyectos.length > 0 ? listaProyectos.join(', ') : 'Sin proyectos asignados'}
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: '10px', flexShrink: 0 }}>
                                <button onClick={() => abrirModalUsuario(c)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '12px', color: '#007bff', fontWeight: 'bold' }}>Configurar</button>
                                <button onClick={() => handleEliminarUsuario(c.id)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '12px', color: '#dc3545' }}>Borrar</button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                    <button onClick={() => abrirModalAsociar(emp.nombre)} style={{ width: '100%', padding: '8px', backgroundColor: '#0083C8', color: 'white', border: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>+ Asociar correo a empresa</button>
                  </div>
                )
              })}

              <div style={{ border: '1px dashed #dc3545', borderRadius: '8px', padding: '15px', backgroundColor: '#fff5f5' }}>
                <h5 style={{ margin: '0 0 15px 0', fontSize: '16px', color: '#dc3545', borderBottom: '2px solid #dc3545', paddingBottom: '5px' }}>
                  Correos sin asignar
                </h5>
                {clientesSinEmpresa.length === 0 ? (
                  <p style={{ fontSize: '12px', color: '#6c757d', fontStyle: 'italic' }}>Todos los correos tienen asignación.</p>
                ) : (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {clientesSinEmpresa.map(c => (
                      <div key={c.id} style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'white', padding: '8px', borderRadius: '4px', border: '1px solid #eee', fontSize: '13px' }}>
                        <span style={{ fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.email}</span>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button onClick={() => abrirModalUsuario(c)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '12px', color: '#007bff' }}>Asignar Rol</button>
                          <button onClick={() => handleEliminarUsuario(c.id)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '12px', color: '#dc3545' }}>Borrar</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <p style={{ fontSize: '11px', color: '#dc3545', marginTop: '10px' }}>Usa el botón "Asociar correo a empresa" en las cajas de arriba para organizar estos correos.</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* --- MODALES --- */}

      {isEmpresaModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '400px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px', color: '#003366' }}>Crear Nueva Empresa</h3>
            <form onSubmit={handleCrearEmpresa}>
              <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Nombre de la Empresa</label>
                <input type="text" required value={nuevaEmpresaNombre} onChange={(e) => setNuevaEmpresaNombre(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box', marginTop: '5px' }} />
              </div>
              <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Logo de la Empresa (Opcional)</label>
                <input type="file" accept="image/png, image/jpeg, image/svg+xml, image/webp" onChange={(e) => setArchivoLogo(e.target.files[0])} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box', marginTop: '5px' }} />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => { setIsEmpresaModalOpen(false); setArchivoLogo(null); }} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Empresa</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditLogoModalOpen && empresaEditandoLogo && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '400px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px', color: '#003366' }}>Actualizar Logo</h3>
            <form onSubmit={handleActualizarLogo}>
              <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Selecciona la nueva imagen</label>
                <input type="file" accept="image/png, image/jpeg, image/svg+xml, image/webp" required onChange={(e) => setNuevoArchivoLogo(e.target.files[0])} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box', marginTop: '5px' }} />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => { setIsEditLogoModalOpen(false); setNuevoArchivoLogo(null); setEmpresaEditandoLogo(null); }} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#0083C8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAsociarModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '400px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', color: '#17a2b8' }}>Asociar Cliente</h3>
            <form onSubmit={handleAsociarCliente}>
              <select required value={usuarioSeleccionadoId} onChange={(e) => setUsuarioSeleccionadoId(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}>
                <option value="">Selecciona un usuario</option>
                {usuarios.filter(u => u.rol !== 'admin' && u.rol !== 'project_manager' && u.rol !== 'usuario' && u.rol !== 'operativo').map(u => (
                  <option key={u.id} value={u.id}>{u.email} {u.empresa ? `(Ya está en ${u.empresa})` : ''}</option>
                ))}
              </select>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => setIsAsociarModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Asociar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCrearUserModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '400px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Crear Nuevo Usuario</h3>
            <form onSubmit={handleCrearNuevoUsuario} style={{ display: 'grid', gap: '15px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Correo Electronico</label>
                <input type="email" required value={nuevoUsuarioCredenciales.email} onChange={(e) => setNuevoUsuarioCredenciales({...nuevoUsuarioCredenciales, email: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Contrasena</label>
                <input type="text" required value={nuevoUsuarioCredenciales.password} onChange={(e) => setNuevoUsuarioCredenciales({...nuevoUsuarioCredenciales, password: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setIsCrearUserModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Crear Usuario</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isUserModalOpen && usuarioEditando && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Configurar Perfil <br/><span style={{color: '#007bff', fontSize: '18px'}}>{usuarioEditando.email}</span></h3>
            <form onSubmit={handleGuardarUsuario} style={{ display: 'grid', gap: '15px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>Rol en el Sistema</label>
                <select name="rol" value={usuarioEditando.rol} onChange={handleUserChange} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  <option value="cliente">Cliente</option>
                  <option value="operativo">Operativo (Solo Lectura)</option>
                  <option value="project_manager">Project Manager</option>
                </select>
              </div>
              
              {usuarioEditando.rol === 'cliente' && (
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>Empresa Asignada</label>
                  <select name="empresa" value={usuarioEditando.empresa || ''} onChange={handleUserChange} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="">Quitar Empresa</option>
                    {empresasCatalogo.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                  </select>
                </div>
              )}

              {usuarioEditando.rol === 'cliente' && usuarioEditando.empresa && (
                <div style={{ padding: '15px', backgroundColor: '#e7f3ff', border: '1px solid #b6d4fe', borderRadius: '4px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 'bold', display: 'block', marginBottom: '10px', color: '#084298' }}>Proyectos Permitidos (Túnel de Acceso)</label>
                  <p style={{ fontSize: '11px', color: '#666', marginBottom: '15px', marginTop: '-5px' }}>Selecciona los proyectos que este usuario podrá visualizar. Si no seleccionas ninguno, el usuario verá el dashboard vacío.</p>
                  
                  {Array.from(new Set(proyectos.filter(p => p.empresa === usuarioEditando.empresa).map(p => p.titulo))).map(tituloMacro => {
                    const asignadosSeguros = parsearProyectos(usuarioEditando.proyectos_asignados);
                    return (
                     <label key={tituloMacro} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', fontSize: '14px', cursor: 'pointer' }}>
                       <input type="checkbox" checked={asignadosSeguros.includes(tituloMacro)} onChange={() => handleProyectoToggle(tituloMacro)} style={{ transform: 'scale(1.2)' }} /> 
                       {tituloMacro}
                     </label>
                    )
                  })}
                  
                  {Array.from(new Set(proyectos.filter(p => p.empresa === usuarioEditando.empresa).map(p => p.titulo))).length === 0 && (
                      <span style={{fontSize: '12px', color: '#dc3545', fontStyle: 'italic'}}>No hay proyectos registrados para esta empresa aún.</span>
                  )}
                </div>
              )}

              {usuarioEditando.rol === 'cliente' && (
                <div style={{ padding: '15px', backgroundColor: '#f8f9fa', border: '1px solid #dee2e6', borderRadius: '4px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>Ocultar/Mostrar Módulos del Dashboard</label>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_mapa" checked={usuarioEditando.vistas_dashboard.ver_mapa !== false} onChange={handleCheckboxChange} /> Mapa Interactivo</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_tarjetas" checked={usuarioEditando.vistas_dashboard.ver_tarjetas !== false} onChange={handleCheckboxChange} /> Tarjetas de Frentes</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_dona" checked={usuarioEditando.vistas_dashboard.ver_dona !== false} onChange={handleCheckboxChange} /> Dona de Avance Global</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_barras" checked={usuarioEditando.vistas_dashboard.ver_barras !== false} onChange={handleCheckboxChange} /> Gráfica de Barras</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_tabla" checked={usuarioEditando.vistas_dashboard.ver_tabla !== false} onChange={handleCheckboxChange} /> Listado de Control</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_comentarios" checked={usuarioEditando.vistas_dashboard.ver_comentarios !== false} onChange={handleCheckboxChange} /> Panel Comentarios</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}><input type="checkbox" name="ver_reportes" checked={usuarioEditando.vistas_dashboard.ver_reportes !== false} onChange={handleCheckboxChange} /> Botón Generar PDF</label>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setIsUserModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}