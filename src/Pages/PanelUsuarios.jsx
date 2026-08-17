import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import Papa from 'papaparse'

// IMPORTAMOS EL DASHBOARD MODULAR
import Dashboard from './Dashboard'

const ESTADOS_MEXICO = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
]
const TIPOS_FASES = ['Site', 'Cableado', 'Canalizacion', 'CCTV', 'Fibra', 'Control de acceso']

export default function PanelUsuarios() {
  const [vistaActiva, setVistaActiva] = useState('gestion') 

  const [proyectos, setProyectos] = useState([])
  const [empresasLista, setEmpresasLista] = useState([])
  const [usuarioActual, setUsuarioActual] = useState(null)
  const [rolActual, setRolActual] = useState(null) 
  const [loading, setLoading] = useState(true)
  
  const [busquedaFolio, setBusquedaFolio] = useState('')
  const [isImporting, setIsImporting] = useState(false)

  // AGRUPACIÓN SOLO POR EMPRESA
  const [empresasExpandidas, setEmpresasExpandidas] = useState({})

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [nuevoProyecto, setNuevoProyecto] = useState({
    folio: '', titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
    ciudad: ESTADOS_MEXICO[0], empresa: '', fecha_inicio: '', 
    fecha_corte: '', prioridad: 'Media', dependencia: '', email_cliente: '', url_reportes: ''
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
      setRolActual(perfilData.rol) 
      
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

  // --- IMPORTAR / EXPORTAR CSV ---
  const handleExportarCSV = () => {
    if (proyectos.length === 0) {
      alert('No hay proyectos para exportar.');
      return;
    }

    const datosExportar = proyectos.map(p => ({
      folio: p.folio || '',
      titulo: p.titulo || '',
      empresa: p.empresa || '',
      cede: p.cede || '',
      email_cliente: p.email_cliente || '',
      responsable: p.responsable || '',
      ciudad: p.ciudad || '',
      fecha_inicio: p.fecha_inicio || '',
      fecha_corte: p.fecha_corte || '',
      estatus: p.estatus || '',
      prioridad: p.prioridad || ''
    }));

    const csv = Papa.unparse(datosExportar);
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `Reporte_Proyectos_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  const handleImportarCSV = (e) => {
    const file = e.target.files[0]
    if (!file) return

    setIsImporting(true)

    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => {
        let h = header.replace(/^\uFEFF/g, '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
        if (h === 'sede') return 'cede';
        return h;
      },
      complete: async (results) => {
        const filas = results.data
        let proyectosValidos = []
        let errores = []

        const formatearFecha = (fechaStr) => {
          if (!fechaStr) return new Date().toISOString().split('T')[0]
          if (fechaStr.includes('-')) return fechaStr.trim() 
          
          const partes = fechaStr.split('/')
          if (partes.length === 3) {
            const dia = partes[0].padStart(2, '0')
            const mes = partes[1].padStart(2, '0')
            let anio = partes[2].trim()
            if (anio.length === 2) anio = '20' + anio
            return `${anio}-${mes}-${dia}`
          }
          return new Date().toISOString().split('T')[0]
        }

        filas.forEach((fila, index) => {
          const numeroFila = index + 2

          const valoresFila = Object.values(fila).join('').trim()
          if (!valoresFila) return

          const folioSeguro = (fila.folio || '').trim()
          const tituloSeguro = (fila.titulo || '').trim()
          const empresaSegura = (fila.empresa || '').trim()
          const cedeSegura = (fila.cede || '').trim()

          if (!folioSeguro || !tituloSeguro || !empresaSegura || !cedeSegura) {
            errores.push(`Fila ${numeroFila}: Faltan datos.\n- Folio: "${folioSeguro}"\n- Titulo: "${tituloSeguro}"\n- Empresa: "${empresaSegura}"\n- CEDE: "${cedeSegura}"`)
            return 
          }

          proyectosValidos.push({
            folio: folioSeguro,
            titulo: tituloSeguro,
            empresa: empresaSegura,
            cede: cedeSegura,
            email_cliente: fila.email_cliente ? String(fila.email_cliente).trim() : 'sin_correo@cliente.com',
            responsable: fila.responsable ? String(fila.responsable).trim() : 'Por asignar',
            ciudad: fila.ciudad ? String(fila.ciudad).trim() : ESTADOS_MEXICO[0],
            fecha_inicio: formatearFecha(fila.fecha_inicio),
            fecha_corte: formatearFecha(fila.fecha_corte),
            estatus: fila.estatus ? String(fila.estatus).trim() : 'Pendiente inicio',
            prioridad: fila.prioridad ? String(fila.prioridad).trim() : 'Media',
            creado_por: usuarioActual.id
          })
        })

        if (errores.length > 0) {
          alert("ERRORES ENCONTRADOS EN EL ARCHIVO:\n\n" + errores.join('\n\n'))
          setIsImporting(false)
          e.target.value = null
          return
        }

        if (proyectosValidos.length === 0) {
          alert("No se encontro ningun proyecto valido en el archivo CSV.")
          setIsImporting(false)
          e.target.value = null
          return
        }

        try {
          const { data: proyectosCreados, error: errProyectos } = await supabase
            .from('proyectos')
            .insert(proyectosValidos)
            .select('id') 

          if (errProyectos) throw errProyectos

          let fasesMasivas = []
          proyectosCreados.forEach(p => {
            TIPOS_FASES.forEach(fase => {
              fasesMasivas.push({
                proyecto_id: p.id,
                tipo_fase: fase,
                porcentaje_estimado: 0,
                porcentaje_real: 0,
                comentario: ''
              })
            })
          })

          if (fasesMasivas.length > 0) {
            await supabase.from('fases').insert(fasesMasivas)
            await supabase.from('historial_fases').insert(fasesMasivas)
          }

          alert(`Exito total. Se importaron ${proyectosValidos.length} proyectos.`)
          fetchUsuarioYProyectos() 
        } catch (error) {
          alert("Error subiendo los datos a Supabase:\n" + error.message)
        } finally {
          setIsImporting(false)
          e.target.value = null
        }
      }
    })
  }

  const handleInputChange = (e) => setNuevoProyecto({ ...nuevoProyecto, [e.target.name]: e.target.value })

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
        .insert([{ ...nuevoProyecto, creado_por: usuarioActual.id }]).select()
      if (error) throw error

      const idNuevoProyecto = proyectoCreado[0].id
      const fasesAInsertar = fasesSeleccionadas.map(fase => ({
        proyecto_id: idNuevoProyecto, tipo_fase: fase, porcentaje_estimado: 0, porcentaje_real: 0, comentario: ''
      }))

      if (fasesAInsertar.length > 0) {
        await supabase.from('fases').insert(fasesAInsertar)
        await supabase.from('historial_fases').insert(fasesAInsertar)
      }

      setIsModalOpen(false)
      setNuevoProyecto({
        folio: '', titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
        ciudad: ESTADOS_MEXICO[0], empresa: '', fecha_inicio: '', 
        fecha_corte: '', prioridad: 'Media', dependencia: '', email_cliente: '', url_reportes: ''
      })
      setFasesDisponibles(TIPOS_FASES)
      setFasesSeleccionadas(TIPOS_FASES)
      setNuevaFaseNombre('')
      fetchUsuarioYProyectos()
      alert('Proyecto y Fases creados con exito')
    } catch (error) {
      alert('Hubo un error al crear el proyecto. Verifica los campos.')
    }
  }

  const abrirModalEditar = (proyecto) => {
    setProyectoEditando({ ...proyecto })
    setIsEditModalOpen(true)
  }
  const handleEditChange = (e) => setProyectoEditando({ ...proyectoEditando, [e.target.name]: e.target.value })

  const handleActualizarProyecto = async (e) => {
    e.preventDefault()
    try {
      const { error } = await supabase.from('proyectos').update(proyectoEditando).eq('id', proyectoEditando.id)
      if (error) throw error
      setIsEditModalOpen(false)
      fetchUsuarioYProyectos() 
      alert('Proyecto actualizado con exito')
    } catch (error) {
      alert('Hubo un error al actualizar el proyecto.')
    }
  }

  const handleEliminarProyecto = async (id_proyecto) => {
    const confirmar = window.confirm('¿Estas seguro de que deseas eliminar este proyecto?')
    if (!confirmar) return
    try {
      await supabase.from('historial_fases').delete().eq('proyecto_id', id_proyecto)
      await supabase.from('fases').delete().eq('proyecto_id', id_proyecto)
      const { error } = await supabase.from('proyectos').delete().eq('id', id_proyecto)
      if (error) throw error
      fetchUsuarioYProyectos()
      alert('Proyecto eliminado con exito.')
    } catch (error) {
      alert('Hubo un error al eliminar el proyecto.')
    }
  }

  const handleEliminarPorEmpresa = async (nombreEmpresa) => {
    const confirmar = window.confirm(`ADVERTENCIA:\n\n¿Estas seguro de que deseas ELIMINAR TODOS los proyectos de la empresa "${nombreEmpresa}"?\n\nEsta accion borrara tambien todas sus fases e historiales de forma permanente.`);
    if (!confirmar) return

    try {
      const proyectosDeEmpresa = proyectos.filter(p => (p.empresa || 'Sin Empresa') === nombreEmpresa)
      const idsProyectos = proyectosDeEmpresa.map(p => p.id)

      if (idsProyectos.length === 0) return

      await supabase.from('historial_fases').delete().in('proyecto_id', idsProyectos)
      await supabase.from('fases').delete().in('proyecto_id', idsProyectos)
      const { error } = await supabase.from('proyectos').delete().in('id', idsProyectos)
      
      if (error) throw error
      
      fetchUsuarioYProyectos()
      alert(`Se eliminaron los proyectos de la empresa ${nombreEmpresa} con exito.`)
    } catch (error) {
      alert('Hubo un error al eliminar los proyectos: ' + error.message)
    }
  }

  const abrirModalFases = async (proyecto) => {
    setProyectoActivo(proyecto)
    const { data: fasesGuardadas } = await supabase.from('fases').select('*').eq('proyecto_id', proyecto.id).order('id', { ascending: true })
    const fasesPreparadas = fasesGuardadas ? fasesGuardadas.map(f => ({ ...f, aplica: true })) : []
    setFasesForm(fasesPreparadas)
    setNuevaFaseNombre('') 
    setIsFasesModalOpen(true)
  }

  const agregarNuevaFaseLista = () => {
    if(!nuevaFaseNombre.trim()) return;
    setFasesForm([...fasesForm, { tipo_fase: nuevaFaseNombre, porcentaje_estimado: 0, porcentaje_real: 0, comentario: '', aplica: true }])
    setNuevaFaseNombre('')
  }

  const handleFaseChange = (index, campo, valor) => {
    const nuevasFases = [...fasesForm]
    nuevasFases[index][campo] = valor
    if (campo === 'aplica' && valor === false) {
      nuevasFases[index].porcentaje_estimado = 0
      nuevasFases[index].porcentaje_real = 0
      nuevasFases[index].comentario = ''
    }
    setFasesForm(nuevasFases)
  }

  const handleGuardarFases = async (e) => {
    e.preventDefault()
    try {
      const fasesAInsertar = fasesForm.filter(f => f.aplica === true).map(f => {
        const pReal = Number(f.porcentaje_real) || 0;
        const pEst = Number(f.porcentaje_estimado) || 0;
        const comentarioLimpio = pReal >= pEst ? '' : (f.comentario || '');

        return {
          proyecto_id: proyectoActivo.id,
          tipo_fase: f.tipo_fase,
          porcentaje_estimado: pEst,
          porcentaje_real: pReal,
          comentario: comentarioLimpio
        }
      })

      await supabase.from('fases').delete().eq('proyecto_id', proyectoActivo.id)

      if (fasesAInsertar.length > 0) {
        const { error: errorFases } = await supabase.from('fases').insert(fasesAInsertar)
        if (errorFases) throw errorFases

        const { error: errorHistorial } = await supabase.from('historial_fases').insert(fasesAInsertar)
        if (errorHistorial) throw errorHistorial
      }

      setIsFasesModalOpen(false)
      alert('Estructura y avances guardados con exito')
      fetchUsuarioYProyectos()
    } catch (error) {
      alert('Error al guardar fases: ' + error.message)
    }
  }

  const abrirModalHistorial = async (proyecto) => {
    setProyectoActivo(proyecto)
    try {
      const { data, error } = await supabase.from('historial_fases').select('*').eq('proyecto_id', proyecto.id).order('fecha_registro', { ascending: false })
      if (error) throw error
      setHistorialDatos(data || [])
      setIsHistorialModalOpen(true)
    } catch (error) {
      alert('Hubo un error al cargar el historial.')
    }
  }

  const handleBorrarHistorial = async () => {
    const confirmar = window.confirm('¿Estas seguro de que deseas borrar todo el historial de este proyecto? Esta accion es irreversible.');
    if (!confirmar) return;

    try {
      const { error } = await supabase
        .from('historial_fases')
        .delete()
        .eq('proyecto_id', proyectoActivo.id);

      if (error) throw error;

      setHistorialDatos([]); 
      alert('Historial borrado con exito.');
    } catch (error) {
      alert('Hubo un error al borrar el historial: ' + error.message);
    }
  }

  const proyectosFiltradosBusqueda = proyectos.filter(p => {
    if (!busquedaFolio) return true;
    const termino = busquedaFolio.toLowerCase();
    return (
      (p.folio && p.folio.toLowerCase().includes(termino)) || 
      (p.titulo && p.titulo.toLowerCase().includes(termino))
    );
  });

  const proyectosAgrupados = proyectosFiltradosBusqueda.reduce((acc, p) => {
    const empresa = p.empresa || 'Sin Empresa';
    if (!acc[empresa]) acc[empresa] = [];
    acc[empresa].push(p);
    return acc;
  }, {});

  const toggleEmpresa = (empresa) => {
    setEmpresasExpandidas(prev => ({ ...prev, [empresa]: !prev[empresa] }));
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', backgroundColor: '#f4f6f9', minHeight: '100vh', position: 'relative' }}>
      
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px', padding: '0 5px' }}>
        <img src="/iconoERA.png" alt="Logo de Era Group" style={{ width: '100%', maxWidth: '70px', objectFit: 'contain' }} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', gap: '15px' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', color: '#333' }}>Portal Operativo</h2>
          
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', backgroundColor: '#e9ecef', padding: '4px', borderRadius: '6px' }}>
            <button 
              onClick={() => setVistaActiva('gestion')} 
              style={{ padding: '8px 15px', backgroundColor: vistaActiva === 'gestion' ? '#007bff' : 'transparent', color: vistaActiva === 'gestion' ? 'white' : '#495057', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Gestion de Datos
            </button>
            <button 
              onClick={() => setVistaActiva('dashboard')} 
              style={{ padding: '8px 15px', backgroundColor: vistaActiva === 'dashboard' ? '#007bff' : 'transparent', color: vistaActiva === 'dashboard' ? 'white' : '#495057', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Ver Dashboard Interactivo
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
          {/* BOTÓN RESTAURADO PARA ADMINS */}
          {rolActual === 'admin' && (
            <button 
              onClick={() => navigate('/panel-admin')} 
              style={{ padding: '8px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
            >
              Volver a Admin
            </button>
          )}
          <span style={{ color: '#6c757d', fontSize: '14px', marginLeft: '10px' }}>Hola, {usuarioActual?.email}</span>
          <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cerrar Sesion</button>
        </div>
      </div>

      {!loading && (
        <>
          {vistaActiva === 'dashboard' ? (
            <Dashboard modoEmbebido={true} />
          ) : (
            <div>
              <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '15px' }}>
                  <h3 style={{ margin: 0, color: '#333' }}>Proyectos Registrados</h3>
                  
                  <div style={{ display: 'flex', flex: 1, minWidth: '250px', maxWidth: '400px' }}>
                    <input 
                      type="text" 
                      placeholder="Buscar por proyecto o titulo..." 
                      value={busquedaFolio}
                      onChange={(e) => setBusquedaFolio(e.target.value)}
                      style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '2px solid #007bff', outline: 'none' }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button onClick={handleExportarCSV} style={{ padding: '10px 15px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                      Exportar a CSV
                    </button>

                    <input type="file" accept=".csv" id="csvUpload" style={{ display: 'none' }} onChange={handleImportarCSV} />
                    
                    <button onClick={() => document.getElementById('csvUpload').click()} disabled={isImporting} style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: isImporting ? 'wait' : 'pointer', fontWeight: 'bold' }}>
                      {isImporting ? 'Subiendo...' : 'Importar CSV'}
                    </button>

                    <button onClick={() => setIsModalOpen(true)} style={{ padding: '10px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                      + Nuevo Proyecto
                    </button>
                  </div>
                </div>
              </div>

              {/* CONTENEDOR TIPO ACORDEÓN POR EMPRESA */}
              <div style={{ marginTop: '20px' }}>
                {Object.keys(proyectosAgrupados).length === 0 ? (
                  <p style={{ textAlign: 'center', padding: '20px', color: '#6c757d', backgroundColor: 'white', borderRadius: '8px' }}>No se encontraron proyectos.</p>
                ) : (
                  Object.entries(proyectosAgrupados).map(([empresa, proys]) => (
                    <div key={empresa} style={{ marginBottom: '15px', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                      
                      {/* CABECERA DEL ACORDEÓN (Click para expandir) */}
                      <div 
                        onClick={() => toggleEmpresa(empresa)}
                        style={{ backgroundColor: '#003366', color: 'white', padding: '15px 20px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                      >
                        <h4 style={{ margin: 0, fontSize: '16px' }}>{empresa} <span style={{ fontSize: '12px', fontWeight: 'normal', opacity: 0.8 }}>({proys.length} proyectos)</span></h4>
                        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleEliminarPorEmpresa(empresa); }}
                            style={{ padding: '6px 12px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                          >
                            Borrar Empresa Completa
                          </button>
                          <span style={{ fontSize: '18px', fontWeight: 'bold' }}>{empresasExpandidas[empresa] ? '-' : '+'}</span>
                        </div>
                      </div>

                      {/* TABLA DE PROYECTOS DE LA EMPRESA (Solo visible si está expandida) */}
                      {empresasExpandidas[empresa] && (
                        <div style={{ overflowX: 'auto', padding: '10px' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '850px' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                                <th style={{ padding: '12px' }}>Proyecto</th>
                                <th style={{ padding: '12px' }}>Titulo</th>
                                <th style={{ padding: '12px' }}>CEDE</th>
                                <th style={{ padding: '12px' }}>Estatus</th>
                                <th style={{ padding: '12px', textAlign: 'center' }}>Acciones</th>
                              </tr>
                            </thead>
                            <tbody>
                              {proys.map((p) => {
                                return (
                                  <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6', textAlign: 'left' }}>
                                    <td style={{ padding: '12px', color: '#007bff', fontWeight: 'bold' }}>{p.folio || 'N/A'}</td>
                                    <td style={{ padding: '12px', fontWeight: 'bold' }}>{p.titulo}</td>
                                    <td style={{ padding: '12px' }}>{p.cede}</td>
                                    <td style={{ padding: '12px' }}>{p.estatus}</td>
                                    <td style={{ padding: '12px', textAlign: 'center' }}>
                                      <div style={{ display: 'flex', gap: '5px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                        <button onClick={() => abrirModalEditar(p)} style={{ padding: '6px 10px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Editar</button>
                                        <button onClick={() => abrirModalFases(p)} style={{ padding: '6px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Fases</button>
                                        <button onClick={() => abrirModalHistorial(p)} style={{ padding: '6px 10px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Historial</button>
                                        <button onClick={() => handleEliminarProyecto(p.id)} style={{ padding: '6px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Borrar</button>
                                      </div>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}

      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Crear Nuevo Proyecto</h3>
            
            <form onSubmit={handleCrearProyecto} style={{ display: 'grid', gap: '15px' }}>
              <div style={{ display: 'grid', gap: '15px', padding: '15px', border: '1px solid #ccc', borderRadius: '4px', backgroundColor: '#f8f9fa' }}>
                <h4 style={{ margin: 0, color: '#003366', fontSize: '14px' }}>Datos Generales</h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Proyecto</label>
                    <input type="text" name="folio" placeholder="Ej. PRY-260413" value={nuevoProyecto.folio} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', width: '100%', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Titulo del Proyecto</label>
                    <input type="text" name="titulo" placeholder="Ej. Remodelacion" value={nuevoProyecto.titulo} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', width: '100%', boxSizing: 'border-box' }} />
                  </div>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Empresa</label>
                    <select name="empresa" value={nuevoProyecto.empresa} onChange={handleInputChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                      <option value="">Selecciona una empresa</option>
                      {empresasLista.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>CEDE</label>
                    <input type="text" name="cede" placeholder="CEDE" value={nuevoProyecto.cede} onChange={handleInputChange} required style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
                  <input type="email" name="email_cliente" placeholder="Email del Cliente" value={nuevoProyecto.email_cliente} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  <input type="url" name="url_reportes" placeholder="Enlace a reportes (Opcional)" value={nuevoProyecto.url_reportes} onChange={handleInputChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
                  <input type="text" name="responsable" placeholder="Responsable" value={nuevoProyecto.responsable} onChange={handleInputChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  <select name="ciudad" value={nuevoProyecto.ciudad} onChange={handleInputChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    {ESTADOS_MEXICO.map(estado => (<option key={estado} value={estado}>{estado}</option>))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Fecha Inicio</label>
                    <input type="date" name="fecha_inicio" value={nuevoProyecto.fecha_inicio} onChange={handleInputChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Fecha Corte</label>
                    <input type="date" name="fecha_corte" value={nuevoProyecto.fecha_corte} onChange={handleInputChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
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
                <p style={{ margin: '0 0 15px 0', fontSize: '12px', color: '#666' }}>Selecciona las fases que aplican, o crea una nueva si no esta en la lista.</p>
                
                <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap' }}>
                  <input 
                    type="text" 
                    placeholder="Nueva fase" 
                    value={nuevaFaseNombre} 
                    onChange={(e) => setNuevaFaseNombre(e.target.value)} 
                    style={{ flex: 1, minWidth: '150px', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px' }} 
                  />
                  <button 
                    type="button" 
                    onClick={agregarFasePersonalizada} 
                    style={{ padding: '8px 12px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                  >
                    Agregar Fase
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => { setIsModalOpen(false); setFasesDisponibles(TIPOS_FASES); setFasesSeleccionadas(TIPOS_FASES); setNuevaFaseNombre(''); }} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', color: '#383d41', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Crear Proyecto</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditModalOpen && proyectoEditando && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Editar Proyecto </h3>
            <form onSubmit={handleActualizarProyecto} style={{ display: 'grid', gap: '15px' }}>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Proyecto</label>
                  <input type="text" name="folio" placeholder="Ej. PRY-260413" value={proyectoEditando.folio || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', width: '100%', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Titulo</label>
                  <input type="text" name="titulo" placeholder="Titulo del Proyecto" value={proyectoEditando.titulo || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', width: '100%', boxSizing: 'border-box' }} />
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Empresa</label>
                  <select name="empresa" value={proyectoEditando.empresa || ''} onChange={handleEditChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="">Selecciona una empresa</option>
                    {empresasLista.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>CEDE</label>
                  <input type="text" name="cede" placeholder="CEDE" value={proyectoEditando.cede || ''} onChange={handleEditChange} required style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                <input type="email" name="email_cliente" placeholder="Email del Cliente" value={proyectoEditando.email_cliente || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                <input type="url" name="url_reportes" placeholder="Enlace a reportes" value={proyectoEditando.url_reportes || ''} onChange={handleEditChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                <input type="text" name="responsable" placeholder="Responsable" value={proyectoEditando.responsable || ''} onChange={handleEditChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                <select name="ciudad" value={proyectoEditando.ciudad || ESTADOS_MEXICO[0]} onChange={handleEditChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  {ESTADOS_MEXICO.map(estado => (<option key={estado} value={estado}>{estado}</option>))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Fecha Inicio</label>
                  <input type="date" name="fecha_inicio" value={proyectoEditando.fecha_inicio || ''} onChange={handleEditChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '5px' }}>Fecha Corte</label>
                  <input type="date" name="fecha_corte" value={proyectoEditando.fecha_corte || ''} onChange={handleEditChange} required style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setIsEditModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', color: '#383d41', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Actualizar Proyecto</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isFasesModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '5px', color: '#003366' }}>Actualizar Avance de Fases</h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#6c757d' }}>Proyecto: {proyectoActivo?.titulo}</p>
            
            <form onSubmit={handleGuardarFases}>
              {fasesForm.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#dc3545', fontStyle: 'italic', margin: '20px 0' }}>Este proyecto no tiene fases asignadas.</p>
              ) : (
                fasesForm.map((fase, index) => {
                  const hayAtraso = Number(fase.porcentaje_real) < Number(fase.porcentaje_estimado);
                  return (
                    <div key={index} style={{ marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px solid #eee' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                        <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#0056b3' }}>{fase.tipo_fase}</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                          <div>
                             <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '3px' }}>% Estimado</label>
                             <input type="number" min="0" max="100" required value={fase.porcentaje_estimado} onChange={(e) => handleFaseChange(index, 'porcentaje_estimado', e.target.value)} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textAlign: 'center' }} />
                          </div>
                          <div>
                             <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '3px' }}>% Real</label>
                             <input type="number" min="0" max="100" required value={fase.porcentaje_real} onChange={(e) => handleFaseChange(index, 'porcentaje_real', e.target.value)} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textAlign: 'center' }} />
                          </div>
                        </div>
                      </div>
                      {hayAtraso && (
                        <div style={{ marginTop: '8px' }}>
                          <textarea placeholder="Justifica el atraso de esta fase..." required value={fase.comentario} onChange={(e) => handleFaseChange(index, 'comentario', e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #dc3545', fontSize: '12px', boxSizing: 'border-box', minHeight: '50px', resize: 'vertical' }} />
                        </div>
                      )}
                    </div>
                  )
                })
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setIsFasesModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', color: '#383d41', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Avances</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HISTORIAL */}
      {isHistorialModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', width: '95%', maxWidth: '850px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 15px rgba(0,0,0,0.2)' }}>
            
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #003366', paddingBottom: '10px', marginBottom: '15px', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#003366', fontSize: '16px', textTransform: 'uppercase' }}>Log de Actualizaciones</h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: '#666', fontWeight: 'bold' }}>
                  {proyectoActivo?.folio ? `[${proyectoActivo.folio}] ` : ''}{proyectoActivo?.titulo}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button 
                  onClick={handleBorrarHistorial}
                  disabled={historialDatos.length === 0}
                  style={{ padding: '6px 12px', backgroundColor: '#ffc107', color: '#212529', border: 'none', borderRadius: '4px', cursor: historialDatos.length === 0 ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: 'bold', opacity: historialDatos.length === 0 ? 0.5 : 1 }}
                >
                  Borrar Historial
                </button>
                <button 
                  onClick={() => {
                    if(historialDatos.length === 0) return;
                    const datosExportar = historialDatos.map(h => ({
                      Fecha: new Date(h.fecha_registro).toLocaleString('es-MX'),
                      Fase: h.tipo_fase,
                      Estimado_Pct: h.porcentaje_estimado + '%',
                      Real_Pct: h.porcentaje_real + '%',
                      Observaciones: h.comentario || 'Sin atrasos'
                    }));
                    const csv = Papa.unparse(datosExportar);
                    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.setAttribute('download', `Log_${proyectoActivo?.folio || 'Proyecto'}.csv`);
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }}
                  disabled={historialDatos.length === 0}
                  style={{ padding: '6px 12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: historialDatos.length === 0 ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: 'bold', opacity: historialDatos.length === 0 ? 0.5 : 1 }}
                >
                  Descargar CSV
                </button>
                <button onClick={() => setIsHistorialModalOpen(false)} style={{ padding: '6px 12px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                  Cerrar
                </button>
              </div>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #dee2e6' }}>
              {historialDatos.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '20px', color: '#6c757d', fontSize: '13px', margin: 0 }}>No hay registros de avance para mostrar.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead style={{ position: 'sticky', top: 0, backgroundColor: '#e9ecef', zIndex: 1 }}>
                    <tr style={{ borderBottom: '2px solid #ced4da', color: '#495057' }}>
                      <th style={{ padding: '6px 8px', textAlign: 'left', width: '120px' }}>Fecha</th>
                      <th style={{ padding: '6px 8px', textAlign: 'left', width: '140px' }}>Fase</th>
                      <th style={{ padding: '6px 8px', textAlign: 'center', width: '60px' }}>% Est.</th>
                      <th style={{ padding: '6px 8px', textAlign: 'center', width: '60px' }}>% Real</th>
                      <th style={{ padding: '6px 8px', textAlign: 'left' }}>Observaciones / Estatus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historialDatos.map((item, index) => {
                      const hayAtraso = Number(item.porcentaje_real) < Number(item.porcentaje_estimado);
                      return (
                        <tr key={index} style={{ borderBottom: '1px solid #eee', backgroundColor: index % 2 === 0 ? 'white' : '#f8f9fa' }}>
                          <td style={{ padding: '6px 8px', color: '#555', whiteSpace: 'nowrap' }}>
                            {new Date(item.fecha_registro).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td style={{ padding: '6px 8px', fontWeight: 'bold', color: '#333' }}>{item.tipo_fase}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'center', color: '#666' }}>{item.porcentaje_estimado}%</td>
                          <td style={{ padding: '6px 8px', textAlign: 'center', fontWeight: 'bold', color: hayAtraso ? '#dc3545' : '#28a745' }}>{item.porcentaje_real}%</td>
                          <td style={{ padding: '6px 8px', color: hayAtraso ? '#dc3545' : '#495057', fontSize: '11px' }}>
                            {item.comentario || <span style={{ color: '#adb5bd', fontStyle: 'italic' }}>Sin atrasos reportados</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}