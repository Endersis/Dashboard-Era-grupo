import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { ComposableMap, Geographies, Geography } from "react-simple-maps"

const ESTADOS_MEXICO = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
]

// 🗺️ COORDENADAS Y ZOOM INDIVIDUAL PARA CADA ESTADO
const COORDENADAS_ESTADOS = {
  'Aguascalientes': { center: [-102.296, 21.881], scale: 8000 },
  'Baja California': { center: [-115.083, 30.0], scale: 3500 },
  'Baja California Sur': { center: [-111.666, 25.5], scale: 3500 },
  'Campeche': { center: [-90.534, 18.814], scale: 4500 },
  'Chiapas': { center: [-92.637, 16.75], scale: 4500 },
  'Chihuahua': { center: [-106.0, 28.633], scale: 3000 },
  'Ciudad de México': { center: [-99.133, 19.35], scale: 18000 },
  'Coahuila': { center: [-101.7, 27.05], scale: 3200 },
  'Colima': { center: [-103.72, 19.243], scale: 8000 },
  'Durango': { center: [-104.65, 24.55], scale: 3500 },
  'Estado de México': { center: [-99.7, 19.35], scale: 8000 },
  'Guanajuato': { center: [-101.25, 21.0], scale: 7000 },
  'Guerrero': { center: [-99.9, 17.55], scale: 5000 },
  'Hidalgo': { center: [-98.76, 20.12], scale: 7500 },
  'Jalisco': { center: [-103.35, 20.65], scale: 4500 },
  'Michoacán': { center: [-101.9, 19.2], scale: 5000 },
  'Morelos': { center: [-99.22, 18.73], scale: 12000 },
  'Nayarit': { center: [-104.9, 21.75], scale: 6000 },
  'Nuevo León': { center: [-99.95, 25.5], scale: 4000 },
  'Oaxaca': { center: [-96.72, 17.07], scale: 4500 },
  'Puebla': { center: [-98.2, 19.04], scale: 6000 },
  'Querétaro': { center: [-99.95, 20.85], scale: 8000 },
  'Quintana Roo': { center: [-88.3, 19.5], scale: 4500 },
  'San Luis Potosí': { center: [-100.97, 22.15], scale: 4500 },
  'Sinaloa': { center: [-107.5, 25.0], scale: 3800 },
  'Sonora': { center: [-110.96, 29.8], scale: 3000 },
  'Tabasco': { center: [-92.6, 17.98], scale: 6000 },
  'Tamaulipas': { center: [-98.5, 24.25], scale: 3800 },
  'Tlaxcala': { center: [-98.18, 19.31], scale: 14000 },
  'Veracruz': { center: [-96.5, 19.18], scale: 3800 },
  'Yucatán': { center: [-89.0, 20.75], scale: 5500 },
  'Zacatecas': { center: [-102.58, 23.08], scale: 4000 }
}

// Normalización de nombres de estados desde el mapa hacia la BD
const normalizarEstado = (nombreMapa) => {
  if (!nombreMapa) return ""
  let n = nombreMapa.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
  if (n === "distrito federal" || n === "cdmx") return "Ciudad de México"
  if (n === "mexico" || n === "estado de mexico") return "Estado de México"
  if (n.includes("coahuila")) return "Coahuila"
  if (n.includes("michoacan")) return "Michoacán"
  if (n.includes("veracruz")) return "Veracruz"
  
  const match = ESTADOS_MEXICO.find(e => e.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() === n)
  return match || nombreMapa
}

export default function Dashboard() {
  const [proyectos, setProyectos] = useState([])
  const [fases, setFases] = useState([])
  const [loading, setLoading] = useState(true)
  
  // MAPA GEOJSON EN ESTADO
  const [geoData, setGeoData] = useState(null)
  const [geoLoading, setGeoLoading] = useState(true)

  // FILTROS
  const [cedeSeleccionada, setCedeSeleccionada] = useState('Todas') 
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState('Todas') 
  const [estadoSeleccionado, setEstadoSeleccionado] = useState('Todos') 
  
  // NAVEGACIÓN Y ROLES
  const [rolActual, setRolActual] = useState(null) 
  const [vistas, setVistas] = useState({ ver_dona: true, ver_barras: true, ver_tabla: true, ver_comentarios: true })
  
  // INTERACCIÓN
  const [proyectoGrafica, setProyectoGrafica] = useState(null) 
  const [faseInteractiva, setFaseInteractiva] = useState(null)
  
  const [logoCliente, setLogoCliente] = useState('')
  const [empresasCatalogo, setEmpresasCatalogo] = useState([])

  const navigate = useNavigate()

  useEffect(() => {
    fetchData()
    cargarMapaGeoJSON()
  }, [])

  // Descarga del GeoJSON de México
  const cargarMapaGeoJSON = async () => {
    try {
      const res = await fetch("https://raw.githubusercontent.com/angelnmara/geojson/master/mexicoHigh.json")
      if (!res.ok) throw new Error("Error en servidor principal")
      const data = await res.json()
      setGeoData(data)
    } catch (err) {
      console.warn("Fallo el enlace principal, intentando espejo...", err)
      try {
        const res2 = await fetch("https://raw.githubusercontent.com/isaacvfp/mexico-geojson/master/mexico.json")
        if (!res2.ok) throw new Error("Error en el espejo alternativo")
        const data2 = await res2.json()
        setGeoData(data2)
      } catch (errorEspejo) {
        console.error("No se pudo cargar el mapa de México de ninguna fuente:", errorEspejo)
      }
    } finally {
      setGeoLoading(false)
    }
  }

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: perfil } = await supabase.from('perfiles').select('vistas_dashboard, rol').eq('id', user.id).single()
      
      if (perfil) {
        setRolActual(perfil.rol) 
        if (perfil.vistas_dashboard) setVistas(perfil.vistas_dashboard)
      }

      const { data: projData } = await supabase.from('proyectos').select('*')
      const { data: faseData } = await supabase.from('fases').select('*')
      const { data: empData } = await supabase.from('empresas').select('nombre, logo_url')
      
      setEmpresasCatalogo(empData || [])
      setProyectos(projData || [])
      setFases(faseData || [])

      if (perfil?.rol === 'cliente' && projData && projData.length > 0 && projData[0].empresa) {
        const empEncontrada = empData?.find(e => e.nombre === projData[0].empresa)
        if (empEncontrada && empEncontrada.logo_url) setLogoCliente(empEncontrada.logo_url)
      }
    } catch (error) {
      console.error('Error:', error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

  // =========================================
  // LÓGICA DE FILTRADO EN CASCADA
  // =========================================
  let proyectosFiltrados = proyectos;
  
  if (rolActual !== 'cliente' && empresaSeleccionada !== 'Todas') {
    proyectosFiltrados = proyectosFiltrados.filter(p => p.empresa === empresaSeleccionada)
  }
  
  if (estadoSeleccionado !== 'Todos') {
    proyectosFiltrados = proyectosFiltrados.filter(p => p.ciudad === estadoSeleccionado)
  }

  const cedesUnicas = ['Todas', ...new Set(proyectosFiltrados.map(p => p.cede).filter(Boolean))]
  if (cedeSeleccionada !== 'Todas') {
    proyectosFiltrados = proyectosFiltrados.filter(p => p.cede === cedeSeleccionada)
  }

  // =========================================
  // CÁLCULOS GENERALES
  // =========================================
  const idsProyectosFiltrados = proyectosFiltrados.map(p => p.id)
  const fasesFiltradas = fases.filter(f => idsProyectosFiltrados.includes(f.proyecto_id))

  const totalReal = fasesFiltradas.reduce((acc, curr) => acc + Number(curr.porcentaje_real || 0), 0)
  const promedioGeneral = fasesFiltradas.length > 0 ? Math.round(totalReal / fasesFiltradas.length) : 0
  const donutData = [
    { name: 'Completado', value: promedioGeneral },
    { name: 'Restante', value: 100 - promedioGeneral }
  ]
  const COLORS = ['#007bff', '#e9ecef']

  const proyectosConAvance = proyectosFiltrados.map(p => {
    const fasesP = fases.filter(f => f.proyecto_id === p.id)
    const tReal = fasesP.reduce((acc, curr) => acc + Number(curr.porcentaje_real || 0), 0)
    return { ...p, avancePromedio: fasesP.length > 0 ? Math.round(tReal / fasesP.length) : 0 }
  })

  // =========================================
  // CÁLCULOS GRÁFICA DE BARRAS POR PROYECTO
  // =========================================
  let barData = []
  if (proyectoGrafica) {
    const fasesDelProyectoSeleccionado = fases.filter(f => f.proyecto_id === proyectoGrafica.id)
    barData = fasesDelProyectoSeleccionado.map(f => ({
      name: f.tipo_fase,
      Estimado: Number(f.porcentaje_estimado || 0),
      Real: Number(f.porcentaje_real || 0),
      comentarios: f.comentario && f.comentario.trim() !== '' ? [{ proyecto: proyectoGrafica.titulo, texto: f.comentario }] : []
    }))
  }
  const alturaGraficoBarras = Math.max(250, barData.length * 60)

  const handleBarClick = (data) => {
    const faseEncontrada = barData.find(b => b.name === data.name)
    setFaseInteractiva(faseEncontrada)
  }

  // --- LOGO DINÁMICO ---
  let logoMostrar = logoCliente;
  if (rolActual !== 'cliente' && empresaSeleccionada !== 'Todas') {
    const empData = empresasCatalogo.find(e => e.nombre === empresaSeleccionada)
    logoMostrar = empData?.logo_url || ''
  } else if (rolActual !== 'cliente' && empresaSeleccionada === 'Todas') {
    logoMostrar = ''
  }

  // 🔍 CONFIGURACIÓN DINÁMICA DE COORDENADAS Y ZOOM DEL MAPA
  const configMapa = (estadoSeleccionado !== 'Todos' && COORDENADAS_ESTADOS[estadoSeleccionado])
    ? COORDENADAS_ESTADOS[estadoSeleccionado]
    : { center: [-102, 23.8], scale: 1850 };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', backgroundColor: '#f4f6f9', minHeight: '100vh' }}>
      
      {/* SECCIÓN SUPERIOR LOGOS */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '20px', padding: '0 5px', flexWrap: 'wrap' }}>
        <img src="/iconoERA.png" alt="Logo de Era Group" style={{ width: '100%', maxWidth: '70px', objectFit: 'contain' }} />
        {logoMostrar && (
          <>
            <div style={{ height: '40px', width: '2px', backgroundColor: '#adb5bd', margin: '0 15px', borderRadius: '2px' }}></div>
            <img src={logoMostrar} alt="Logo del Cliente" style={{ width: '100%', maxWidth: '120px', objectFit: 'contain' }} />
          </>
        )}
      </div>

      {/* CABECERA Y NAVEGACIÓN */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', gap: '15px' }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <h2 style={{ margin: 0, color: '#333', fontSize: '20px' }}>Portal de Gestión de Proyectos</h2>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {rolActual === 'admin' && (
              <button onClick={() => navigate('/panel-admin')} style={{ padding: '6px 12px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}> Panel Admin</button>
            )}
            {(rolActual === 'admin' || rolActual === 'usuario') && (
              <button onClick={() => navigate('/panel-usuarios')} style={{ padding: '6px 12px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}> Panel Operativo</button>
            )}
          </div>
        </div>
        <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Cerrar Sesión</button>
      </div>

      {loading ? (
        <p style={{ textAlign: 'center', marginTop: '40px', fontSize: '18px' }}>Cargando información del dashboard...</p>
      ) : (
        <>
          {/* BARRA DE FILTROS CEDE / EMPRESA */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '15px', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            {rolActual !== 'cliente' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
                <label style={{ fontWeight: 'bold', color: '#17a2b8', fontSize: '14px', whiteSpace: 'nowrap' }}>Empresa:</label>
                <select value={empresaSeleccionada} onChange={(e) => {setEmpresaSeleccionada(e.target.value); setEstadoSeleccionado('Todos'); setCedeSeleccionada('Todas'); setProyectoGrafica(null); setFaseInteractiva(null)}} style={{ padding: '8px', borderRadius: '4px', border: '2px solid #17a2b8', width: '100%', cursor: 'pointer', outline: 'none' }}>
                  <option value="Todas">-- Todas (Vista Global) --</option>
                  {empresasCatalogo.map(emp => (<option key={emp.nombre} value={emp.nombre}>{emp.nombre}</option>))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
              <label style={{ fontWeight: 'bold', color: '#333', fontSize: '14px', whiteSpace: 'nowrap' }}>Filtrar CEDE:</label>
              <select value={cedeSeleccionada} onChange={(e) => {setCedeSeleccionada(e.target.value); setProyectoGrafica(null); setFaseInteractiva(null)}} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ced4da', width: '100%', cursor: 'pointer' }}>
                {cedesUnicas.map(cede => (<option key={cede} value={cede}>{cede}</option>))}
              </select>
            </div>
          </div>

          {/* 🗺️ TARJETA GRANDE SUPERIOR: MAPA INTERACTIVO DE MÉXICO CON ZOOM */}
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '25px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#333', fontSize: '18px' }}> Cobertura  Nacional ({estadoSeleccionado})</h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#666' }}>
                  Selecciona un estado en color <span style={{ color: '#007bff', fontWeight: 'bold' }}>Azul</span> para enfocarlo en pantalla.
                </p>
              </div>
              {estadoSeleccionado !== 'Todos' && (
                <button onClick={() => { setEstadoSeleccionado('Todos'); setProyectoGrafica(null); }} style={{ padding: '8px 14px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>
                  ✖ Ver Todo México 
                </button>
              )}
            </div>

            {geoLoading ? (
              <p style={{ textAlign: 'center', padding: '60px 0', color: '#007bff', fontStyle: 'italic' }}>Cargando mapa interactivo...</p>
            ) : !geoData ? (
              <p style={{ textAlign: 'center', padding: '20px', color: '#dc3545' }}>No se pudo cargar la cartografía del mapa.</p>
            ) : (
              <div style={{ width: '100%', height: '520px', display: 'flex', justifyContent: 'center', backgroundColor: '#f8f9fa', borderRadius: '8px', padding: '10px', boxSizing: 'border-box', overflow: 'hidden' }}>
                {/* 🔍 MAPA CON PROYECTADO DINÁMICO */}
                <ComposableMap 
                  projection="geoMercator" 
                  projectionConfig={{ scale: configMapa.scale, center: configMapa.center }} 
                  style={{ width: "100%", height: "100%", transition: "all 0.5s ease" }}
                >
                  <Geographies geography={geoData}>
                    {({ geographies }) =>
                      geographies.map((geo) => {
                        const nombreGeo = geo.properties.name || geo.properties.NAME_1 || geo.properties.estado;
                        const nombreLimpio = normalizarEstado(nombreGeo);
                        const isSelected = estadoSeleccionado === nombreLimpio;
                        
                        const proyectosEnEstado = (rolActual !== 'cliente' && empresaSeleccionada !== 'Todas' ? proyectos.filter(p => p.empresa === empresaSeleccionada) : proyectos).filter(p => p.ciudad === nombreLimpio).length;
                        
                        return (
                          <Geography
                            key={geo.rsmKey}
                            geography={geo}
                            onClick={() => {
                              if (proyectosEnEstado === 0) return;
                              if (estadoSeleccionado === nombreLimpio) setEstadoSeleccionado('Todos');
                              else setEstadoSeleccionado(nombreLimpio);
                              setCedeSeleccionada('Todas');
                              setProyectoGrafica(null);
                              setFaseInteractiva(null);
                            }}
                            style={{
                              default: {
                                fill: isSelected ? "#28a745" : (proyectosEnEstado > 0 ? "#007bff" : "#e0e0e0"),
                                stroke: "#FFF",
                                strokeWidth: 0.8,
                                outline: "none",
                                cursor: proyectosEnEstado > 0 ? "pointer" : "default"
                              },
                              hover: {
                                fill: proyectosEnEstado > 0 ? "#17a2b8" : "#e0e0e0",
                                stroke: "#FFF",
                                strokeWidth: 0.8,
                                outline: "none",
                                cursor: proyectosEnEstado > 0 ? "pointer" : "default"
                              },
                              pressed: {
                                fill: "#28a745",
                                stroke: "#FFF",
                                strokeWidth: 0.8,
                                outline: "none",
                              }
                            }}
                          />
                        );
                      })
                    }
                  </Geographies>
                </ComposableMap>
              </div>
            )}
          </div>

          {/* FILA INFERIOR: DONA + PROYECTOS (LADO A LADO) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
            
            {/* GRÁFICA DONA GLOBAL */}
            {vistas.ver_dona && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', textAlign: 'center' }}>
              <h3 style={{ marginBottom: '5px', color: '#333' }}>Avance Total General</h3>
              <p style={{ fontSize: '13px', color: '#666', margin: '0 0 15px 0' }}>Promedio de la selección actual</p>
              {fasesFiltradas.length === 0 ? (
                <p style={{ marginTop: '40px', color: '#6c757d' }}>No hay proyectos en esta selección.</p>
              ) : (
                <div style={{ width: '100%', height: '220px', position: 'relative' }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={donutData} innerRadius={60} outerRadius={80} startAngle={90} endAngle={-270} dataKey="value">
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

            {/* LISTA DE PROYECTOS (TARJETAS INDIVIDUALES) */}
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', maxHeight: '350px', overflowY: 'auto' }}>
              <h3 style={{ marginBottom: '5px', color: '#333', fontSize: '16px' }}>Proyectos en Ejecución</h3>
              <p style={{ fontSize: '13px', color: '#007bff', margin: '0 0 15px 0', fontWeight: 'bold' }}> Haz clic en un proyecto para desplegar sus fases</p>
              
              {proyectosConAvance.length === 0 ? (
                <p style={{ color: '#6c757d' }}>No hay proyectos para mostrar en este filtro.</p>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {proyectosConAvance.map(p => {
                    const isSelected = proyectoGrafica?.id === p.id;
                    return (
                      <div 
                        key={p.id} 
                        onClick={() => { setProyectoGrafica(p); setFaseInteractiva(null); }} 
                        style={{ padding: '12px', border: isSelected ? '2px solid #007bff' : '1px solid #dee2e6', borderRadius: '8px', cursor: 'pointer', backgroundColor: isSelected ? '#f4faff' : 'white', transition: 'all 0.2s' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                          <strong style={{ fontSize: '14px', color: '#333' }}>{p.titulo}</strong>
                          <span style={{ fontSize: '12px', color: '#666' }}>{p.cede}</span>
                        </div>
                        <div style={{ width: '100%', backgroundColor: '#e9ecef', borderRadius: '4px', height: '8px', overflow: 'hidden', marginBottom: '5px' }}>
                          <div style={{ width: `${p.avancePromedio}%`, backgroundColor: p.avancePromedio === 100 ? '#28a745' : '#007bff', height: '100%' }}></div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '11px', fontWeight: 'bold', color: p.avancePromedio === 100 ? '#28a745' : '#007bff' }}>
                          {p.avancePromedio}% Completado
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* GRÁFICA DE BARRAS INDIVIDUAL POR PROYECTO */}
          {vistas.ver_barras && proyectoGrafica && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '30px', border: '2px solid #007bff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, color: '#007bff', fontSize: '18px' }}>Desglose de Fases: {proyectoGrafica.titulo}</h3>
                <button onClick={() => {setProyectoGrafica(null); setFaseInteractiva(null)}} style={{ background: 'none', border: 'none', color: '#dc3545', cursor: 'pointer', fontWeight: 'bold' }}>✖ Cerrar Detalle</button>
              </div>
              
              {barData.length === 0 ? (
                <p style={{ marginTop: '20px', color: '#6c757d' }}>Este proyecto no tiene fases configuradas.</p>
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
          
          {/* JUSTIFICACIONES / COMENTARIOS */}
          {vistas.ver_comentarios && proyectoGrafica && (
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '30px', minHeight: '100px' }}>
            <h3 style={{ margin: '0 0 15px 0', color: '#333' }}>
              Justificaciones {faseInteractiva ? `- Fase: ${faseInteractiva.name}` : ''}
            </h3>
            
            {!faseInteractiva ? (
              <p style={{ color: '#6c757d', fontStyle: 'italic', margin: 0 }}>
                 Haz clic sobre alguna barra azul marino ("Real") en la gráfica superior para visualizar sus comentarios de atraso.
              </p>
            ) : faseInteractiva.comentarios.length === 0 ? (
              <p style={{ color: '#28a745', fontWeight: 'bold', margin: 0 }}>
                 Esta fase no presenta comentarios o atrasos.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {faseInteractiva.comentarios.map((c, i) => (
                  <div key={i} style={{ padding: '10px 15px', borderLeft: '4px solid #dc3545', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                    <span style={{ fontSize: '15px', color: '#333' }}>{c.texto}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* TABLA DE PROYECTOS */}
          {vistas.ver_tabla && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
              <h3 style={{ marginBottom: '15px', color: '#333' }}>Listado General (Filtrado)</h3>
              {proyectosFiltrados.length === 0 ? (
                <p style={{ color: '#6c757d' }}>No hay proyectos en esta CEDE o Estado.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                        <th style={{ padding: '12px' }}>Título</th>
                        <th style={{ padding: '12px' }}>CEDE</th>
                        <th style={{ padding: '12px' }}>Estado/Ciudad</th>
                        <th style={{ padding: '12px' }}>Fecha Inicio</th>
                        <th style={{ padding: '12px' }}>Estatus</th>
                        <th style={{ padding: '12px', textAlign: 'center' }}>Reportes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proyectosFiltrados.map((p) => (
                        <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6' }}>
                          <td style={{ padding: '10px', textAlign: 'left', fontWeight: 'bold' }}>{p.titulo}</td>
                          <td style={{ padding: '10px', textAlign: 'left' }}>{p.cede}</td>
                          <td style={{ padding: '10px' , textAlign: 'left' }}>{p.ciudad}</td>
                          <td style={{ padding: '10px' , textAlign: 'left' }}>{p.fecha_inicio}</td>
                          <td style={{ padding: '10px' , textAlign: 'left' }}>
                            <span style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '12px', backgroundColor: p.estatus === 'En progreso' ? '#fff3cd' : '#e2e3e5', color: p.estatus === 'En progreso' ? '#856404' : '#383d41', whiteSpace: 'nowrap' }}>
                              {p.estatus}
                            </span>
                          </td>
                          <td style={{ padding: '12px', textAlign: 'center' }}>
                            {p.url_reportes ? (
                              <a href={p.url_reportes.startsWith('http') ? p.url_reportes : `https://${p.url_reportes}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', padding: '6px 12px', backgroundColor: '#003366', color: 'white', textDecoration: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>📁 Ver Archivos</a>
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