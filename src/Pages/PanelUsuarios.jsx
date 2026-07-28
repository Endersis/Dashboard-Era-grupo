import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'

const ESTADOS_MEXICO = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
]

// Catálogo base de fases
const TIPOS_FASES = ['Site', 'Cableado', 'Canalizacion', 'CCTV', 'Fibra', 'Control de acceso']

export default function PanelUsuarios() {
  const [proyectos, setProyectos] = useState([])
  const [empresasLista, setEmpresasLista] = useState([]) // 🏢 Lista dinámica desde Supabase
  const [usuarioActual, setUsuarioActual] = useState(null)
  const [loading, setLoading] = useState(true)
  
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [nuevoProyecto, setNuevoProyecto] = useState({
    titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
    ciudad: ESTADOS_MEXICO[0], empresa: '',
    fecha_inicio: '', fecha_corte: '', prioridad: 'Media',
    dependencia: '', email_cliente: '', url_reportes: ''
  })
  
  // NUEVOS ESTADOS PARA CREACIÓN DINÁMICA DE FASES
  const [fasesDisponibles, setFasesDisponibles] = useState(TIPOS_FASES)
  const [fasesSeleccionadas, setFasesSeleccionadas] = useState(TIPOS_FASES)
  const [nuevaFaseNombre, setNuevaFaseNombre] = useState('')

  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [proyectoEditando, setProyectoEditando] = useState(null)

  const [isFasesModalOpen, setIsFasesModalOpen] = useState(false)
  const [proyectoActivo, setProyectoActivo] = useState(null)
  const [fasesForm, setFasesForm] = useState([])

  const [isHistorialModalOpen, setIsHistorialModalOpen] = useState(false)
  const [historialDatos, setHistorialDatos] = useState([])

  const navigate = useNavigate()

  useEffect(() => {
    fetchUsuarioYProyectos()
  }, [])

  const fetchUsuarioYProyectos = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: perfilData, error: perfilError } = await supabase
        .from('perfiles').select('rol').eq('id', user.id).single()

      if (perfilError) throw perfilError

      if (perfilData.rol === 'cliente') {
        alert('Acceso denegado. Redirigiendo a tu portal de cliente.')
        navigate('/dashboard')
        return 
      }

      setUsuarioActual(user)
      
      // Cargar proyectos
      const { data: projData, error } = await supabase
        .from('proyectos').select('*').order('id', { ascending: true })

      if (error) throw error
      setProyectos(projData || [])

      // 🏢 Cargar empresas dinámicamente desde la base de datos
      const { data: empData, error: empError } = await supabase
        .from('empresas').select('*').order('nombre', { ascending: true })
      
      if (!empError) {
        setEmpresasLista(empData || [])
      }
    } catch (error) {
      console.error('Error al cargar datos:', error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

  // --- CREAR PROYECTO CON FASES DINÁMICAS ---
  const handleInputChange = (e) => {
    setNuevoProyecto({ ...nuevoProyecto, [e.target.name]: e.target.value })
  }

  const toggleFaseCreacion = (fase) => {
    if (fasesSeleccionadas.includes(fase)) {
      setFasesSeleccionadas(fasesSeleccionadas.filter(f => f !== fase))
    } else {
      setFasesSeleccionadas([...fasesSeleccionadas, fase])
    }
  }

  // Función para que el usuario agregue una fase inventada a la lista
  const agregarFasePersonalizada = () => {
    if (!nuevaFaseNombre.trim()) return;
    const faseLimpia = nuevaFaseNombre.trim();
    
    // Si no existe ya en la lista, la agregamos y la marcamos automáticamente
    if (!fasesDisponibles.includes(faseLimpia)) {
      setFasesDisponibles([...fasesDisponibles, faseLimpia]);
      setFasesSeleccionadas([...fasesSeleccionadas, faseLimpia]);
    }
    setNuevaFaseNombre(''); // Limpiamos el cuadrito de texto
  }

  const handleCrearProyecto = async (e) => {
    e.preventDefault()
    try {
      const { data: proyectoCreado, error } = await supabase.from('proyectos')
        .insert([{ ...nuevoProyecto, creado_por: usuarioActual.id }])
        .select()
      
      if (error) throw error

      const idNuevoProyecto = proyectoCreado[0].id

      const fasesAInsertar = fasesSeleccionadas.map(fase => ({
        proyecto_id: idNuevoProyecto,
        tipo_fase: fase,
        porcentaje_estimado: 0,
        porcentaje_real: 0,
        comentario: ''
      }))

      if (fasesAInsertar.length > 0) {
        await supabase.from('fases').insert(fasesAInsertar)
        await supabase.from('historial_fases').insert(fasesAInsertar)
      }

      setIsModalOpen(false)
      setNuevoProyecto({
        titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
        ciudad: ESTADOS_MEXICO[0], empresa: '', fecha_inicio: '', 
        fecha_corte: '', prioridad: 'Media', dependencia: '', email_cliente: '', url_reportes: ''
      })
      // Reiniciamos las listas a su estado original
      setFasesDisponibles(TIPOS_FASES)
      setFasesSeleccionadas(TIPOS_FASES)
      setNuevaFaseNombre('')
      
      fetchUsuarioYProyectos()
      alert('¡Proyecto y Fases creados con éxito!')
    } catch (error) {
      alert('Hubo un error al crear el proyecto.')
    }
  }

  // --- EDITAR Y BORRAR PROYECTOS ---
  const abrirModalEditar = (proyecto) => {
    setProyectoEditando({ ...proyecto })
    setIsEditModalOpen(true)
  }

  const handleEditChange = (e) => {
    setProyectoEditando({ ...proyectoEditando, [e.target.name]: e.target.value })
  }

  const handleActualizarProyecto = async (e) => {
    e.preventDefault()
    try {
      const { error } = await supabase.from('proyectos')
        .update(proyectoEditando).eq('id', proyectoEditando.id)
      if (error) throw error
      setIsEditModalOpen(false)
      fetchUsuarioYProyectos() 
      alert('¡Proyecto actualizado con éxito!')
    } catch (error) {
      alert('Hubo un error al actualizar el proyecto.')
    }
  }

  const handleEliminarProyecto = async (id_proyecto) => {
    const confirmar = window.confirm('¿Estás seguro de que deseas eliminar este proyecto?')
    if (!confirmar) return
    try {
      await supabase.from('historial_fases').delete().eq('proyecto_id', id_proyecto)
      await supabase.from('fases').delete().eq('proyecto_id', id_proyecto)
      const { error } = await supabase.from('proyectos').delete().eq('id', id_proyecto)
      if (error) throw error
      fetchUsuarioYProyectos()
      alert('Proyecto eliminado con éxito.')
    } catch (error) {
      alert('Hubo un error al eliminar el proyecto.')
    }
  }

  // --- ACTUALIZAR FASES DIARIAS ---
  const abrirModalFases = async (proyecto) => {
    setProyectoActivo(proyecto)
    const { data: fasesGuardadas } = await supabase
      .from('fases').select('*').eq('proyecto_id', proyecto.id).order('id', { ascending: true })

    setFasesForm(fasesGuardadas || [])
    setIsFasesModalOpen(true)
  }

  const handleFaseChange = (index, campo, valor) => {
    const nuevasFases = [...fasesForm]
    nuevasFases[index][campo] = valor
    setFasesForm(nuevasFases)
  }

  const handleGuardarFases = async (e) => {
    e.preventDefault()
    try {
      const fasesAInsertar = fasesForm.map(f => ({
        proyecto_id: proyectoActivo.id,
        tipo_fase: f.tipo_fase,
        porcentaje_estimado: Number(f.porcentaje_estimado) || 0,
        porcentaje_real: Number(f.porcentaje_real) || 0,
        comentario: f.comentario || ''
      }))

      // 1. Borrar las fases anteriores de este proyecto
      await supabase.from('fases').delete().eq('proyecto_id', proyectoActivo.id)

      if (fasesAInsertar.length > 0) {
        // 2. Insertar las fases actualizadas
        const { error: errorFases } = await supabase.from('fases').insert(fasesAInsertar)
        if (errorFases) throw errorFases

        // 3. Guardar el registro en la bitácora (historial_fases)
        const { error: errorHistorial } = await supabase.from('historial_fases').insert(fasesAInsertar)
        if (errorHistorial) throw errorHistorial
      }

      setIsFasesModalOpen(false)
      alert('¡Fases e historial guardados con éxito!')
      fetchUsuarioYProyectos()
    } catch (error) {
      alert('Error al guardar fases: ' + error.message)
    }
  }

  const abrirModalHistorial = async (proyecto) => {
    setProyectoActivo(proyecto)
    try {
      const { data, error } = await supabase
        .from('historial_fases').select('*').eq('proyecto_id', proyecto.id).order('fecha_registro', { ascending: false })
      if (error) throw error
      setHistorialDatos(data || [])
      setIsHistorialModalOpen(true)
    } catch (error) {
      alert('Hubo un error al cargar el historial.')
    }
  }

  return (
    <div style={{ padding: '30px', fontFamily: 'sans-serif', backgroundColor: '#f4f6f9', minHeight: '100vh', position: 'relative' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <h2>Portal Operativo (Usuarios)</h2>
        <div>
          <span style={{ marginRight: '15px', color: '#6c757d', fontSize: '14px' }}>Hola, {usuarioActual?.email}</span>
          <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cerrar Sesión</button>
        </div>
      </div>

      {!loading && (
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, color: '#333' }}>Gestión de Proyectos</h3>
            <button onClick={() => setIsModalOpen(true)} style={{ padding: '10px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Nuevo Proyecto</button>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                <th style={{ padding: '12px' }}>Título</th>
                <th style={{ padding: '12px' }}>Empresa</th>
                <th style={{ padding: '12px' }}>CEDE</th>
                <th style={{ padding: '12px' }}>Estatus</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {proyectos.map((p) => {
                const esDueño = p.creado_por === usuarioActual?.id
                return (
                  <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6',textAlign: 'left' }}>
                    <td style={{ padding: '12px', fontWeight: 'bold' }}>{p.titulo}</td>
                    <td style={{ padding: '12px' }}>{p.empresa || 'N/A'}</td>
                    <td style={{ padding: '12px' }}>{p.cede}</td>
                    <td style={{ padding: '12px' }}>{p.estatus}</td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      {esDueño ? (
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'center' }}>
                          <button onClick={() => abrirModalEditar(p)} style={{ padding: '6px 10px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}> Editar</button>
                          <button onClick={() => abrirModalFases(p)} style={{ padding: '6px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Fases</button>
                          <button onClick={() => abrirModalHistorial(p)} style={{ padding: '6px 10px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}> Historial</button>
                          <button onClick={() => handleEliminarProyecto(p.id)} style={{ padding: '6px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}> Borrar</button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'center' }}>
                          <span style={{ color: '#adb5bd', fontSize: '12px', fontStyle: 'italic', padding: '6px' }}> Solo lectura</span>
                          <button onClick={() => abrirModalHistorial(p)} style={{ padding: '6px 10px', backgroundColor: '#0083C8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}> Historial</button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* --- MODAL PARA CREAR PROYECTO (CON CREADOR DE FASES) --- */}
      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '8px', width: '600px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Crear Nuevo Proyecto</h3>
            
            <form onSubmit={handleCrearProyecto} style={{ display: 'grid', gap: '15px' }}>
              <div style={{ display: 'grid', gap: '15px', padding: '15px', border: '1px solid #ccc', borderRadius: '4px', backgroundColor: '#f8f9fa' }}>
                <h4 style={{ margin: 0, color: '#003366', fontSize: '14px' }}>Datos Generales</h4>
                <input type="text" name="titulo" placeholder="Título del Proyecto" value={nuevoProyecto.titulo} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Empresa</label>
                    {/* 🏢 Selector dinámico conectado a la tabla empresas */}
                    <select name="empresa" value={nuevoProyecto.empresa} onChange={handleInputChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                      <option value="">Selecciona una empresa</option>
                      {empresasLista.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>CEDE</label>
                    <input type="text" name="cede" placeholder="CEDE" value={nuevoProyecto.cede} onChange={handleInputChange} required style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  <input type="email" name="email_cliente" placeholder="Email del Cliente" value={nuevoProyecto.email_cliente} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  <input type="url" name="url_reportes" placeholder="Enlace de Drive/Fotos (Opcional)" value={nuevoProyecto.url_reportes} onChange={handleInputChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  <input type="text" name="responsable" placeholder="Responsable" value={nuevoProyecto.responsable} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  <select name="ciudad" value={nuevoProyecto.ciudad} onChange={handleInputChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    {ESTADOS_MEXICO.map(estado => (<option key={estado} value={estado}>{estado}</option>))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Fecha Inicio</label>
                    <input type="date" name="fecha_inicio" value={nuevoProyecto.fecha_inicio} onChange={handleInputChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Fecha Corte</label>
                    <input type="date" name="fecha_corte" value={nuevoProyecto.fecha_corte} onChange={handleInputChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  <select name="estatus" value={nuevoProyecto.estatus} onChange={handleInputChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="Pendiente inicio">Pendiente inicio</option>
                    <option value="En progreso">En progreso</option>
                    <option value="Completado">Completado</option>
                  </select>
                  <select name="prioridad" value={nuevoProyecto.prioridad} onChange={handleInputChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="Baja">Baja</option>
                    <option value="Media">Media</option>
                    <option value="Alta">Alta</option>
                  </select>
                </div>
              </div>

              {/* SELECCIÓN Y CREACIÓN DE FASES INICIALES */}
              <div style={{ padding: '15px', border: '1px solid #007bff', borderRadius: '4px' }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#007bff', fontSize: '14px' }}>Fases Iniciales del Proyecto</h4>
                <p style={{ margin: '0 0 15px 0', fontSize: '12px', color: '#666' }}>Selecciona las fases que aplican, o crea una nueva si no está en la lista.</p>
                
                {/* Input para agregar fase personalizada */}
                <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                  <input 
                    type="text" 
                    placeholder="Ej. Trámites y Permisos" 
                    value={nuevaFaseNombre} 
                    onChange={(e) => setNuevaFaseNombre(e.target.value)} 
                    style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px' }} 
                  />
                  <button 
                    type="button" 
                    onClick={agregarFasePersonalizada} 
                    style={{ padding: '8px 12px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                  >
                    + Agregar Fase
                  </button>
                </div>

                {/* Lista de Checkboxes (Predeterminadas + Nuevas creadas) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  {fasesDisponibles.map(fase => (
                    <label key={fase} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={fasesSeleccionadas.includes(fase)} 
                        onChange={() => toggleFaseCreacion(fase)} 
                        style={{ transform: 'scale(1.2)' }} 
                      />
                      {fase}
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => { setIsModalOpen(false); setFasesDisponibles(TIPOS_FASES); setFasesSeleccionadas(TIPOS_FASES); setNuevaFaseNombre(''); }} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', color: '#383d41', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Crear Proyecto</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL PARA EDITAR PROYECTO --- */}
      {isEditModalOpen && proyectoEditando && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '8px', width: '500px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Editar Proyecto (ID: {proyectoEditando.id})</h3>
            <form onSubmit={handleActualizarProyecto} style={{ display: 'grid', gap: '15px' }}>
              <input type="text" name="titulo" placeholder="Título del Proyecto" value={proyectoEditando.titulo || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: '#666' }}>Empresa</label>
                  {/* 🏢 Selector dinámico conectado a la tabla empresas en edición */}
                  <select name="empresa" value={proyectoEditando.empresa || ''} onChange={handleEditChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="">Selecciona una empresa</option>
                    {empresasLista.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#666' }}>CEDE</label>
                  <input type="text" name="cede" placeholder="CEDE" value={proyectoEditando.cede || ''} onChange={handleEditChange} required style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <input type="email" name="email_cliente" placeholder="Email del Cliente" value={proyectoEditando.email_cliente || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                <input type="url" name="url_reportes" placeholder="Enlace de Drive/Fotos" value={proyectoEditando.url_reportes || ''} onChange={handleEditChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <input type="text" name="responsable" placeholder="Responsable" value={proyectoEditando.responsable || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                <select name="ciudad" value={proyectoEditando.ciudad || ESTADOS_MEXICO[0]} onChange={handleEditChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  {ESTADOS_MEXICO.map(estado => (<option key={estado} value={estado}>{estado}</option>))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: '#666' }}>Fecha Inicio</label>
                  <input type="date" name="fecha_inicio" value={proyectoEditando.fecha_inicio || ''} onChange={handleEditChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#666' }}>Fecha Corte</label>
                  <input type="date" name="fecha_corte" value={proyectoEditando.fecha_corte || ''} onChange={handleEditChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <select name="estatus" value={proyectoEditando.estatus || 'Pendiente inicio'} onChange={handleEditChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  <option value="Pendiente inicio">Pendiente inicio</option>
                  <option value="En progreso">En progreso</option>
                  <option value="Completado">Completado</option>
                </select>
                <select name="prioridad" value={proyectoEditando.prioridad || 'Media'} onChange={handleEditChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  <option value="Baja">Baja</option>
                  <option value="Media">Media</option>
                  <option value="Alta">Alta</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setIsEditModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', color: '#383d41', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Actualizar Proyecto</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL PARA ACTUALIZAR AVANCES DE FASES (OPERACIÓN DIARIA) --- */}
      {isFasesModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '8px', width: '550px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '5px', color: '#003366' }}>Actualizar Avance de Fases</h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#6c757d' }}>Proyecto: {proyectoActivo?.titulo}</p>
            
            <form onSubmit={handleGuardarFases}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '15px', marginBottom: '10px', fontWeight: 'bold', fontSize: '14px', color: '#333' }}>
                <div>Fase Asignada</div>
                <div style={{ textAlign: 'center' }}>% Estimado</div>
                <div style={{ textAlign: 'center' }}>% Real</div>
              </div>

              {fasesForm.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#dc3545', fontStyle: 'italic', margin: '20px 0' }}>Este proyecto no tiene fases asignadas.</p>
              ) : (
                fasesForm.map((fase, index) => {
                  const hayAtraso = Number(fase.porcentaje_real) < Number(fase.porcentaje_estimado);
                  return (
                    <div key={index} style={{ marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px solid #eee' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '15px', alignItems: 'center' }}>
                        <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#0056b3' }}>{fase.tipo_fase}</div>
                        <input type="number" min="0" max="100" required value={fase.porcentaje_estimado} onChange={(e) => handleFaseChange(index, 'porcentaje_estimado', e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textAlign: 'center' }} />
                        <input type="number" min="0" max="100" required value={fase.porcentaje_real} onChange={(e) => handleFaseChange(index, 'porcentaje_real', e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textAlign: 'center' }} />
                      </div>
                      {hayAtraso && (
                        <div style={{ marginTop: '8px' }}>
                          <textarea placeholder="Justifica el atraso de esta fase..." required value={fase.comentario} onChange={(e) => handleFaseChange(index, 'comentario', e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #dc3545', fontSize: '12px', boxSizing: 'border-box', minHeight: '40px', resize: 'vertical' }} />
                        </div>
                      )}
                    </div>
                  )
                })
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => setIsFasesModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', color: '#383d41', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Avances</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL HISTORIAL --- */}
      {isHistorialModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '8px', width: '650px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '5px', color: '#17a2b8' }}>Bitácora de Historial</h3>
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button type="button" onClick={() => setIsHistorialModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cerrar Historial</button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}