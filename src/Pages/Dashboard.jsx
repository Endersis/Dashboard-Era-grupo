import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'

export default function Dashboard() {
  const [proyectos, setProyectos] = useState([])
  const [fases, setFases] = useState([])
  const [loading, setLoading] = useState(true)
  const [cedeSeleccionada, setCedeSeleccionada] = useState('Todas') 
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState('Todas') // ⬅️ NUEVO FILTRO SIMULADOR
  
  const [rolActual, setRolActual] = useState(null) 
  const [faseInteractiva, setFaseInteractiva] = useState(null)
  const [vistas, setVistas] = useState({ ver_dona: true, ver_barras: true, ver_tabla: true, ver_comentarios: true })
  
  const [logoCliente, setLogoCliente] = useState('')
  const [empresasCatalogo, setEmpresasCatalogo] = useState([]) // ⬅️ PARA SACAR LOGOS DINÁMICOS

  const navigate = useNavigate()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      const { data: perfil } = await supabase.from('perfiles').select('vistas_dashboard, rol').eq('id', user.id).single()
      
      if (perfil) {
        setRolActual(perfil.rol) 
        if (perfil.vistas_dashboard) {
          setVistas(perfil.vistas_dashboard)
        }
      }

      const { data: projData, error: projError } = await supabase.from('proyectos').select('*')
      if (projError) throw projError

      const { data: faseData, error: faseError } = await supabase.from('fases').select('*')
      if (faseError) throw faseError

      const { data: empData } = await supabase.from('empresas').select('nombre, logo_url')
      setEmpresasCatalogo(empData || [])

      setProyectos(projData || [])
      setFases(faseData || [])

      // Solo fijamos el logo principal si es un cliente con una empresa asignada por defecto
      if (perfil?.rol === 'cliente' && projData && projData.length > 0 && projData[0].empresa) {
        const empEncontrada = empData?.find(e => e.nombre === projData[0].empresa)
        if (empEncontrada && empEncontrada.logo_url) {
          setLogoCliente(empEncontrada.logo_url)
        }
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

  // --- FILTROS Y CÁLCULOS DEL SIMULADOR NATIVO ---
  let proyectosFiltrados = proyectos;
  
  // 1. Filtrar por Empresa (Solo aplica si eres Admin o Usuario)
  if (rolActual !== 'cliente' && empresaSeleccionada !== 'Todas') {
    proyectosFiltrados = proyectosFiltrados.filter(p => p.empresa === empresaSeleccionada)
  }

  // 2. Filtrar por CEDE
  const cedesUnicas = ['Todas', ...new Set(proyectosFiltrados.map(p => p.cede).filter(Boolean))]
  if (cedeSeleccionada !== 'Todas') {
    proyectosFiltrados = proyectosFiltrados.filter(p => p.cede === cedeSeleccionada)
  }

  const idsProyectosFiltrados = proyectosFiltrados.map(p => p.id)
  const fasesFiltradas = fases.filter(f => idsProyectosFiltrados.includes(f.proyecto_id))

  const fasesAgrupadas = {}
  fasesFiltradas.forEach(f => {
    if(!fasesAgrupadas[f.tipo_fase]) {
      fasesAgrupadas[f.tipo_fase] = { name: f.tipo_fase, sumaEst: 0, sumaReal: 0, count: 0, comentarios: [] }
    }
    fasesAgrupadas[f.tipo_fase].sumaEst += Number(f.porcentaje_estimado || 0)
    fasesAgrupadas[f.tipo_fase].sumaReal += Number(f.porcentaje_real || 0)
    fasesAgrupadas[f.tipo_fase].count += 1

    if (f.comentario && f.comentario.trim() !== '') {
      const proyectoPadre = proyectosFiltrados.find(p => p.id === f.proyecto_id)
      fasesAgrupadas[f.tipo_fase].comentarios.push({
        proyecto: proyectoPadre ? proyectoPadre.titulo : 'Proyecto',
        texto: f.comentario
      })
    }
  })

  const barData = Object.values(fasesAgrupadas).map(g => ({
    name: g.name,
    Estimado: Math.round(g.sumaEst / g.count),
    Real: Math.round(g.sumaReal / g.count),
    comentarios: g.comentarios
  }))

  const totalReal = fasesFiltradas.reduce((acc, curr) => acc + Number(curr.porcentaje_real || 0), 0)
  const promedioGeneral = fasesFiltradas.length > 0 ? Math.round(totalReal / fasesFiltradas.length) : 0
  
  const donutData = [
    { name: 'Completado', value: promedioGeneral },
    { name: 'Restante', value: 100 - promedioGeneral }
  ]
  const COLORS = ['#007bff', '#e9ecef']
  const alturaGraficoBarras = Math.max(250, barData.length * 60)

  const handleBarClick = (data) => {
    const faseEncontrada = barData.find(b => b.name === data.name)
    setFaseInteractiva(faseEncontrada)
  }

  // --- LÓGICA DEL LOGO DINÁMICO ---
  let logoMostrar = logoCliente;
  if (rolActual !== 'cliente' && empresaSeleccionada !== 'Todas') {
    const empData = empresasCatalogo.find(e => e.nombre === empresaSeleccionada)
    if (empData && empData.logo_url) logoMostrar = empData.logo_url
    else logoMostrar = ''
  } else if (rolActual !== 'cliente' && empresaSeleccionada === 'Todas') {
    logoMostrar = '' // Si ve todas, no mostramos logo específico
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', backgroundColor: '#f4f6f9', minHeight: '100vh' }}>
      
      {/* --- SECCIÓN SUPERIOR DE LOGOS --- */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '20px', padding: '0 5px', flexWrap: 'wrap' }}>
        <img src="/iconoERA.png" alt="Logo de Era Group" style={{ width: '100%', maxWidth: '70px', objectFit: 'contain' }} />
        {logoMostrar && (
          <>
            <div style={{ height: '40px', width: '2px', backgroundColor: '#adb5bd', margin: '0 15px', borderRadius: '2px' }}></div>
            <img src={logoMostrar} alt="Logo del Cliente" style={{ width: '100%', maxWidth: '120px', objectFit: 'contain' }} />
          </>
        )}
      </div>

      {/* --- CAJA BLANCA: TÍTULO Y NAVEGACIÓN INTELIGENTE --- */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', gap: '15px' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <h2 style={{ margin: 0, color: '#333', fontSize: '20px' }}>Portal de Gestión de Proyectos</h2>
          
          {/* ⬅️ BOTONES DE NAVEGACIÓN (Solo Admin o Usuario) */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {rolActual === 'admin' && (
              <button 
                onClick={() => navigate('/panel-admin')} 
                style={{ padding: '6px 12px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
                title="Regresar a tu Panel de Administrador"
              >
              Panel Admin
              </button>
            )}
            {(rolActual === 'admin' || rolActual === 'usuario') && (
              <button 
                onClick={() => navigate('/panel-usuarios')} 
                style={{ padding: '6px 12px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
                title="Regresar al Portal Operativo"
              >
               Panel de Proyectos
              </button>
            )}
          </div>
        </div>

        <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          Cerrar Sesión
        </button>
      </div>

      {loading ? (
        <p style={{ textAlign: 'center', marginTop: '40px', fontSize: '18px' }}>Cargando información del dashboard...</p>
      ) : (
        <>
          {/* BARRA DE FILTROS (SIMULADOR NATIVO) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '15px', marginBottom: '25px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            
            {/* Si NO es cliente, le mostramos el selector de empresa para que actúe como simulador */}
            {rolActual !== 'cliente' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
                <label style={{ fontWeight: 'bold', color: '#17a2b8', fontSize: '16px', whiteSpace: 'nowrap' }}>Simular Empresa:</label>
                <select 
                  value={empresaSeleccionada} 
                  onChange={(e) => {setEmpresaSeleccionada(e.target.value); setCedeSeleccionada('Todas'); setFaseInteractiva(null)}} 
                  style={{ padding: '10px', borderRadius: '4px', border: '2px solid #17a2b8', fontSize: '16px', width: '100%', cursor: 'pointer', outline: 'none' }}
                >
                  <option value="Todas">-- Ver Todas (Vista Global) --</option>
                  {empresasCatalogo.map(emp => (<option key={emp.nombre} value={emp.nombre}>{emp.nombre}</option>))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
              <label style={{ fontWeight: 'bold', color: '#333', fontSize: '16px', whiteSpace: 'nowrap' }}>Filtrar por CEDE:</label>
              <select 
                value={cedeSeleccionada} 
                onChange={(e) => {setCedeSeleccionada(e.target.value); setFaseInteractiva(null)}} 
                style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ced4da', fontSize: '16px', width: '100%', cursor: 'pointer' }}
              >
                {cedesUnicas.map(cede => (<option key={cede} value={cede}>{cede}</option>))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
            
            {/* Gráfica de Dona */}
            {vistas.ver_dona && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', textAlign: 'center' }}>
              <h3 style={{ marginBottom: '10px', color: '#333' }}>Avance Total General</h3>
              {fasesFiltradas.length === 0 ? (
                <p style={{ marginTop: '40px', color: '#6c757d' }}>No hay fases registradas.</p>
              ) : (
                <div style={{ width: '100%', height: '250px', position: 'relative' }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={donutData} innerRadius={70} outerRadius={90} startAngle={90} endAngle={-270} dataKey="value">
                        {donutData.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '28px', fontWeight: 'bold', color: '#333' }}>
                    {promedioGeneral}%
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Gráfica de Barras Interactiva */}
            {vistas.ver_barras && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
              <h3 style={{ marginBottom: '10px', color: '#333', fontSize: '16px' }}>Avance por Fase (Haz clic en una barra para detalles)</h3>
              {barData.length === 0 ? (
                <p style={{ marginTop: '40px', color: '#6c757d' }}>No hay fases registradas.</p>
              ) : (
                <div style={{ width: '100%', height: `${alturaGraficoBarras}px` }}>
                  <ResponsiveContainer>
                    <BarChart layout="vertical" data={barData} margin={{ top: 5, right: 10, left: 80, bottom: 5 }}>
                      <XAxis type="number" domain={[0, 100]} />
                      <YAxis type="category" dataKey="name" />
                      <Tooltip cursor={{fill: '#f4f6f9'}} />
                      <Legend />
                      <Bar dataKey="Estimado" fill="#007bff" />
                      <Bar dataKey="Real" fill="#003366" onClick={handleBarClick} style={{ cursor: 'pointer' }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            )}
          </div>
          
          {/* PANEL DE COMENTARIOS INTERACTIVOS */}
          {vistas.ver_comentarios && (
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '30px', minHeight: '100px' }}>
            <h3 style={{ margin: '0 0 15px 0', color: '#333' }}>
              Detalles y Justificaciones {faseInteractiva ? `- Fase: ${faseInteractiva.name}` : ''}
            </h3>
            
            {!faseInteractiva ? (
              <p style={{ color: '#6c757d', fontStyle: 'italic', margin: 0 }}>
                 Haz clic sobre alguna de las barras azul marino ("Real") en la gráfica de arriba para visualizar los comentarios de atraso de esa fase.
              </p>
            ) : faseInteractiva.comentarios.length === 0 ? (
              <p style={{ color: '#28a745', fontWeight: 'bold', margin: 0 }}>
                 Esta fase no presenta comentarios de atraso reportados en ningún proyecto.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {faseInteractiva.comentarios.map((c, i) => (
                  <div key={i} style={{ padding: '10px 15px', borderLeft: '4px solid #dc3545', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                    <strong style={{ display: 'block', color: '#dc3545', fontSize: '16px', marginBottom: '5px' }}>Proyecto: {c.proyecto}</strong>
                    <span style={{ fontSize: '15px', color: '#333' }}>{c.texto}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Tabla de Proyectos */}
          {vistas.ver_tabla && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
              <h3 style={{ marginBottom: '15px', color: '#333' }}>Listado General de Proyectos</h3>
              {proyectosFiltrados.length === 0 ? (
                <p style={{ color: '#6c757d' }}>No hay proyectos registrados en esta CEDE.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                        <th style={{ padding: '12px' }}>Título</th>
                        <th style={{ padding: '12px' }}>Empresa</th>
                        <th style={{ padding: '12px' }}>CEDE</th>
                        <th style={{ padding: '12px' }}>Ciudad</th>
                        <th style={{ padding: '12px' }}>Fecha Inicio</th>
                        <th style={{ padding: '12px' }}>Fecha Corte</th>
                        <th style={{ padding: '12px' }}>Estatus</th>
                        <th style={{ padding: '12px', textAlign: 'center' }}>Reportes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proyectosFiltrados.map((p) => (
                        <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6' }}>
                          <td style={{ padding: '10px', textAlign: 'left', fontWeight: 'bold' }}>{p.titulo}</td>
                          <td style={{ padding: '10px', textAlign: 'left' }}>{p.empresa}</td>
                          <td style={{ padding: '10px', textAlign: 'left' }}>{p.cede}</td>
                          <td style={{ padding: '10px' , textAlign: 'left' }}>{p.ciudad}</td>
                          <td style={{ padding: '10px' , textAlign: 'left' }}>{p.fecha_inicio}</td>
                          <td style={{ padding: '10px', textAlign: 'left' }}>{p.fecha_corte}</td>
                          <td style={{ padding: '10px' , textAlign: 'left' }}>
                            <span style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '12px', backgroundColor: p.estatus === 'En progreso' ? '#fff3cd' : '#e2e3e5', color: p.estatus === 'En progreso' ? '#856404' : '#383d41', whiteSpace: 'nowrap' }}>
                              {p.estatus}
                            </span>
                          </td>
                          <td style={{ padding: '12px', textAlign: 'center' }}>
                            {p.url_reportes ? (
                              <a 
                                href={p.url_reportes.startsWith('http') ? p.url_reportes : `https://${p.url_reportes}`} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                style={{ display: 'inline-block', padding: '6px 12px', backgroundColor: '#003366', color: 'white', textDecoration: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}
                              >
                                📁 Ver Archivos
                              </a>
                            ) : (
                              <span style={{ color: '#adb5bd', fontSize: '12px', fontStyle: 'italic' }}>Sin enlace</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}