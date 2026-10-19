import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { ComposableMap, Geographies, Geography } from "react-simple-maps"
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

const ESTADOS_MEXICO = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
]

const REGIONES_MEXICO = {
  'Noroeste': ['Baja California', 'Baja California Sur', 'Chihuahua', 'Durango', 'Sinaloa', 'Sonora'],
  'Noreste': ['Coahuila', 'Nuevo León', 'Tamaulipas'],
  'Occidente': ['Aguascalientes', 'Colima', 'Guanajuato', 'Jalisco', 'Michoacán', 'Nayarit', 'Querétaro', 'San Luis Potosí', 'Zacatecas'],
  'Centro': ['Ciudad de México', 'Estado de México', 'Hidalgo', 'Morelos'],
  'Suroeste': ['Guerrero', 'Oaxaca', 'Puebla', 'Tlaxcala', 'Veracruz'],
  'Sureste': ['Campeche', 'Chiapas', 'Quintana Roo', 'Tabasco', 'Yucatán']
};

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

const normalizarEstado = (nombreMapa) => {
  if (!nombreMapa) return ""
  let n = nombreMapa.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
  if (n === "distrito federal" || n === "cdmx") return "Ciudad de México"
  if (n === "mexico" || n === "estado de mexico") return "Estado de México"
  if (n.includes("coahuila")) return "Coahuila"
  if (n.includes("michoacan")) return "Michoacán"
  if (n.includes("veracruz")) return "Veracruz"
  return ESTADOS_MEXICO.find(e => e.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() === n) || nombreMapa
}

const obtenerColorAvance = (avance) => {
  if (avance <= 20) return '#007bff'; 
  if (avance >= 100) return '#28a745'; 
  return '#ffc107'; 
}

const parsearProyectos = (dato) => {
  if (!dato) return [];
  if (Array.isArray(dato)) return dato;
  if (typeof dato === 'string') {
    try {
      const parsed = JSON.parse(dato);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      return dato.replace(/^\{|\}$/g, '').split(',').map(s => s.replace(/^"|"$/g, '').trim()).filter(Boolean);
    }
  }
  return [];
}

export default function Dashboard({ modoEmbebido = false }) {
  const [proyectos, setProyectos] = useState([])
  const [fases, setFases] = useState([])
  const [loading, setLoading] = useState(true)
  
  const [geoData, setGeoData] = useState(null)
  const [geoLoading, setGeoLoading] = useState(true)

  const [empresaSeleccionada, setEmpresaSeleccionada] = useState('Todas') 
  const [regionSeleccionada, setRegionSeleccionada] = useState('Todas') 
  const [estadoSeleccionado, setEstadoSeleccionado] = useState('Todos') 
  
  const [rolActual, setRolActual] = useState(null) 
  const [perfilUsuario, setPerfilUsuario] = useState(null)
  const [vistas, setVistas] = useState({ ver_dona: true, ver_barras: true, ver_tabla: true, ver_comentarios: true })
  
  const [macroSeleccionado, setMacroSeleccionado] = useState(null)
  const [grupoSeleccionado, setGrupoSeleccionado] = useState(null) 
  const [subProyectoGrafica, setSubProyectoGrafica] = useState(null) 
  const [faseInteractiva, setFaseInteractiva] = useState(null)
  
  const [logoCliente, setLogoCliente] = useState('')
  const [empresasCatalogo, setEmpresasCatalogo] = useState([])

  const fechaLocalHoy = new Date().toLocaleDateString('en-CA');
  const [modalReporteAbierto, setModalReporteAbierto] = useState(false);
  const [fechaReporte, setFechaReporte] = useState(fechaLocalHoy);
  const [datosReporte, setDatosReporte] = useState(null);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [generandoPDF, setGenerandoPDF] = useState(false);

  const navigate = useNavigate()

  useEffect(() => {
    fetchData()
    cargarMapaGeoJSON()
  }, [])

  const cargarMapaGeoJSON = async () => {
    try {
      const res = await fetch("https://raw.githubusercontent.com/angelnmara/geojson/master/mexicoHigh.json")
      if (!res.ok) throw new Error("Error en servidor principal")
      const data = await res.json()
      setGeoData(data)
    } catch (err) {
      try {
        const res2 = await fetch("https://raw.githubusercontent.com/isaacvfp/mexico-geojson/master/mexico.json")
        if (!res2.ok) throw new Error("Error espejo alternativo")
        const data2 = await res2.json()
        setGeoData(data2)
      } catch (errorEspejo) {
        console.error("No se pudo cargar mapa de México:", errorEspejo)
      }
    } finally {
      setGeoLoading(false)
    }
  }

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: perfil } = await supabase.from('perfiles').select('vistas_dashboard, rol, empresa, proyectos_asignados').eq('id', user.id).single()
      
      if (perfil) {
        setRolActual(perfil.rol) 
        setPerfilUsuario(perfil)
        if (perfil.vistas_dashboard) setVistas(perfil.vistas_dashboard)
      }

      const { data: projData } = await supabase.from('proyectos').select('*')
      const { data: faseData } = await supabase.from('fases').select('*')
      const { data: empData } = await supabase.from('empresas').select('nombre, logo_url')
      
      setEmpresasCatalogo(empData || [])
      setProyectos(projData || [])
      setFases(faseData || [])

      if (perfil?.rol === 'cliente' && perfil.empresa) {
        const empEncontrada = empData?.find(e => e.nombre === perfil.empresa)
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

  let proyectosFiltradosRaw = proyectos || [];
  
  if (rolActual === 'cliente') {
    const proyectosAutorizados = parsearProyectos(perfilUsuario?.proyectos_asignados);
    proyectosFiltradosRaw = proyectosFiltradosRaw.filter(p => 
      proyectosAutorizados.includes(p.titulo) && 
      (!perfilUsuario?.empresa || p.empresa === perfilUsuario.empresa)
    );
  } else {
    if (empresaSeleccionada !== 'Todas') {
      proyectosFiltradosRaw = proyectosFiltradosRaw.filter(p => p.empresa === empresaSeleccionada)
    }
  }

  if (regionSeleccionada !== 'Todas') {
    const estadosRegion = REGIONES_MEXICO[regionSeleccionada] || [];
    proyectosFiltradosRaw = proyectosFiltradosRaw.filter(p => estadosRegion.includes(p.ciudad))
  }
  if (estadoSeleccionado !== 'Todos') {
    proyectosFiltradosRaw = proyectosFiltradosRaw.filter(p => p.ciudad === estadoSeleccionado)
  }

  const generarDatosReporte = async () => {
    setCargandoReporte(true);
    setDatosReporte(null);
    try {
      const finDelDia = new Date(`${fechaReporte}T23:59:59`);
      const isoToFetch = finDelDia.toISOString();

      let allHistoData = [];
      let fromRow = 0;
      const pageSize = 1000;
      let fetchMore = true;

      while (fetchMore) {
        const { data, error } = await supabase
          .from('historial_fases')
          .select('*')
          .lte('fecha_registro', isoToFetch)
          .order('fecha_registro', { ascending: true })
          .range(fromRow, fromRow + pageSize - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allHistoData = allHistoData.concat(data);
          fromRow += pageSize;
          if (data.length < pageSize) fetchMore = false;
        } else {
          fetchMore = false;
        }
      }

      const latestFases = {};
      allHistoData.forEach(h => {
        if (!latestFases[h.proyecto_id]) latestFases[h.proyecto_id] = {};
        latestFases[h.proyecto_id][h.tipo_fase] = h;
      });

      let proyectosParaReporte = proyectosFiltradosRaw.map(p => {
        const fasesDelProyecto = latestFases[p.id] ? Object.values(latestFases[p.id]) : [];
        const tr = fasesDelProyecto.reduce((sum, f) => sum + Number(f.porcentaje_real || 0), 0);
        const avanceIndividual = fasesDelProyecto.length > 0 ? Math.round(tr / fasesDelProyecto.length) : 0;
        return { ...p, avancePromedio: avanceIndividual };
      });

      const macroProyectosMapRep = proyectosParaReporte.reduce((acc, p) => {
        const key = p.titulo || p.folio || 'Sin Titulo';
        if (!acc[key]) {
          acc[key] = { id: key, folio: p.folio, titulo: p.titulo, empresa: p.empresa, subProyectos: [] };
        }
        acc[key].subProyectos.push(p);
        return acc;
      }, {});

      const macrosRep = Object.values(macroProyectosMapRep).map(macro => {
        const total = macro.subProyectos.reduce((sum, sp) => sum + sp.avancePromedio, 0);
        macro.avancePromedio = macro.subProyectos.length > 0 ? Math.round(total / macro.subProyectos.length) : 0;
        return macro;
      });

      const regionesRep = Object.keys(REGIONES_MEXICO).map(regName => {
        const estados = REGIONES_MEXICO[regName];
        const proysEnRegion = proyectosParaReporte.filter(p => estados.includes(p.ciudad));
        const sum = proysEnRegion.reduce((acc, p) => acc + p.avancePromedio, 0);
        const avg = proysEnRegion.length > 0 ? Math.round(sum / proysEnRegion.length) : 0;
        return { nombre: regName, avancePromedio: avg, totalFrentes: proysEnRegion.length };
      }).filter(r => r.totalFrentes > 0); 

      const gruposMapRep = proyectosParaReporte.reduce((acc, p) => {
        const matches = [...(p.cede || '').matchAll(/\(([^)]+)\)/g)];
        const nombreGrupo = matches.length > 0 ? matches[matches.length - 1][1].trim() : 'Frentes Independientes';
        if (!acc[nombreGrupo]) acc[nombreGrupo] = { nombre: nombreGrupo, subProyectos: [] };
        acc[nombreGrupo].subProyectos.push(p);
        return acc;
      }, {});

      const gruposRep = Object.values(gruposMapRep).map(g => {
        const total = g.subProyectos.reduce((sum, p) => sum + p.avancePromedio, 0);
        const avg = g.subProyectos.length > 0 ? Math.round(total / g.subProyectos.length) : 0;
        return { nombre: g.nombre, avancePromedio: avg, totalFrentes: g.subProyectos.length };
      });
      gruposRep.sort((a, b) => a.nombre.localeCompare(b.nombre, undefined, {numeric: true}));

      const sumFrentes = proyectosParaReporte.reduce((sum, p) => sum + p.avancePromedio, 0);
      const promGlobal = proyectosParaReporte.length > 0 ? Math.round(sumFrentes / proyectosParaReporte.length) : 0;

      setDatosReporte({
        macros: macrosRep || [],
        regiones: regionesRep || [],
        grupos: gruposRep || [],
        promedioGlobal: promGlobal || 0,
        totalFrentesActivos: proyectosParaReporte.length || 0
      });

    } catch (err) {
      alert("Hubo un error al generar el reporte histórico: " + err.message);
    }
    setCargandoReporte(false);
  };

  const handleDescargarPDF = async () => {
    const input = document.getElementById('seccion-imprimir');
    if (!input) return;

    setGenerandoPDF(true);
    await new Promise(resolve => setTimeout(resolve, 150)); 

    try {
      const canvas = await html2canvas(input, {
        scale: 2, 
        useCORS: true, 
        backgroundColor: '#ffffff'
      });
      
      const imgData = canvas.toDataURL('image/png');
      
      const pdfWidth = 210; 
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: [pdfWidth, Math.max(297, pdfHeight)] 
      });
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Reporte_Operativo_${fechaReporte}.pdf`);
      
    } catch (error) {
      console.error("Error al generar PDF:", error);
      alert("Lo sentimos, hubo un error al crear el archivo PDF.");
    } finally {
      setGenerandoPDF(false);
    }
  };

  const proyectosFiltrados = proyectosFiltradosRaw.map(p => {
    const fs = fases.filter(f => f.proyecto_id === p.id);
    const tr = fs.reduce((sum, f) => sum + Number(f.porcentaje_real||0), 0);
    const avanceIndividual = fs.length > 0 ? Math.round(tr/fs.length) : 0;
    return { ...p, avancePromedio: avanceIndividual };
  });

  const macroProyectosMap = proyectosFiltrados.reduce((acc, p) => {
    const key = p.titulo || p.folio || 'Sin Titulo'; 
    if (!acc[key]) {
      acc[key] = {
        id: key, folio: p.folio, titulo: p.titulo, empresa: p.empresa,
        fecha_inicio: p.fecha_inicio, estatus: p.estatus, url_reportes: p.url_reportes,
        subProyectos: [], ciudades: new Set()
      };
    }
    acc[key].subProyectos.push(p);
    if (p.ciudad) acc[key].ciudades.add(p.ciudad);
    return acc;
  }, {});

  const macroProyectos = Object.values(macroProyectosMap).map(macro => {
    const fasesMacro = fases.filter(f => macro.subProyectos?.some(sp => sp.id === f.proyecto_id));
    const tReal = fasesMacro.reduce((sum, f) => sum + Number(f.porcentaje_real || 0), 0);
    macro.avancePromedio = fasesMacro.length > 0 ? Math.round(tReal / fasesMacro.length) : 0;
    macro.estadosArray = Array.from(macro.ciudades || []);
    return macro;
  });

  let gruposDelMacro = [];
  if (macroSeleccionado) {
    const gruposMap = (macroSeleccionado.subProyectos || []).reduce((acc, sp) => {
      const matches = [...(sp.cede || '').matchAll(/\(([^)]+)\)/g)];
      const nombreGrupo = matches.length > 0 ? matches[matches.length - 1][1].trim() : 'Frentes Independientes';
      
      if (!acc[nombreGrupo]) {
        acc[nombreGrupo] = { 
            id: nombreGrupo, nombre: nombreGrupo, subProyectos: [], 
            avancePromedio: 0, tipo: 'grupo', folio: macroSeleccionado.folio, empresa: macroSeleccionado.empresa 
        };
      }
      acc[nombreGrupo].subProyectos.push(sp);
      return acc;
    }, {});

    gruposDelMacro = Object.values(gruposMap).map(g => {
      const total = g.subProyectos?.reduce((sum, p) => sum + p.avancePromedio, 0) || 0;
      g.avancePromedio = g.subProyectos?.length > 0 ? Math.round(total / g.subProyectos.length) : 0;
      return g;
    });

    gruposDelMacro.sort((a, b) => a.nombre.localeCompare(b.nombre, undefined, {numeric: true}));
  }

  const totalGlobalFases = fases.filter(f => proyectosFiltrados.map(p=>p.id).includes(f.proyecto_id));
  const totalGlobalReal = totalGlobalFases.reduce((acc, curr) => acc + Number(curr.porcentaje_real || 0), 0)
  const promedioGeneral = totalGlobalFases.length > 0 ? Math.round(totalGlobalReal / totalGlobalFases.length) : 0

  let donaAvance = promedioGeneral;
  let donaTitulo = regionSeleccionada !== 'Todas' ? `Avance Global: Región ${regionSeleccionada}` : 'Avance Total General';
  let donaSubtitulo = regionSeleccionada !== 'Todas' ? `Promedio de frentes en la zona` : 'Promedio de todos los frentes activos';

  if (subProyectoGrafica) {
    donaAvance = subProyectoGrafica.avancePromedio;
    donaTitulo = `Avance: ${subProyectoGrafica.cede}`;
    donaSubtitulo = `Frente especifico`;
  } else if (grupoSeleccionado) {
    donaAvance = grupoSeleccionado.avancePromedio;
    donaTitulo = `Avance: ${grupoSeleccionado.nombre}`;
    donaSubtitulo = `Promedio de ${grupoSeleccionado.subProyectos?.length || 0} Frentes asignados`;
  } else if (macroSeleccionado) {
    donaAvance = macroSeleccionado.avancePromedio;
    donaTitulo = `Avance: ${macroSeleccionado.titulo}`;
    donaSubtitulo = `Promedio de ${macroSeleccionado.subProyectos?.length || 0} Frentes totales`;
  }

  const donutData = [
    { name: 'Completado', value: donaAvance },
    { name: 'Restante', value: 100 - donaAvance }
  ]
  const COLORS = [obtenerColorAvance(donaAvance), '#e9ecef']

  let barData = []
  if (subProyectoGrafica) {
    const fasesDelSub = fases.filter(f => f.proyecto_id === subProyectoGrafica.id)
    barData = fasesDelSub.map(f => ({
      name: f.tipo_fase,
      Estimado: Number(f.porcentaje_estimado || 0),
      Real: Number(f.porcentaje_real || 0),
      comentarios: f.comentario && f.comentario.trim() !== '' ? [{ texto: f.comentario }] : []
    }))
  }
  const alturaGraficoBarras = Math.max(250, barData.length * 60)

  const handleBarClick = (data) => {
    const faseEncontrada = barData.find(b => b.name === data.name)
    setFaseInteractiva(faseEncontrada)
  }

  let datosTabla = [];
  if (estadoSeleccionado !== 'Todos') {
    datosTabla = proyectosFiltrados.map(p => ({ ...p, tipo: 'frente' }));
  } else if (grupoSeleccionado) {
    datosTabla = grupoSeleccionado.subProyectos?.map(p => ({ ...p, tipo: 'frente' })) || [];
  } else if (macroSeleccionado) {
    datosTabla = gruposDelMacro; 
  } else {
    datosTabla = macroProyectos.map(m => ({ ...m, tipo: 'macro' }));
  }

  let logoMostrar = logoCliente;
  if (rolActual !== 'cliente' && empresaSeleccionada !== 'Todas') {
    const empData = empresasCatalogo.find(e => e.nombre === empresaSeleccionada)
    logoMostrar = empData?.logo_url || ''
  } else if (rolActual !== 'cliente' && empresaSeleccionada === 'Todas') {
    logoMostrar = ''
  }

  const configMapa = (estadoSeleccionado !== 'Todos' && COORDENADAS_ESTADOS[estadoSeleccionado])
    ? COORDENADAS_ESTADOS[estadoSeleccionado]
    : { center: [-102, 23.8], scale: 1850 };

  const isVistaGeneral = !macroSeleccionado && !grupoSeleccionado && estadoSeleccionado === 'Todos';
  const esProjectManager = rolActual === 'admin' || rolActual === 'project_manager';

  return (
    <div style={{ padding: modoEmbebido ? '0' : '20px', fontFamily: 'sans-serif', backgroundColor: modoEmbebido ? 'transparent' : '#f4f6f9', minHeight: modoEmbebido ? 'auto' : '100vh' }}>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          #seccion-imprimir, #seccion-imprimir * { visibility: visible; }
          #seccion-imprimir { position: absolute; left: 0; top: 0; width: 100%; margin: 0; padding: 20px; }
          .no-print { display: none !important; }
          @page { size: portrait; margin: 10mm; }
        }
      `}</style>

      {!modoEmbebido && (
        <>
          <div className="no-print" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '20px', padding: '0 5px', flexWrap: 'wrap' }}>
            <img src="/iconoERA.png" alt="Logo de Era Group" style={{ width: '100%', maxWidth: '70px', objectFit: 'contain' }} />
            {logoMostrar && (
              <>
                <div style={{ height: '40px', width: '2px', backgroundColor: '#adb5bd', margin: '0 15px', borderRadius: '2px' }}></div>
                <img src={logoMostrar} alt="Logo del Cliente" style={{ width: '100%', maxWidth: '120px', objectFit: 'contain' }} />
              </>
            )}
          </div>

          <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', gap: '15px' }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
              <h2 style={{ margin: 0, color: '#333', fontSize: '20px' }}>Portal de Gestion de Proyectos</h2>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {esProjectManager && (
                  <button onClick={() => navigate('/panel-admin')} style={{ padding: '6px 12px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>Panel Project Manager</button>
                )}
                {(esProjectManager || rolActual === 'usuario' || rolActual === 'operativo') && (
                  <button onClick={() => navigate('/panel-usuarios')} style={{ padding: '6px 12px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>Panel Operativo</button>
                )}
              </div>
            </div>
            <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Cerrar Sesion</button>
          </div>
        </>
      )}

      {loading ? (
        <p className="no-print" style={{ textAlign: 'center', marginTop: '40px', fontSize: '18px' }}>Cargando informacion del dashboard...</p>
      ) : (
        <>
          <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '15px', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            
            {rolActual !== 'cliente' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
                <label style={{ fontWeight: 'bold', color: '#17a2b8', fontSize: '14px', whiteSpace: 'nowrap' }}>Empresa:</label>
                <select value={empresaSeleccionada} onChange={(e) => {setEmpresaSeleccionada(e.target.value); setEstadoSeleccionado('Todos'); setMacroSeleccionado(null); setGrupoSeleccionado(null); setSubProyectoGrafica(null); setFaseInteractiva(null)}} style={{ padding: '8px', borderRadius: '4px', border: '2px solid #17a2b8', width: '100%', cursor: 'pointer', outline: 'none' }}>
                  <option value="Todas">-- Todas (Vista Global) --</option>
                  {empresasCatalogo.map(emp => (<option key={emp.nombre} value={emp.nombre}>{emp.nombre}</option>))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
              <label style={{ fontWeight: 'bold', color: '#003366', fontSize: '14px', whiteSpace: 'nowrap' }}>Región:</label>
              <select value={regionSeleccionada} onChange={(e) => {setRegionSeleccionada(e.target.value); setEstadoSeleccionado('Todos'); setMacroSeleccionado(null); setGrupoSeleccionado(null); setSubProyectoGrafica(null); setFaseInteractiva(null)}} style={{ padding: '8px', borderRadius: '4px', border: '2px solid #003366', width: '100%', cursor: 'pointer', outline: 'none' }}>
                <option value="Todas">-- Todo México --</option>
                {Object.keys(REGIONES_MEXICO).map(reg => (<option key={reg} value={reg}>{reg}</option>))}
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', flex: 1 }}>
              <button 
                onClick={() => setModalReporteAbierto(true)} 
                style={{ padding: '10px 20px', backgroundColor: '#6f42c1', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
              >
                🖨️ Generar Reporte PDF
              </button>
            </div>
            
          </div>

          {macroSeleccionado && (
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#e7f3ff', border: '1px solid #b6d4fe', padding: '12px 20px', borderRadius: '8px', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <span style={{ fontSize: '11px', color: '#084298', fontWeight: 'bold', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Explorador de Filtros</span>
                <strong style={{ fontSize: '16px', color: '#003366' }}>
                  {macroSeleccionado.folio ? `[${macroSeleccionado.folio}] ` : ''}{macroSeleccionado.titulo} 
                  {grupoSeleccionado ? ` ➔ ${grupoSeleccionado.nombre}` : ''}
                </strong>
                <span style={{ fontSize: '13px', color: '#495057', marginLeft: '10px' }}>
                  ({grupoSeleccionado ? grupoSeleccionado.subProyectos?.length || 0 : macroSeleccionado.subProyectos?.length || 0} Frentes asignados)
                </span>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {/* ELIMINADO EL BOTON DE REPORTE AQUÍ PARA MANTENER LA VISTA LIMPIA SEGUN LO SOLICITADO */}
                <button 
                  onClick={() => { setMacroSeleccionado(null); setGrupoSeleccionado(null); setSubProyectoGrafica(null); setEstadoSeleccionado('Todos'); }}
                  style={{ padding: '8px 14px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                >
                  Volver a Vista Global
                </button>
              </div>
            </div>
          )}

          <div className="no-print" style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '25px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#333', fontSize: '18px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  Cobertura Nacional
                  {estadoSeleccionado !== 'Todos' && (
                    <span style={{ padding: '4px 12px', backgroundColor: '#007bff', color: 'white', borderRadius: '12px', fontSize: '13px', fontWeight: 'bold', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                      📍 {estadoSeleccionado}
                    </span>
                  )}
                </h3>

                <div style={{ display: 'flex', gap: '15px', marginTop: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#666', display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '12px', height: '12px', backgroundColor: '#007bff', borderRadius: '2px' }}></div> Inicio (0-20%)</span>
                  <span style={{ fontSize: '12px', color: '#666', display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '12px', height: '12px', backgroundColor: '#ffc107', borderRadius: '2px' }}></div> En proceso (21-99%)</span>
                  <span style={{ fontSize: '12px', color: '#666', display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '12px', height: '12px', backgroundColor: '#28a745', borderRadius: '2px' }}></div> Finalizado (100%)</span>
                </div>
              </div>
              {estadoSeleccionado !== 'Todos' && (
                <button onClick={() => { setEstadoSeleccionado('Todos'); setSubProyectoGrafica(null); }} style={{ padding: '8px 14px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>
                  Ver Todo Mexico
                </button>
              )}
            </div>

            {geoLoading ? (
              <p style={{ textAlign: 'center', padding: '60px 0', color: '#007bff', fontStyle: 'italic' }}>Cargando mapa interactivo...</p>
            ) : !geoData ? (
              <p style={{ textAlign: 'center', padding: '20px', color: '#dc3545' }}>No se pudo cargar la cartografia del mapa.</p>
            ) : (
              <div style={{ width: '100%', height: '520px', display: 'flex', justifyContent: 'center', backgroundColor: '#f8f9fa', borderRadius: '8px', padding: '10px', boxSizing: 'border-box', overflow: 'hidden' }}>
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
                        
                        const proyectosEnEsteEstado = proyectosFiltrados.filter(p => p.ciudad === nombreLimpio);
                        let colorFill = "#e0e0e0";

                        if (regionSeleccionada !== 'Todas' && !(REGIONES_MEXICO[regionSeleccionada] || []).includes(nombreLimpio)) {
                          colorFill = "#e0e0e0";
                        } 
                        else if (subProyectoGrafica) {
                            if (nombreLimpio === subProyectoGrafica.ciudad) {
                               colorFill = obtenerColorAvance(subProyectoGrafica.avancePromedio);
                            }
                        } else if (grupoSeleccionado) {
                            const frentesGrupo = grupoSeleccionado.subProyectos?.filter(sp => sp.ciudad === nombreLimpio) || [];
                            if (frentesGrupo.length > 0) {
                                const avg = Math.round(frentesGrupo.reduce((sum, p) => sum + p.avancePromedio, 0) / frentesGrupo.length);
                                colorFill = obtenerColorAvance(avg);
                            }
                        } else if (macroSeleccionado) {
                            if (macroSeleccionado.estadosArray?.includes(nombreLimpio)) {
                               const proysInState = macroSeleccionado.subProyectos?.filter(sp => sp.ciudad === nombreLimpio) || [];
                               const avg = proysInState.length > 0 ? Math.round(proysInState.reduce((sum, p) => sum + p.avancePromedio, 0) / proysInState.length) : 0;
                               colorFill = obtenerColorAvance(avg);
                            }
                        } else if (estadoSeleccionado !== 'Todos') {
                            if (estadoSeleccionado === nombreLimpio && proyectosEnEsteEstado.length > 0) {
                               const avg = Math.round(proyectosEnEsteEstado.reduce((sum, p) => sum + p.avancePromedio, 0) / proyectosEnEsteEstado.length);
                               colorFill = obtenerColorAvance(avg);
                            }
                        } else if (proyectosEnEsteEstado.length > 0) {
                            const avg = Math.round(proyectosEnEsteEstado.reduce((sum, p) => sum + p.avancePromedio, 0) / proyectosEnEsteEstado.length);
                            colorFill = obtenerColorAvance(avg);
                        }

                        const esClickeable = proyectosEnEsteEstado.length > 0 && 
                                             (regionSeleccionada === 'Todas' || (REGIONES_MEXICO[regionSeleccionada] || []).includes(nombreLimpio));

                        return (
                          <Geography
                            key={geo.rsmKey}
                            geography={geo}
                            onClick={() => {
                              if (!esClickeable) return;
                              if (estadoSeleccionado === nombreLimpio) {
                                setEstadoSeleccionado('Todos');
                              } else {
                                setEstadoSeleccionado(nombreLimpio);
                              }
                              setSubProyectoGrafica(null);
                              setFaseInteractiva(null);
                              setMacroSeleccionado(null); 
                              setGrupoSeleccionado(null);
                            }}
                            style={{
                              default: { fill: colorFill, stroke: "#FFF", strokeWidth: 0.8, outline: "none", cursor: esClickeable ? "pointer" : "default" },
                              hover: { fill: esClickeable ? "#17a2b8" : colorFill, stroke: "#FFF", strokeWidth: 0.8, outline: "none", cursor: esClickeable ? "pointer" : "default" },
                              pressed: { fill: obtenerColorAvance(100), stroke: "#FFF", strokeWidth: 0.8, outline: "none" }
                            }}
                          >
                            <title>{nombreLimpio}</title>
                          </Geography>
                        );
                      })
                    }
                  </Geographies>
                </ComposableMap>
              </div>
            )}
          </div>

          <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
            
            {vistas.ver_dona && (
              <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', textAlign: 'center' }}>
                <h3 style={{ marginBottom: '5px', color: '#003366', fontSize: '16px' }}>{donaTitulo}</h3>
                <p style={{ fontSize: '12px', color: '#666', margin: '0 0 15px 0' }}>{donaSubtitulo}</p>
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
                    {donaAvance}%
                  </div>
                </div>
              </div>
            )}

            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', maxHeight: '350px', overflowY: 'auto' }}>
              
              {!macroSeleccionado && !subProyectoGrafica && estadoSeleccionado === 'Todos' ? (
                <>
                  <h3 style={{ marginBottom: '5px', color: '#333', fontSize: '16px' }}>Proyectos Generales</h3>
                  <p style={{ fontSize: '13px', color: '#007bff', margin: '0 0 15px 0', fontWeight: 'bold' }}>Haz clic en un proyecto para desglosar sus grupos y frentes</p>
                  
                  {macroProyectos.length === 0 ? (
                    <p style={{ color: '#6c757d' }}>No hay proyectos para mostrar.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: '10px' }}>
                      {macroProyectos.map(macro => (
                        <div 
                          key={macro.id} 
                          onClick={() => { setMacroSeleccionado(macro); setGrupoSeleccionado(null); setSubProyectoGrafica(null); setEstadoSeleccionado('Todos'); }} 
                          style={{ padding: '12px', border: '1px solid #dee2e6', borderRadius: '8px', cursor: 'pointer', backgroundColor: 'white', transition: 'all 0.2s' }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f4faff'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                            <strong style={{ fontSize: '14px', color: '#333' }}>{macro.titulo}</strong>
                            <span style={{ fontSize: '12px', color: '#666' }}>{macro.folio}</span>
                          </div>
                          <div style={{ fontSize: '11px', color: '#888', marginBottom: '5px' }}>
                            {macro.subProyectos?.length || 0} Frentes Activos
                          </div>
                          <div style={{ width: '100%', backgroundColor: '#e9ecef', borderRadius: '4px', height: '8px', overflow: 'hidden', marginBottom: '5px' }}>
                            <div style={{ width: `${macro.avancePromedio}%`, backgroundColor: obtenerColorAvance(macro.avancePromedio), height: '100%' }}></div>
                          </div>
                          <div style={{ textAlign: 'right', fontSize: '11px', fontWeight: 'bold', color: obtenerColorAvance(macro.avancePromedio) }}>
                            {macro.avancePromedio}% Avance Global
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : macroSeleccionado && !grupoSeleccionado && !subProyectoGrafica && estadoSeleccionado === 'Todos' ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                     <div>
                       <h3 style={{ margin: '0 0 5px 0', color: '#333', fontSize: '16px' }}>Avance por Grupos</h3>
                       <p style={{ fontSize: '13px', color: '#007bff', margin: 0, fontWeight: 'bold' }}>Haz clic en un grupo para ver sus frentes</p>
                     </div>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    {gruposDelMacro.map(g => (
                      <div 
                        key={g.id} 
                        onClick={() => { setGrupoSeleccionado(g); setEstadoSeleccionado('Todos'); }}
                        style={{ padding: '12px', border: '1px solid #dee2e6', borderRadius: '8px', cursor: 'pointer', backgroundColor: 'white', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                      >
                        <div>
                          <strong style={{ fontSize: '13px', color: '#333', display: 'block', marginBottom: '4px' }}>{g.nombre}</strong>
                          <span style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '8px' }}>{g.subProyectos?.length || 0} Frentes asignados</span>
                        </div>
                        <div>
                          <div style={{ width: '100%', backgroundColor: '#e9ecef', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                            <div style={{ width: `${g.avancePromedio}%`, backgroundColor: obtenerColorAvance(g.avancePromedio), height: '100%' }}></div>
                          </div>
                          <div style={{ textAlign: 'right', fontSize: '11px', fontWeight: 'bold', color: obtenerColorAvance(g.avancePromedio), marginTop: '5px' }}>
                            {g.avancePromedio}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <div>
                      <h3 style={{ margin: '0 0 5px 0', color: '#333', fontSize: '16px' }}>Tarjetas de Frentes / Regiones</h3>
                      <p style={{ fontSize: '13px', color: '#007bff', margin: 0, fontWeight: 'bold' }}>Haz clic en un frente para ver su grafica detallada</p>
                    </div>
                    {grupoSeleccionado && !subProyectoGrafica && estadoSeleccionado === 'Todos' && (
                      <button onClick={() => setGrupoSeleccionado(null)} style={{ padding: '6px 12px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                        Volver a Grupos
                      </button>
                    )}
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    {(estadoSeleccionado !== 'Todos' ? proyectosFiltrados : grupoSeleccionado ? grupoSeleccionado.subProyectos : subProyectoGrafica ? [subProyectoGrafica] : []).map(sp => {
                      const isSpSelected = subProyectoGrafica?.id === sp.id;
                      return (
                        <div 
                          key={sp.id} 
                          onClick={() => { setSubProyectoGrafica(sp); setFaseInteractiva(null); if(sp.ciudad) setEstadoSeleccionado(sp.ciudad); }}
                          style={{ padding: '12px', border: isSpSelected ? '2px solid #007bff' : '1px solid #dee2e6', borderRadius: '8px', cursor: 'pointer', backgroundColor: isSpSelected ? '#e7f3ff' : 'white', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                          onMouseEnter={(e) => { if (!isSpSelected) e.currentTarget.style.backgroundColor = '#f8f9fa' }}
                          onMouseLeave={(e) => { if (!isSpSelected) e.currentTarget.style.backgroundColor = 'white' }}
                        >
                          <div>
                            <strong style={{ fontSize: '13px', color: '#333', display: 'block', marginBottom: '4px' }}>{sp.cede}</strong>
                            <span style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '8px' }}>{sp.ciudad}</span>
                          </div>
                          <div>
                            <div style={{ width: '100%', backgroundColor: '#e9ecef', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                              <div style={{ width: `${sp.avancePromedio}%`, backgroundColor: obtenerColorAvance(sp.avancePromedio), height: '100%' }}></div>
                            </div>
                            <div style={{ textAlign: 'right', fontSize: '11px', fontWeight: 'bold', color: obtenerColorAvance(sp.avancePromedio), marginTop: '5px' }}>
                              {sp.avancePromedio}%
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {subProyectoGrafica && (
            <div className="no-print" style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', marginBottom: '30px', borderTop: '4px solid #007bff' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ margin: 0, color: '#007bff', fontSize: '20px' }}>Avance Detallado: {subProyectoGrafica.cede}</h3>
                <button onClick={() => {setSubProyectoGrafica(null); setFaseInteractiva(null)}} style={{ background: 'none', border: 'none', color: '#dc3545', cursor: 'pointer', fontWeight: 'bold' }}>Cerrar Grafica</button>
              </div>

              {barData.length === 0 ? (
                <p style={{ color: '#6c757d' }}>No hay fases configuradas para esta region/frente.</p>
              ) : (
                <>
                  <div style={{ width: '100%', height: `${alturaGraficoBarras}px` }}>
                    <ResponsiveContainer>
                      <BarChart layout="vertical" data={barData} margin={{ top: 5, right: 10, left: 80, bottom: 5 }}>
                        <XAxis type="number" domain={[0, 100]} />
                        <YAxis type="category" dataKey="name" />
                        <Tooltip cursor={{fill: '#f4f6f9'}} />
                        <Legend />
                        <Bar dataKey="Estimado" fill="#007bff" />
                        <Bar dataKey="Real" fill={obtenerColorAvance(subProyectoGrafica.avancePromedio)} onClick={handleBarClick} style={{ cursor: 'pointer' }} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {vistas.ver_comentarios && (
                    <div style={{ marginTop: '20px', backgroundColor: '#fff3cd', padding: '15px', borderRadius: '6px', borderLeft: '4px solid #ffeeba' }}>
                      <h5 style={{ margin: '0 0 10px 0', color: '#856404', fontSize: '14px' }}>Justificaciones de Atraso {faseInteractiva ? `(${faseInteractiva.name})` : ''}</h5>
                      
                      {!faseInteractiva ? (
                        <p style={{ color: '#856404', fontSize: '12px', margin: 0 }}>Haz clic sobre una barra de porcentaje ("Real") en la grafica de arriba para leer los comentarios sobre esa fase.</p>
                      ) : faseInteractiva.comentarios?.length === 0 ? (
                        <p style={{ color: '#28a745', fontSize: '13px', margin: 0, fontWeight: 'bold' }}>Todo en orden. Sin comentarios.</p>
                      ) : (
                        faseInteractiva.comentarios?.map((c, i) => (
                          <div key={i} style={{ backgroundColor: 'white', padding: '10px', borderRadius: '4px', fontSize: '13px', color: '#333', marginTop: '5px', border: '1px solid #ffeeba' }}>{c.texto}</div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {vistas.ver_tabla && (
            <div className="no-print" style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px', marginBottom: '15px' }}>
                <div>
                  <h3 style={{ marginBottom: '5px', marginTop: 0, color: '#333' }}>Listado de Control</h3>
                  <p style={{ fontSize: '13px', color: '#666', margin: '0' }}>Resumen administrativo dinámico</p>
                </div>
                
                <div style={{ backgroundColor: '#fff3cd', color: '#856404', padding: '10px 15px', borderRadius: '4px', fontSize: '12px', borderLeft: '4px solid #ffeeba', maxWidth: '450px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span><strong>Nota:</strong> Haz clic en cualquier fila para explorar a mayor profundidad el avance.</span>
                </div>
              </div>

              {datosTabla.length === 0 ? (
                <p style={{ color: '#6c757d' }}>No hay datos para mostrar en esta región.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                        <th style={{ padding: '12px' }}>
                          {estadoSeleccionado !== 'Todos' || grupoSeleccionado ? 'Frente / Sucursal' : (macroSeleccionado && !grupoSeleccionado ? 'Grupos de Operacion' : 'Proyecto General')}
                        </th>
                        <th style={{ padding: '12px' }}>
                          {macroSeleccionado && !grupoSeleccionado ? 'N. Frentes en Grupo' : 'Empresa Responsable'}
                        </th>
                        <th style={{ padding: '12px' }}>
                          {estadoSeleccionado !== 'Todos' || grupoSeleccionado ? 'Estado (Ubicacion)' : 'Alcance Geografico'}
                        </th>
                        <th style={{ padding: '12px' }}>Avance Actual</th>
                        {isVistaGeneral && (
                           <th style={{ padding: '12px', textAlign: 'center' }}>Reportes Documentales</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {datosTabla.map((fila) => {
                        const isSelected = macroSeleccionado?.id === fila.id || subProyectoGrafica?.id === fila.id || grupoSeleccionado?.id === fila.id;
                        
                        return (
                          <tr 
                            key={fila.id} 
                            onClick={() => {
                              if (fila.tipo === 'macro') {
                                setMacroSeleccionado(fila);
                                setGrupoSeleccionado(null);
                                setSubProyectoGrafica(null);
                                setEstadoSeleccionado('Todos');
                              } else if (fila.tipo === 'grupo') {
                                setGrupoSeleccionado(fila);
                                setSubProyectoGrafica(null);
                              } else if (fila.tipo === 'frente') {
                                setSubProyectoGrafica(fila);
                              }
                              window.scrollTo({ top: 0, behavior: 'smooth' }); 
                            }}
                            style={{ borderBottom: '1px solid #dee2e6', cursor: 'pointer', backgroundColor: isSelected ? '#f4faff' : 'transparent', transition: 'background-color 0.2s' }}
                            onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = '#f8f9fa' }}
                            onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent' }}
                          >
                            <td style={{ padding: '10px', textAlign: 'left' }}>
                                {fila.tipo === 'macro' && (
                                  <>
                                    <strong style={{ color: '#007bff' }}>{fila.folio}</strong><br/>
                                    <span style={{ fontWeight: 'bold', color: '#333' }}>{fila.titulo}</span>
                                  </>
                                )}
                                {fila.tipo === 'grupo' && (
                                  <>
                                    <strong style={{ color: '#007bff' }}>{fila.folio}</strong><br/>
                                    <span style={{ fontWeight: 'bold', color: '#333' }}>{fila.nombre}</span>
                                  </>
                                )}
                                {fila.tipo === 'frente' && (
                                  <>
                                    <strong style={{ color: '#007bff' }}>{fila.folio}</strong><br/>
                                    <span style={{ fontWeight: 'bold', color: '#333' }}>{fila.cede}</span>
                                  </>
                                )}
                            </td>
                            <td style={{ padding: '10px', textAlign: 'left' }}>
                               {fila.tipo === 'grupo' ? `${fila.subProyectos?.length || 0} Frentes asignados` : fila.empresa}
                            </td>
                            <td style={{ padding: '10px', textAlign: 'left' }}>
                                {fila.tipo === 'macro' && (
                                  <>
                                    <span style={{ fontSize: '12px', color: '#666' }}>{fila.subProyectos?.length || 0} Frentes totales</span><br/>
                                    <span style={{ fontSize: '11px', color: '#888' }}>{fila.estadosArray?.length || 0} Estado(s)</span>
                                  </>
                                )}
                                {fila.tipo === 'grupo' && (
                                  <>
                                    <span style={{ fontSize: '12px', color: '#666' }}>Distribucion Regional</span><br/>
                                    <span style={{ fontSize: '11px', color: '#888' }}>
                                      {new Set((fila.subProyectos || []).map(s => s.ciudad)).size} Estado(s)
                                    </span>
                                  </>
                                )}
                                {fila.tipo === 'frente' && (
                                  <span style={{ fontSize: '12px', color: '#666' }}>{fila.ciudad}</span>
                                )}
                            </td>
                            <td style={{ padding: '10px', textAlign: 'left' }}>
                              <span style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '12px', backgroundColor: obtenerColorAvance(fila.avancePromedio), color: (fila.avancePromedio > 20 && fila.avancePromedio < 100) ? '#333' : 'white', fontWeight: 'bold' }}>
                                {fila.avancePromedio}%
                              </span>
                            </td>
                            
                            {isVistaGeneral && (
                              <td style={{ padding: '12px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                {fila.url_reportes ? (
                                  <a href={fila.url_reportes.startsWith('http') ? fila.url_reportes : `https://${fila.url_reportes}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', padding: '6px 12px', backgroundColor: '#003366', color: 'white', textDecoration: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>Ver Archivos</a>
                                ) : (
                                  <span style={{ color: '#adb5bd', fontSize: '12px', fontStyle: 'italic' }}>Sin enlace</span>
                                )}
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL DE DESCARGA DE REPORTE DIARIO PDF */}
      {modalReporteAbierto && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', zIndex: 2000, padding: '20px', boxSizing: 'border-box', overflowY: 'auto' }}>
           <div style={{ backgroundColor: '#f8f9fa', padding: '25px', borderRadius: '8px', width: '100%', maxWidth: '850px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', marginTop: '20px' }}>
              <h2 style={{ marginTop: 0, color: '#003366' }}>Generar Reporte Diario de Estatus</h2>
              <p style={{ color: '#666', fontSize: '14px', marginBottom: '20px' }}>Selecciona el día en el calendario para viajar en el tiempo y ver cómo estaba el proyecto en esa fecha.</p>
              
              <div style={{ display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
                 <input 
                   type="date" 
                   value={fechaReporte} 
                   onChange={e => setFechaReporte(e.target.value)} 
                   style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '14px' }}
                 />
                 <button onClick={generarDatosReporte} style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                   {cargandoReporte ? 'Cargando datos...' : 'Cargar Datos del Día'}
                 </button>
                 
                 <button onClick={handleDescargarPDF} disabled={!datosReporte || generandoPDF || cargandoReporte} style={{ padding: '10px 15px', backgroundColor: datosReporte ? '#28a745' : '#e2e3e5', color: datosReporte ? 'white' : '#666', border: 'none', borderRadius: '4px', cursor: datosReporte ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}>
                   {generandoPDF ? 'Generando PDF...' : 'Descargar PDF Directo'}
                 </button>
                 
                 <button onClick={() => setModalReporteAbierto(false)} style={{ padding: '10px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginLeft: 'auto' }}>
                   Cerrar
                 </button>
              </div>

              {datosReporte && (
                 <div id="seccion-imprimir" style={{ padding: '30px', backgroundColor: 'white', border: '1px solid #dee2e6', borderRadius: '4px', minWidth: '800px' }}>
                    
                    <div style={{ borderBottom: '3px solid #003366', paddingBottom: '15px', marginBottom: '25px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                       <div>
                         <h1 style={{ margin: 0, fontSize: '28px', color: '#003366' }}>Reporte de Estatus Operativo</h1>
                         <h3 style={{ margin: '8px 0 0 0', color: '#555', fontSize: '16px' }}>Corte al día: {new Date(fechaReporte + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</h3>
                       </div>
                       {logoMostrar ? (
                         <img src={logoMostrar} alt="Logo" style={{ height: '60px', objectFit: 'contain' }} />
                       ) : (
                         <img src="/iconoERA.png" alt="Logo ERA" style={{ height: '50px', objectFit: 'contain' }} />
                       )}
                    </div>

                    <div style={{ display: 'flex', gap: '30px', marginBottom: '30px', alignItems: 'center', backgroundColor: '#f8f9fa', padding: '20px', borderRadius: '8px' }}>
                       <div style={{ width: '180px', height: '180px', position: 'relative' }}>
                          <ResponsiveContainer>
                            <PieChart>
                               <Pie data={[{value: datosReporte.promedioGlobal}, {value: 100 - datosReporte.promedioGlobal}]} innerRadius={55} outerRadius={80} startAngle={90} endAngle={-270} dataKey="value" isAnimationActive={false}>
                                  <Cell fill={obtenerColorAvance(datosReporte.promedioGlobal)} />
                                  <Cell fill="#e9ecef" />
                               </Pie>
                            </PieChart>
                          </ResponsiveContainer>
                          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '26px', fontWeight: 'bold', color: '#333' }}>
                            {datosReporte.promedioGlobal}%
                          </div>
                       </div>
                       <div>
                          <h2 style={{ margin: '0 0 5px 0', color: '#333', fontSize: '20px' }}>Avance Global Acumulado</h2>
                          <p style={{ margin: 0, color: '#666', fontSize: '14px', lineHeight: '1.5' }}>
                            Este gráfico representa el promedio real de progreso de todos los frentes activos extraídos hasta la fecha de corte seleccionada.
                            <br/><br/>
                            <strong>Región / Filtro aplicado:</strong> {regionSeleccionada === 'Todas' ? 'Cobertura Nacional' : `Región ${regionSeleccionada}`} <br/>
                            <strong>Empresa:</strong> {empresaSeleccionada} <br/>
                            <strong>Total de Frentes en operación:</strong> {datosReporte.totalFrentesActivos}
                          </p>
                       </div>
                    </div>

                    {datosReporte.regiones?.length > 0 && (
                      <>
                        <h3 style={{ margin: '0 0 15px 0', color: '#003366', fontSize: '18px', borderBottom: '2px solid #e9ecef', paddingBottom: '8px' }}>Desempeño por Región Geográfica</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '15px', marginBottom: '30px' }}>
                           {datosReporte.regiones.map(reg => (
                              <div key={reg.nombre} style={{ backgroundColor: '#f8f9fa', padding: '12px', borderRadius: '6px', border: '1px solid #dee2e6' }}>
                                 <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                    <strong style={{ color: '#333', fontSize: '14px' }}>{reg.nombre}</strong>
                                    <span style={{ fontSize: '12px', color: '#666' }}>{reg.totalFrentes} Frentes</span>
                                 </div>
                                 <div style={{ width: '100%', height: '10px', backgroundColor: '#e9ecef', borderRadius: '5px', overflow: 'hidden', marginBottom: '5px' }}>
                                    <div style={{ width: `${reg.avancePromedio}%`, height: '100%', backgroundColor: obtenerColorAvance(reg.avancePromedio) }}></div>
                                 </div>
                                 <div style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '12px', color: obtenerColorAvance(reg.avancePromedio) }}>
                                    {reg.avancePromedio}%
                                 </div>
                              </div>
                           ))}
                        </div>
                      </>
                    )}

                    {datosReporte.grupos?.length > 0 && (
                      <>
                        <h3 style={{ margin: '0 0 15px 0', color: '#003366', fontSize: '18px', borderBottom: '2px solid #e9ecef', paddingBottom: '8px' }}>Estatus por Grupo Operativo</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '30px' }}>
                           {datosReporte.grupos.map(g => (
                              <div key={g.nombre} style={{ backgroundColor: 'white', padding: '10px', borderRadius: '6px', border: '1px solid #dee2e6' }}>
                                 <strong style={{ color: '#333', fontSize: '13px', display: 'block', marginBottom: '4px' }}>{g.nombre}</strong>
                                 <span style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '6px' }}>{g.totalFrentes} Frentes asignados</span>
                                 <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ flex: 1, height: '6px', backgroundColor: '#e9ecef', borderRadius: '3px', overflow: 'hidden' }}>
                                       <div style={{ width: `${g.avancePromedio}%`, height: '100%', backgroundColor: obtenerColorAvance(g.avancePromedio) }}></div>
                                    </div>
                                    <span style={{ fontSize: '11px', fontWeight: 'bold', color: obtenerColorAvance(g.avancePromedio) }}>{g.avancePromedio}%</span>
                                 </div>
                              </div>
                           ))}
                        </div>
                      </>
                    )}

                    <h3 style={{ margin: '0 0 15px 0', color: '#003366', fontSize: '18px', borderBottom: '2px solid #e9ecef', paddingBottom: '8px' }}>Desglose por Proyecto General</h3>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                       <thead>
                          <tr style={{ backgroundColor: '#e9ecef', borderBottom: '2px solid #adb5bd' }}>
                             <th style={{ padding: '12px', textAlign: 'left', color: '#333' }}>Proyecto General</th>
                             <th style={{ padding: '12px', textAlign: 'left', color: '#333' }}>Empresa</th>
                             <th style={{ padding: '12px', textAlign: 'left', color: '#333' }}>Progreso de la Obra</th>
                             <th style={{ padding: '12px', textAlign: 'right', color: '#333' }}>Porcentaje</th>
                          </tr>
                       </thead>
                       <tbody>
                          {datosReporte.macros?.length === 0 ? (
                            <tr><td colSpan="4" style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No había datos registrados para esta fecha.</td></tr>
                          ) : (
                            datosReporte.macros?.map(m => (
                               <tr key={m.id} style={{ borderBottom: '1px solid #eee' }}>
                                  <td style={{ padding: '12px', color: '#333' }}>
                                    <strong style={{ fontSize: '14px' }}>{m.titulo}</strong> <br/>
                                    <span style={{ fontSize: '11px', color: '#666' }}>{m.folio} • {m.subProyectos?.length || 0} Frentes operativos</span>
                                  </td>
                                  <td style={{ padding: '12px', color: '#555' }}>{m.empresa}</td>
                                  <td style={{ padding: '12px', width: '45%' }}>
                                     <div style={{ width: '100%', height: '14px', backgroundColor: '#e9ecef', borderRadius: '8px', overflow: 'hidden', border: '1px solid #dee2e6' }}>
                                        <div style={{ width: `${m.avancePromedio}%`, height: '100%', backgroundColor: obtenerColorAvance(m.avancePromedio) }}></div>
                                     </div>
                                  </td>
                                  <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold', fontSize: '15px', color: obtenerColorAvance(m.avancePromedio) }}>
                                    {m.avancePromedio}%
                                  </td>
                               </tr>
                            ))
                          )}
                       </tbody>
                    </table>
                 </div>
              )}
           </div>
        </div>
      )}

    </div>
  )
}