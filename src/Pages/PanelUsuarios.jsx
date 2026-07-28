import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
// Importamos Recharts para poder dibujar la vista previa del Dashboard
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const ESTADOS_MEXICO = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
]
const TIPOS_FASES = ['Site', 'Cableado', 'Canalizacion', 'CCTV', 'Fibra', 'Control de acceso']

export default function PanelUsuarios() {
  const [proyectos, setProyectos] = useState([])
  const [empresasLista, setEmpresasLista] = useState([])
  const [usuarioActual, setUsuarioActual] = useState(null)
  const [loading, setLoading] = useState(true)
  
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [nuevoProyecto, setNuevoProyecto] = useState({
    titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
    ciudad: ESTADOS_MEXICO[0], empresa: '',
    fecha_inicio: '', fecha_corte: '', prioridad: 'Media',
    dependencia: '', email_cliente: '', url_reportes: ''
  })
  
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

  // 👁️ NUEVOS ESTADOS PARA LA VISTA PREVIA DEL DASHBOARD
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false)
  const [previewEmpresa, setPreviewEmpresa] = useState('')
  const [previewProyectos, setPreviewProyectos] = useState([])
  const [previewFases, setPreviewFases] = useState([])
  const [previewLogo, setPreviewLogo] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewCede, setPreviewCede] = useState('Todas')
  const [faseInteractiva, setFaseInteractiva] = useState(null)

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
      
      const { data: projData, error } = await supabase
        .from('proyectos').select('*').order('id', { ascending: true })

      if (error) throw error
      setProyectos(projData || [])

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

  // --- LOGICA VISTA PREVIA DASHBOARD ---
  const handleSelectEmpresaPreview = async (e) => {
    const empresaSeleccionada = e.target.value;
    setPreviewEmpresa(empresaSeleccionada);
    setPreviewCede('Todas');
    setFaseInteractiva(null);

    if (!empresaSeleccionada) {
      setPreviewProyectos([]);
      setPreviewFases([]);
      setPreviewLogo('');
      return;
    }

    setPreviewLoading(true);
    try {
      // 1. Filtrar proyectos de la empresa seleccionada
      const projsEmpresa = proyectos.filter(p => p.empresa === empresaSeleccionada);
      setPreviewProyectos(projsEmpresa);

      // 2. Traer el logo
      const empData = empresasLista.find(emp => emp.nombre === empresaSeleccionada);
      setPreviewLogo(empData?.logo_url || '');

      // 3. Traer las fases de esos proyectos
      if (projsEmpresa.length > 0) {
        const ids = projsEmpresa.map(p => p.id);
        const { data: fasesData, error } = await supabase
          .from('fases')
          .select('*')
          .in('proyecto_id', ids);

        if (error) throw error;
        setPreviewFases(fasesData || []);
      } else {
        setPreviewFases([]);
      }
    } catch (error) {
      console.error('Error al cargar vista previa:', error);
    } finally {
      setPreviewLoading(false);
    }
  }

  // Cálculos matemáticos para la Vista Previa (Simulación del Dashboard)
  const cedesUnicasPreview = ['Todas', ...new Set(previewProyectos.map(p => p.cede).filter(Boolean))];
  const projsFiltradosPreview = previewCede === 'Todas' ? previewProyectos : previewProyectos.filter(p => p.cede === previewCede);
  const idsFiltradosPreview = projsFiltradosPreview.map(p => p.id);
  const fasesFiltradasPreview = previewFases.filter(f => idsFiltradosPreview.includes(f.proyecto_id));

  const fasesAgrupadasPreview = {}
  fasesFiltradasPreview.forEach(f => {
    if(!fasesAgrupadasPreview[f.tipo_fase]) {
      fasesAgrupadasPreview[f.tipo_fase] = { name: f.tipo_fase, sumaEst: 0, sumaReal: 0, count: 0, comentarios: [] }
    }
    fasesAgrupadasPreview[f.tipo_fase].sumaEst += Number(f.porcentaje_estimado || 0)
    fasesAgrupadasPreview[f.tipo_fase].sumaReal += Number(f.porcentaje_real || 0)
    fasesAgrupadasPreview[f.tipo_fase].count += 1

    if (f.comentario && f.comentario.trim() !== '') {
      const proyectoPadre = projsFiltradosPreview.find(p => p.id === f.proyecto_id)
      fasesAgrupadasPreview[f.tipo_fase].comentarios.push({
        proyecto: proyectoPadre ? proyectoPadre.titulo : 'Proyecto',
        texto: f.comentario
      })
    }
  })

  const barDataPreview = Object.values(fasesAgrupadasPreview).map(g => ({
    name: g.name,
    Estimado: Math.round(g.sumaEst / g.count),
    Real: Math.round(g.sumaReal / g.count),
    comentarios: g.comentarios
  }))

  const totalRealPreview = fasesFiltradasPreview.reduce((acc, curr) => acc + Number(curr.porcentaje_real || 0), 0)
  const promedioGeneralPreview = fasesFiltradasPreview.length > 0 ? Math.round(totalRealPreview / fasesFiltradasPreview.length) : 0

  const donutDataPreview = [
    { name: 'Completado', value: promedioGeneralPreview },
    { name: 'Restante', value: 100 - promedioGeneralPreview }
  ]
  const COLORS = ['#007bff', '#e9ecef']
  const alturaGraficoBarrasPreview = Math.max(250, barDataPreview.length * 60)

  const handleBarClickPreview = (data) => {
    const faseEncontrada = barDataPreview.find(b => b.name === data.name)
    setFaseInteractiva(faseEncontrada)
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

  const agregarFasePersonalizada = () => {
    if (!nuevaFaseNombre.trim()) return;
    const faseLimpia = nuevaFaseNombre.trim();
    if (!fasesDisponibles.includes(faseLimpia)) {
      setFasesDisponibles([...fasesDisponibles, faseLimpia]);
      setFasesSeleccionadas([...fasesSeleccionadas, faseLimpia]);
    }
    setNuevaFaseNombre('');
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

      await supabase.from('fases').delete().eq('proyecto_id', proyectoActivo.id)

      if (fasesAInsertar.length > 0) {
        const { error: errorFases } = await supabase.from('fases').insert(fasesAInsertar)
        if (errorFases) throw errorFases

        const { error: errorHistorial } = await supabase.from('historial_fases').insert(fasesAInsertar)
        if (errorHistorial) throw errorHistorial
      }

      setIsFasesModalOpen(false)
      alert('¡Fases guardadas con éxito!')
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
      
      {/* SECCIÓN SUPERIOR DE LOGO ERA */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px', padding: '0 5px' }}>
        <img 
          src="/iconoERA.png" 
          alt="Logo de Era Group" 
          style={{ width: '100%', maxWidth: '70px', objectFit: 'contain' }} 
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <h2>Portal Operativo (Usuarios)</h2>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          
          {/* BOTÓN MÁGICO DE VISTA PREVIA */}
          <button 
            onClick={() => setIsPreviewModalOpen(true)} 
            style={{ padding: '8px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginRight: '15px' }}
          >
             Vista Previa de Cliente
          </button>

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

      {/* --- MODAL PARA CREAR PROYECTO --- */}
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

              <div style={{ padding: '15px', border: '1px solid #007bff', borderRadius: '4px' }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#007bff', fontSize: '14px' }}>Fases Iniciales del Proyecto</h4>
                <p style={{ margin: '0 0 15px 0', fontSize: '12px', color: '#666' }}>Selecciona las fases que aplican, o crea una nueva si no está en la lista.</p>
                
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

      {/* --- MODAL PARA ACTUALIZAR AVANCES DE FASES --- */}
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

      {/* 🚀🚀 MODAL GIGANTE DE VISTA PREVIA DEL DASHBOARD CLIENTE 🚀🚀 */}
      {isPreviewModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.85)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 2000 }}>
          <div style={{ backgroundColor: '#f4f6f9', borderRadius: '12px', width: '95vw', height: '95vh', overflowY: 'auto', position: 'relative', display: 'flex', flexDirection: 'column' }}>
            
            {/* Cabecera del Simulador */}
            <div style={{ position: 'sticky', top: 0, backgroundColor: '#003366', padding: '15px 25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 2100, color: 'white' }}>
              <div>
                <h3 style={{ margin: 0 }}> Modo Simulador de Cliente</h3>
                <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#adb5bd' }}>Selecciona una empresa para visualizar el Dashboard exactamente como lo verán ellos.</p>
              </div>
              <button onClick={() => { setIsPreviewModalOpen(false); setPreviewEmpresa(''); }} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Cerrar Simulador</button>
            </div>

            <div style={{ padding: '30px', flex: 1 }}>
              {/* Selector de Empresa para simular */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '30px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <label style={{ fontWeight: 'bold', color: '#333', fontSize: '16px' }}>Simular Vista Para Empresa:</label>
                <select value={previewEmpresa} onChange={handleSelectEmpresaPreview} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ced4da', fontSize: '16px', minWidth: '300px', cursor: 'pointer', outline: 'none' }}>
                  <option value="">-- Selecciona una empresa --</option>
                  {empresasLista.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                </select>
              </div>

              {previewLoading && <p style={{ textAlign: 'center', fontSize: '18px', marginTop: '40px' }}>Cargando datos en vivo...</p>}

              {!previewLoading && previewEmpresa && (
                <div style={{ border: '3px solid #17a2b8', borderRadius: '12px', padding: '25px', backgroundColor: '#f4f6f9', boxShadow: 'inset 0 0 10px rgba(0,0,0,0.05)' }}>
                  
                  {/* --- COPIA EXACTA DE LA VISTA DASHBOARD --- */}
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '20px', padding: '0 5px' }}>
                    <img src="/iconoERA.png" alt="Logo Era Group" style={{ width: '100%', maxWidth: '70px', objectFit: 'contain' }} />
                    {previewLogo && (
                      <>
                        <div style={{ height: '40px', width: '2px', backgroundColor: '#adb5bd', margin: '0 20px', borderRadius: '2px' }}></div>
                        <img src={previewLogo} alt="Logo Cliente" style={{ width: '100%', maxWidth: '150px', objectFit: 'contain' }} />
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    <h2 style={{ margin: 0, color: '#333' }}>Portal de Gestión de Proyectos</h2>
                    <button disabled style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', opacity: 0.5, cursor: 'not-allowed' }}>Cerrar Sesión</button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '25px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    <label style={{ fontWeight: 'bold', color: '#333', fontSize: '16px' }}>Filtrar por CEDE:</label>
                    <select value={previewCede} onChange={(e) => {setPreviewCede(e.target.value); setFaseInteractiva(null)}} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ced4da', fontSize: '16px', minWidth: '200px', cursor: 'pointer' }}>
                      {cedesUnicasPreview.map(cede => (<option key={cede} value={cede}>{cede}</option>))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '20px', marginBottom: '30px' }}>
                    <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', textAlign: 'center' }}>
                      <h3 style={{ marginBottom: '10px', color: '#333' }}>Avance Total General</h3>
                      {fasesFiltradasPreview.length === 0 ? (
                        <p style={{ marginTop: '40px', color: '#6c757d' }}>No hay fases registradas.</p>
                      ) : (
                        <div style={{ width: '100%', height: '250px', position: 'relative' }}>
                          <ResponsiveContainer>
                            <PieChart>
                              <Pie data={donutDataPreview} innerRadius={70} outerRadius={90} startAngle={90} endAngle={-270} dataKey="value">
                                {donutDataPreview.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
                              </Pie>
                              <Tooltip />
                            </PieChart>
                          </ResponsiveContainer>
                          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '28px', fontWeight: 'bold', color: '#333' }}>
                            {promedioGeneralPreview}%
                          </div>
                        </div>
                      )}
                    </div>

                    <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                      <h3 style={{ marginBottom: '10px', color: '#333' }}>Avance por Fase (Haz clic en una barra para detalles)</h3>
                      {barDataPreview.length === 0 ? (
                        <p style={{ marginTop: '40px', color: '#6c757d' }}>No hay fases registradas.</p>
                      ) : (
                        <div style={{ width: '100%', height: `${alturaGraficoBarrasPreview}px` }}>
                          <ResponsiveContainer>
                            <BarChart layout="vertical" data={barDataPreview} margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                              <XAxis type="number" domain={[0, 100]} />
                              <YAxis type="category" dataKey="name" />
                              <Tooltip cursor={{fill: '#f4f6f9'}} />
                              <Legend />
                              <Bar dataKey="Estimado" fill="#007bff" />
                              <Bar dataKey="Real" fill="#003366" onClick={handleBarClickPreview} style={{ cursor: 'pointer' }} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '30px', minHeight: '100px' }}>
                    <h3 style={{ margin: '0 0 15px 0', color: '#333' }}>Detalles y Justificaciones {faseInteractiva ? `- Fase: ${faseInteractiva.name}` : ''}</h3>
                    {!faseInteractiva ? (
                      <p style={{ color: '#6c757d', fontStyle: 'italic', margin: 0 }}>Haz clic sobre alguna de las barras azul marino ("Real") en la gráfica de arriba para visualizar los comentarios de atraso de esa fase.</p>
                    ) : faseInteractiva.comentarios.length === 0 ? (
                      <p style={{ color: '#28a745', fontWeight: 'bold', margin: 0 }}>Esta fase no presenta comentarios de atraso reportados.</p>
                    ) : (
                      <div style={{ display: 'grid', gap: '10px' }}>
                        {faseInteractiva.comentarios.map((c, i) => (
                          <div key={i} style={{ padding: '10px 15px', borderLeft: '4px solid #dc3545', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                            <strong style={{ display: 'block', color: '#dc3545', fontSize: '14px', marginBottom: '5px' }}>Proyecto: {c.proyecto}</strong>
                            <span style={{ fontSize: '14px', color: '#333' }}>{c.texto}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ marginBottom: '15px', color: '#333' }}>Listado General de Proyectos</h3>
                    {projsFiltradosPreview.length === 0 ? (
                      <p style={{ color: '#6c757d' }}>No hay proyectos registrados en esta CEDE.</p>
                    ) : (
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                            <th style={{ padding: '12px' }}>Título</th>
                            <th style={{ padding: '12px' }}>CEDE</th>
                            <th style={{ padding: '12px' }}>Ciudad</th>
                            <th style={{ padding: '12px' }}>Fecha Inicio</th>
                            <th style={{ padding: '12px' }}>Fecha Corte</th>
                            <th style={{ padding: '12px' }}>Estatus</th>
                            <th style={{ padding: '12px', textAlign: 'center' }}>Reportes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {projsFiltradosPreview.map((p) => (
                            <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6' }}>
                              <td style={{ padding: '12px', fontWeight: 'bold' }}>{p.titulo}</td>
                              <td style={{ padding: '12px' }}>{p.cede}</td>
                              <td style={{ padding: '12px' }}>{p.ciudad}</td>
                              <td style={{ padding: '12px' }}>{p.fecha_inicio}</td>
                              <td style={{ padding: '12px' }}>{p.fecha_corte}</td>
                              <td style={{ padding: '12px' }}>
                                <span style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '12px', backgroundColor: p.estatus === 'En progreso' ? '#fff3cd' : '#e2e3e5', color: p.estatus === 'En progreso' ? '#856404' : '#383d41' }}>
                                  {p.estatus}
                                </span>
                              </td>
                              <td style={{ padding: '12px', textAlign: 'center' }}>
                                {p.url_reportes ? (
                                  <a href={p.url_reportes.startsWith('http') ? p.url_reportes : `https://${p.url_reportes}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', padding: '6px 12px', backgroundColor: '#17a2b8', color: 'white', textDecoration: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>📁 Ver Archivos</a>
                                ) : (
                                  <span style={{ color: '#adb5bd', fontSize: '12px', fontStyle: 'italic' }}>Sin enlace</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  {/* --- FIN COPIA DEL DASHBOARD --- */}

                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}