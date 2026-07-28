import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'

export default function Dashboard() {
  const [proyectos, setProyectos] = useState([])
  const [fases, setFases] = useState([])
  const [loading, setLoading] = useState(true)
  const [cedeSeleccionada, setCedeSeleccionada] = useState('Todas') 
  
  // NUEVO: Estado para saber a qué barra le dio clic el cliente
  const [faseInteractiva, setFaseInteractiva] = useState(null)
  const [vistas, setVistas] = useState({ ver_dona: true, ver_barras: true, ver_tabla: true, ver_comentarios: true })

// Reemplaza tu función fetchData() por esta:
  const navigate = useNavigate()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    
    // 1. Obtener la configuración del perfil del cliente
    const { data: perfil } = await supabase.from('perfiles').select('vistas_dashboard').eq('id', user.id).single()
    if (perfil && perfil.vistas_dashboard) {
      setVistas(perfil.vistas_dashboard)
    }

    const { data: projData, error: projError } = await supabase.from('proyectos').select('*')
    if (projError) throw projError

    const { data: faseData, error: faseError } = await supabase.from('fases').select('*')
    if (faseError) throw faseError

    setProyectos(projData || [])
    setFases(faseData || [])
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

  // --- FILTROS ---
  const cedesUnicas = ['Todas', ...new Set(proyectos.map(p => p.cede).filter(Boolean))]
  const proyectosFiltrados = cedeSeleccionada === 'Todas' ? proyectos : proyectos.filter(p => p.cede === cedeSeleccionada)
  const idsProyectosFiltrados = proyectosFiltrados.map(p => p.id)
  const fasesFiltradas = fases.filter(f => idsProyectosFiltrados.includes(f.proyecto_id))

  // --- MAGIA: AGRUPACIÓN MATEMÁTICA DE FASES ---
  const fasesAgrupadas = {}

  fasesFiltradas.forEach(f => {
    if(!fasesAgrupadas[f.tipo_fase]) {
      fasesAgrupadas[f.tipo_fase] = { name: f.tipo_fase, sumaEst: 0, sumaReal: 0, count: 0, comentarios: [] }
    }
    // Sumamos los valores para sacar el promedio general de esta fase
    fasesAgrupadas[f.tipo_fase].sumaEst += Number(f.porcentaje_estimado || 0)
    fasesAgrupadas[f.tipo_fase].sumaReal += Number(f.porcentaje_real || 0)
    fasesAgrupadas[f.tipo_fase].count += 1

    // Si la fase tiene un comentario de atraso, lo guardamos referenciando a qué proyecto pertenece
    if (f.comentario && f.comentario.trim() !== '') {
      const proyectoPadre = proyectosFiltrados.find(p => p.id === f.proyecto_id)
      fasesAgrupadas[f.tipo_fase].comentarios.push({
        proyecto: proyectoPadre ? proyectoPadre.titulo : 'Proyecto',
        texto: f.comentario
      })
    }
  })

  // Convertimos el objeto en el arreglo que Recharts necesita
  const barData = Object.values(fasesAgrupadas).map(g => ({
    name: g.name,
    Estimado: Math.round(g.sumaEst / g.count),
    Real: Math.round(g.sumaReal / g.count),
    comentarios: g.comentarios
  }))

  // Cálculo para la Dona
  const totalReal = fasesFiltradas.reduce((acc, curr) => acc + Number(curr.porcentaje_real || 0), 0)
  const promedioGeneral = fasesFiltradas.length > 0 ? Math.round(totalReal / fasesFiltradas.length) : 0
  
  const donutData = [
    { name: 'Completado', value: promedioGeneral },
    { name: 'Restante', value: 100 - promedioGeneral }
  ]
  const COLORS = ['#007bff', '#e9ecef']

  // Hacemos que el gráfico crezca si hay muchas fases marcadas
  const alturaGraficoBarras = Math.max(250, barData.length * 60)

  // Función al hacer clic en la barra
  const handleBarClick = (data) => {
    // Busca los comentarios específicos de la barra que el usuario tocó
    const faseEncontrada = barData.find(b => b.name === data.name)
    setFaseInteractiva(faseEncontrada)
  }

  return (
    <div style={{ padding: '30px', fontFamily: 'sans-serif', backgroundColor: '#f4f6f9', minHeight: '100vh' }}>
      <div style={{ marginBottom: '0px', alignItems: 'center', width: '50%', maxWidth: '100px' }}>
        <img 
          src="/iconoERA.png" 
          alt="Logo de Era Group" 
          style={{ width: '100%', maxWidth: '70px', margin: '0 auto' }} 
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        
        <h2>Portal de Gestión de Proyectos</h2>
         
        <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          Cerrar Sesión
        </button>
      </div>

      {loading ? (
        <p>Cargando información del dashboard...</p>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '25px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            <label style={{ fontWeight: 'bold', color: '#333', fontSize: '16px' }}>Filtrar por CEDE:</label>
            <select value={cedeSeleccionada} onChange={(e) => {setCedeSeleccionada(e.target.value); setFaseInteractiva(null)}} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ced4da', fontSize: '16px', minWidth: '200px', cursor: 'pointer' }}>
              {cedesUnicas.map(cede => (<option key={cede} value={cede}>{cede}</option>))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '20px', marginBottom: '30px' }}>
            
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
              <h3 style={{ marginBottom: '10px', color: '#333' }}>Avance por Fase (Haz clic en la barra de real para detalles)</h3>
              {barData.length === 0 ? (
                <p style={{ marginTop: '40px', color: '#6c757d' }}>No hay fases registradas.</p>
              ) : (
                <div style={{ width: '100%', height: `${alturaGraficoBarras}px` }}>
                  <ResponsiveContainer>
                    <BarChart layout="vertical" data={barData} margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                      <XAxis type="number" domain={[0, 100]} />
                      <YAxis type="category" dataKey="name" />
                      <Tooltip cursor={{fill: '#f4f6f9'}} />
                      <Legend />
                      <Bar dataKey="Estimado" fill="#007bff" />
                      <Bar 
                        dataKey="Real" 
                        fill="#003366" 
                        onClick={handleBarClick} 
                        style={{ cursor: 'pointer' }} 
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            )}
          </div>
          

          {/* NUEVO: PANEL DE COMENTARIOS INTERACTIVOS */}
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
                    <strong style={{ display: 'block', color: '#dc3545', fontSize: '15px', marginBottom: '5px' }}>Proyecto: {c.proyecto}</strong>
                    <span style={{ fontSize: '20px', color: '#333' }}>{c.texto}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Tabla de Proyectos (Permanece igual pero solo con datos relevantes) */}
          {/* Tabla de Proyectos */}
          {vistas.ver_tabla && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
              <h3 style={{ marginBottom: '15px', color: '#333' }}>Listado General de Proyectos</h3>
              {proyectosFiltrados.length === 0 ? (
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
                      <th style={{ padding: '12px', textAlign: 'center' }}>Reportes</th> {/* <-- NUEVA COLUMNA */}
                    </tr>
                  </thead>
                  <tbody>
                    {proyectosFiltrados.map((p) => (
                      <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6' }}>
                        <td style={{ padding: '12px',textAlign: 'left', }}>{p.titulo}</td>
                        <td style={{ padding: '12px',textAlign: 'left' }}>{p.cede}</td>
                        <td style={{ padding: '12px',textAlign: 'left' }}>{p.ciudad}</td>
                        <td style={{ padding: '12px' }}>{p.fecha_inicio}</td>
                        <td style={{ padding: '12px' }}>{p.fecha_corte}</td>
                        <td style={{ padding: '12px' }}>
                          <span style={{ textAlign: 'left',padding: '4px 8px', borderRadius: '4px', fontSize: '12px', backgroundColor: p.estatus === 'En progreso' ? '#fff3cd' : '#e2e3e5', color: p.estatus === 'En progreso' ? '#856404' : '#383d41' }}>
                            {p.estatus}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          {/* <-- BOTÓN DE DRIVE / SHAREPOINT --> */}
                          {p.url_reportes ? (
                            <a 
                              href={p.url_reportes.startsWith('http') ? p.url_reportes : `https://${p.url_reportes}`} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              style={{ display: 'inline-block', padding: '4px 12px', backgroundColor: '#0083C8', color: 'white', textDecoration: 'none', borderRadius: '4px', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer' }}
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
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}