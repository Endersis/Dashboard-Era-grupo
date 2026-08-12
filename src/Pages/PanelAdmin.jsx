import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import Papa from 'papaparse'

const ESTADOS_MEXICO = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'
]
const TIPOS_FASES = ['Site', 'Cableado', 'Canalizacion', 'CCTV', 'Fibra', 'Control de acceso']

export default function PanelAdmin() {
  const [adminActual, setAdminActual] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const [usuarios, setUsuarios] = useState([])
  const [empresasCatalogo, setEmpresasCatalogo] = useState([])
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

  const [proyectos, setProyectos] = useState([])
  const [busquedaFolio, setBusquedaFolio] = useState('')
  const [isImporting, setIsImporting] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  
  const [nuevoProyecto, setNuevoProyecto] = useState({
    folio: '', titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
    ciudad: ESTADOS_MEXICO[0], empresa: '',
    fecha_inicio: '', fecha_corte: '', prioridad: 'Media', dependencia: '', email_cliente: '', url_reportes: ''
  })
  const [camposDinamicos, setCamposDinamicos] = useState([])

  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [proyectoEditando, setProyectoEditando] = useState(null)

  const [isFasesModalOpen, setIsFasesModalOpen] = useState(false)
  const [proyectoActivo, setProyectoActivo] = useState(null)
  const [fasesForm, setFasesForm] = useState([])
  const [nuevaFaseNombre, setNuevaFaseNombre] = useState('')

  const [isHistorialModalOpen, setIsHistorialModalOpen] = useState(false)
  const [historialDatos, setHistorialDatos] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const { data: perfil } = await supabase.from('perfiles').select('rol').eq('id', user.id).single()
      
      if (perfil?.rol !== 'admin') {
        alert('Acceso denegado. Solo administradores.')
        navigate('/')
        return
      }
      setAdminActual(user)

      const { data: perfilesData } = await supabase.from('perfiles').select('*').order('email')
      setUsuarios(perfilesData || [])

      const { data: empData } = await supabase.from('empresas').select('*').order('nombre')
      setEmpresasCatalogo(empData || [])

      const { data: projData } = await supabase.from('proyectos').select('*').order('id', { ascending: true })
      setProyectos(projData || [])
    } catch (error) {
      console.error('Error cargando datos de Admin:', error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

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
      // 1️ TRADUCTOR DE ENCABEZADOS: Borra mayúsculas, espacios y símbolos invisibles
      transformHeader: (header) => {
        return header.replace(/[^a-zA-Z_]/g, '').toLowerCase()
      },
      complete: async (results) => {
        const filas = results.data
        let proyectosValidos = []
        let errores = []

        // 2️ TRADUCTOR DE FECHAS: Convierte "8/1/2026" a "2026-01-08" (Para Supabase)
        const formatearFecha = (fechaStr) => {
          if (!fechaStr) return new Date().toISOString().split('T')[0]
          if (fechaStr.includes('-')) return fechaStr.trim() // Si ya está bien, la deja igual
          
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

          // 3️ DESTRUCTOR DE FANTASMAS: Si la fila no tiene folio y titulo, la ignora por completo
          if (!fila.folio || !fila.titulo) return 

          // 4️ VALIDACIÓN ESTRICTA
          if (fila.folio.trim() === '' || fila.titulo.trim() === '' || fila.empresa.trim() === '') {
            errores.push(`Fila ${numeroFila}: Faltan datos (Revisa Folio, Título o Empresa).`)
            return 
          }

          proyectosValidos.push({
            folio: fila.folio.trim(),
            titulo: fila.titulo.trim(),
            empresa: fila.empresa.trim(),
            cede: fila.cede ? fila.cede.trim() : 'Sin CEDE',
            email_cliente: fila.email_cliente ? fila.email_cliente.trim() : 'sin_correo@cliente.com',
            responsable: fila.responsable ? fila.responsable.trim() : 'Por asignar',
            ciudad: fila.ciudad ? fila.ciudad.trim() : ESTADOS_MEXICO[0],
            fecha_inicio: formatearFecha(fila.fecha_inicio),
            fecha_corte: formatearFecha(fila.fecha_corte),
            estatus: fila.estatus ? fila.estatus.trim() : 'Pendiente inicio',
            prioridad: fila.prioridad ? fila.prioridad.trim() : 'Media',
            creado_por: usuarioActual.id // 🛑 Usa adminActual.id si estás en PanelAdmin
          })
        })

        if (errores.length > 0) {
          alert("🛑 Se encontraron errores:\n\n" + errores.join('\n\n'))
          setIsImporting(false)
          e.target.value = null
          return
        }

        if (proyectosValidos.length === 0) {
          alert("El archivo está vacío o son filas fantasma de Excel.")
          setIsImporting(false)
          e.target.value = null
          return
        }

        try {
          // SUBIDA A SUPABASE
          const { data: proyectosCreados, error: errProyectos } = await supabase
            .from('proyectos')
            .insert(proyectosValidos)
            .select('id') 

          if (errProyectos) {
            console.error("Error exacto de Supabase:", errProyectos)
            throw new Error(errProyectos.message)
          }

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

          alert(`✅ Éxito. Se importaron ${proyectosValidos.length} proyectos correctamente.`)
          fetchUsuarioYProyectos() // 🛑 Usa fetchData() si estás en PanelAdmin
        } catch (error) {
          alert("Hubo un error de base de datos:\n" + error.message)
        } finally {
          setIsImporting(false)
          e.target.value = null
        }
      }
    })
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

      if (archivoLogo) {
        logoUrl = await subirLogoABucket(archivoLogo, nuevaEmpresaNombre.trim())
      }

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
    const tieneProyectos = proyectos.some(p => p.empresa === nombreEmpresa)
    if (tieneProyectos) {
      alert(`Operación denegada. No se puede eliminar la empresa porque tiene proyectos asignados.`)
      return
    }

    const tieneUsuarios = usuarios.some(u => u.empresa === nombreEmpresa)
    if (tieneUsuarios) {
      alert(`Operación denegada. No se puede eliminar la empresa porque hay usuarios vinculados.`)
      return
    }

    const confirmar = window.confirm(`Estás a punto de eliminar la empresa. ¿Deseas continuar?`)
    if (!confirmar) return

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
    if (!nuevoArchivoLogo) {
      alert("Por favor selecciona un archivo de imagen.")
      return
    }
    
    try {
      const logoUrl = await subirLogoABucket(nuevoArchivoLogo, empresaEditandoLogo.nombre)
      if (!logoUrl) throw new Error("No se pudo obtener la URL de la imagen.")

      const { error } = await supabase
        .from('empresas')
        .update({ logo_url: logoUrl })
        .eq('id', empresaEditandoLogo.id)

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
      const { error } = await supabase.from('perfiles')
        .update({ empresa: empresaDestino, rol: 'cliente' })
        .eq('id', usuarioSeleccionadoId)
      if (error) throw error
      setIsAsociarModalOpen(false)
      fetchData()
      alert('Cliente asociado exitosamente')
    } catch (error) { alert('Error al asociar el cliente.') }
  }

  const abrirModalUsuario = (user) => {
    setUsuarioEditando({ 
      ...user, 
      vistas_dashboard: user.vistas_dashboard || { ver_dona: true, ver_barras: true, ver_tabla: true, ver_comentarios: true }
    })
    setIsUserModalOpen(true)
  }

  const handleUserChange = (e) => setUsuarioEditando({ ...usuarioEditando, [e.target.name]: e.target.value })
  const handleCheckboxChange = (e) => setUsuarioEditando({
    ...usuarioEditando, vistas_dashboard: { ...usuarioEditando.vistas_dashboard, [e.target.name]: e.target.checked }
  })

  const handleGuardarUsuario = async (e) => {
    e.preventDefault()
    try {
      const { error } = await supabase.from('perfiles').update({
        rol: usuarioEditando.rol,
        empresa: usuarioEditando.rol === 'cliente' ? usuarioEditando.empresa : null,
        vistas_dashboard: usuarioEditando.vistas_dashboard
      }).eq('id', usuarioEditando.id)
      if (error) throw error
      setIsUserModalOpen(false)
      fetchData()
      alert('Perfil de usuario actualizado exitosamente.')
    } catch (error) { alert('Error al actualizar el usuario.') }
  }

  const handleCrearNuevoUsuario = async (e) => {
    e.preventDefault()
    try {
      const { error } = await supabase.auth.signUp({ email: nuevoUsuarioCredenciales.email, password: nuevoUsuarioCredenciales.password })
      if (error) throw error
      alert('Usuario creado. Tu sesión de Admin se cerró automáticamente.')
      navigate('/')
    } catch (error) { alert('Error al crear usuario: ' + error.message) }
  }

  const admins = usuarios.filter(u => u.rol === 'admin')
  const operativos = usuarios.filter(u => u.rol === 'usuario')
  const clientes = usuarios.filter(u => u.rol === 'cliente')
  const clientesSinEmpresa = clientes.filter(c => !c.empresa)

  const handleInputProyectoChange = (e) => setNuevoProyecto({ ...nuevoProyecto, [e.target.name]: e.target.value })

  const agregarCampoDinamico = () => setCamposDinamicos([...camposDinamicos, { clave: '', valor: '' }])
  const actualizarCampoDinamico = (index, tipo, valor) => {
    const nuevosCampos = [...camposDinamicos]
    nuevosCampos[index][tipo] = valor
    setCamposDinamicos(nuevosCampos)
  }
  const eliminarCampoDinamico = (index) => {
    const nuevosCampos = [...camposDinamicos]
    nuevosCampos.splice(index, 1)
    setCamposDinamicos(nuevosCampos)
  }

  const handleCrearProyecto = async (e) => {
    e.preventDefault()
    try {
      const camposExtraObj = {}
      camposDinamicos.forEach(c => { if(c.clave) camposExtraObj[c.clave] = c.valor })

      const { error } = await supabase.from('proyectos')
        .insert([{ ...nuevoProyecto, campos_extra: camposExtraObj, creado_por: adminActual.id }])
      if (error) throw error
      
      setIsModalOpen(false)
      setNuevoProyecto({
        folio: '', titulo: '', cede: '', responsable: '', estatus: 'Pendiente inicio',
        ciudad: ESTADOS_MEXICO[0], empresa: '', fecha_inicio: '', 
        fecha_corte: '', prioridad: 'Media', dependencia: '', email_cliente: '', url_reportes: ''
      })
      setCamposDinamicos([])
      fetchData()
      alert('Proyecto creado con éxito')
    } catch (error) { alert('Hubo un error al crear el proyecto.') }
  }

  const abrirModalEditar = (proyecto) => {
    setProyectoEditando({ ...proyecto })
    const camposCargados = proyecto.campos_extra ? Object.keys(proyecto.campos_extra).map(key => ({ clave: key, valor: proyecto.campos_extra[key] })) : []
    setCamposDinamicos(camposCargados)
    setIsEditModalOpen(true)
  }

  const handleEditProyectoChange = (e) => setProyectoEditando({ ...proyectoEditando, [e.target.name]: e.target.value })

  const handleActualizarProyecto = async (e) => {
    e.preventDefault()
    try {
      const camposExtraObj = {}
      camposDinamicos.forEach(c => { if(c.clave) camposExtraObj[c.clave] = c.valor })

      const { error } = await supabase.from('proyectos')
        .update({ ...proyectoEditando, campos_extra: camposExtraObj }).eq('id', proyectoEditando.id)
      if (error) throw error
      
      setIsEditModalOpen(false)
      setCamposDinamicos([])
      fetchData() 
      alert('Proyecto actualizado con éxito')
    } catch (error) { alert('Hubo un error al actualizar el proyecto.') }
  }

  const handleEliminarProyecto = async (id_proyecto) => {
    const confirmar = window.confirm('¿Eliminar este proyecto, sus fases y su historial para siempre?')
    if (!confirmar) return
    try {
      await supabase.from('historial_fases').delete().eq('proyecto_id', id_proyecto)
      await supabase.from('fases').delete().eq('proyecto_id', id_proyecto)
      await supabase.from('proyectos').delete().eq('id', id_proyecto)
      fetchData()
      alert('Proyecto eliminado con éxito.')
    } catch (error) { alert('Hubo un error al eliminar el proyecto.') }
  }

  const abrirModalFases = async (proyecto) => {
    setProyectoActivo(proyecto)
    const { data: fasesGuardadas } = await supabase.from('fases').select('*').eq('proyecto_id', proyecto.id)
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
        await supabase.from('fases').insert(fasesAInsertar)
        await supabase.from('historial_fases').insert(fasesAInsertar)
      }

      setIsFasesModalOpen(false)
      alert('Estructura y avances guardados con éxito')
    } catch (error) { alert('Hubo un error al guardar las fases.') }
  }

  const abrirModalHistorial = async (proyecto) => {
    setProyectoActivo(proyecto)
    try {
      const { data } = await supabase.from('historial_fases').select('*').eq('proyecto_id', proyecto.id).order('fecha_registro', { ascending: false })
      setHistorialDatos(data || [])
      setIsHistorialModalOpen(true)
    } catch (error) { alert('Hubo un error al cargar el historial.') }
  }

  const proyectosFiltradosBusqueda = proyectos.filter(p => {
    if (!busquedaFolio) return true;
    const termino = busquedaFolio.toLowerCase();
    return (
      (p.folio && p.folio.toLowerCase().includes(termino)) || 
      (p.titulo && p.titulo.toLowerCase().includes(termino))
    );
  });

  if (loading) return <div style={{ padding: '30px' }}>Cargando Panel de Administración...</div>

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', backgroundColor: '#e9ecef', minHeight: '100vh' }}>
      
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', backgroundColor: '#003366', color: 'white', padding: '15px 20px', borderRadius: '8px', gap: '15px' }}>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '20px' }}>
          <h2 style={{ margin: 0, color: 'white', fontSize: '20px' }}>Centro de Mando</h2>
          
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button 
              onClick={() => navigate('/panel-usuarios')} 
              style={{ padding: '6px 12px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Panel Operativo
            </button>
            <button 
              onClick={() => navigate('/dashboard')} 
              style={{ padding: '6px 12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
            >
              Vista Cliente
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <span style={{ fontSize: '14px' }}>Hola, {adminActual?.email}</span>
          <button onClick={handleLogout} style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cerrar Sesión</button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '15px', marginBottom: '15px' }}>
        <h3 style={{ margin: 0, color: '#333' }}>1. Gestión de Accesos y Cuentas</h3>
        <button onClick={() => setIsCrearUserModalOpen(true)} style={{ padding: '10px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Crear Nuevo Usuario</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', overflowX: 'auto' }}>
          <h4 style={{ margin: '0 0 15px 0', color: '#0083C8' }}>Administradores</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', minWidth: '250px' }}>
            <tbody>
              {admins.map(u => (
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
          <h4 style={{ margin: '0 0 15px 0', color: '#003366' }}>Equipo Operativo</h4>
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
          <h4 style={{ margin: 0, color: '#003366', fontSize: '18px' }}>Clientes y Empresas</h4>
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
                    {clientesDeEstaEmpresa.map(c => (
                      <div key={c.id} style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'white', padding: '8px', borderRadius: '4px', border: '1px solid #eee', fontSize: '13px' }}>
                        <span style={{ fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.email}</span>
                        <button onClick={() => abrirModalUsuario(c)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '12px', color: '#007bff', fontStyle: 'italic' }}>Modificar Vistas</button>
                      </div>
                    ))}
                  </div>
                )}
                <button onClick={() => abrirModalAsociar(emp.nombre)} style={{ width: '100%', padding: '8px', backgroundColor: '#0083C8', color: 'white', border: 'none', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>+ Asociar correo</button>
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
                    <button onClick={() => abrirModalUsuario(c)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '12px', color: '#007bff' }}>Asignar Rol</button>
                  </div>
                ))}
              </div>
            )}
            <p style={{ fontSize: '11px', color: '#dc3545', marginTop: '10px' }}>Usa el botón "Asociar correo" en las cajas de arriba para agregarlos.</p>
          </div>
        </div>
      </div>

      <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <h3 style={{ margin: 0, color: '#333' }}>2. Base de Datos Global de Proyectos</h3>
            <p style={{ color: '#666', fontSize: '14px', margin: '5px 0 0 0' }}>Administra campos y fases dinámicas para cada proyecto.</p>
          </div>

          <div style={{ display: 'flex', flex: 1, minWidth: '250px', maxWidth: '400px' }}>
            <input 
              type="text" 
              placeholder="Buscar por proyecto o título..." 
              value={busquedaFolio}
              onChange={(e) => setBusquedaFolio(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '2px solid #007bff', outline: 'none' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button onClick={handleExportarCSV} style={{ padding: '10px 15px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
              Exportar a CSV
            </button>

            <input type="file" accept=".csv" id="csvUploadAdmin" style={{ display: 'none' }} onChange={handleImportarCSV} />
            
            <button onClick={() => document.getElementById('csvUploadAdmin').click()} disabled={isImporting} style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: isImporting ? 'wait' : 'pointer', fontWeight: 'bold' }}>
              {isImporting ? 'Subiendo...' : 'Importar CSV'}
            </button>

            <button onClick={() => { setCamposDinamicos([]); setIsModalOpen(true); }} style={{ padding: '10px 15px', backgroundColor: '#003366', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
              + Nuevo Proyecto
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                <th style={{ padding: '12px' }}>Proyecto</th>
                <th style={{ padding: '12px' }}>Título</th>
                <th style={{ padding: '12px' }}>Empresa</th>
                <th style={{ padding: '12px' }}>Estatus</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Acciones Especiales</th>
              </tr>
            </thead>
            <tbody>
              {proyectosFiltradosBusqueda.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>No se encontraron proyectos.</td>
                </tr>
              ) : (
                proyectosFiltradosBusqueda.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #dee2e6' , textAlign: 'left'}}>
                    <td style={{ padding: '12px', color: '#007bff', fontWeight: 'bold' }}>{p.folio || 'N/A'}</td>
                    <td style={{ padding: '12px', fontWeight: 'bold' }}>{p.titulo}</td>
                    <td style={{ padding: '12px' }}>{p.empresa || 'N/A'}</td>
                    <td style={{ padding: '12px' }}>{p.estatus}</td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', justifyContent: 'center' }}>
                        <button onClick={() => abrirModalEditar(p)} style={{ padding: '6px 10px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Editar Campos</button>
                        <button onClick={() => abrirModalFases(p)} style={{ padding: '6px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Fases</button>
                        <button onClick={() => abrirModalHistorial(p)} style={{ padding: '6px 10px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Historial</button>
                        <button onClick={() => handleEliminarProyecto(p.id)} style={{ padding: '6px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Borrar</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Logo de la Empresa</label>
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
                {usuarios.filter(u => u.rol !== 'admin' && u.rol !== 'usuario').map(u => (
                  <option key={u.id} value={u.id}>{u.email} {u.empresa ? `(En ${u.empresa})` : ''}</option>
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
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Correo Electrónico</label>
                <input type="email" required value={nuevoUsuarioCredenciales.email} onChange={(e) => setNuevoUsuarioCredenciales({...nuevoUsuarioCredenciales, email: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Contraseña</label>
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
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Configurar Perfil <br/><span style={{color: '#007bff', fontSize: '18px'}}>{usuarioEditando.email}</span></h3>
            <form onSubmit={handleGuardarUsuario} style={{ display: 'grid', gap: '15px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#666' }}>Rol en el Sistema</label>
                <select name="rol" value={usuarioEditando.rol} onChange={handleUserChange} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  <option value="cliente">Cliente</option>
                  <option value="usuario">Usuario</option>
                  <option value="admin">Administrador</option>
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
              {usuarioEditando.rol === 'cliente' && (
                <div style={{ padding: '15px', backgroundColor: '#f8f9fa', border: '1px solid #dee2e6', borderRadius: '4px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>Ocultar/Mostrar Gráficas</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', fontSize: '14px' }}><input type="checkbox" name="ver_dona" checked={usuarioEditando.vistas_dashboard.ver_dona} onChange={handleCheckboxChange} /> Dona Promedio</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', fontSize: '14px' }}><input type="checkbox" name="ver_barras" checked={usuarioEditando.vistas_dashboard.ver_barras} onChange={handleCheckboxChange} /> Barras Fases</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', fontSize: '14px' }}><input type="checkbox" name="ver_tabla" checked={usuarioEditando.vistas_dashboard.ver_tabla} onChange={handleCheckboxChange} /> Tabla de Proyectos</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px' }}><input type="checkbox" name="ver_comentarios" checked={usuarioEditando.vistas_dashboard.ver_comentarios} onChange={handleCheckboxChange} /> Panel de Comentarios</label>
                </div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => setIsUserModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(isModalOpen || isEditModalOpen) && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '550px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>{isEditModalOpen ? `Editar Proyecto` : 'Crear Nuevo Proyecto'}</h3>
            <form onSubmit={isEditModalOpen ? handleActualizarProyecto : handleCrearProyecto} style={{ display: 'grid', gap: '15px' }}>
              
              <div style={{ padding: '15px', border: '1px solid #dee2e6', borderRadius: '4px', backgroundColor: '#f8f9fa' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#003366' }}>Campos Base Obligatorios</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '10px' }}>
                  <input type="text" name="folio" placeholder="Proyecto Ej. PRY-260413" value={isEditModalOpen ? proyectoEditando?.folio : nuevoProyecto.folio} onChange={isEditModalOpen ? handleEditProyectoChange : handleInputProyectoChange} required style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                  <input type="text" name="titulo" placeholder="Título del Proyecto" value={isEditModalOpen ? proyectoEditando?.titulo : nuevoProyecto.titulo} onChange={isEditModalOpen ? handleEditProyectoChange : handleInputProyectoChange} required style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '10px' }}>
                  <select required name="empresa" value={isEditModalOpen ? (proyectoEditando?.empresa || '') : nuevoProyecto.empresa} onChange={isEditModalOpen ? handleEditProyectoChange : handleInputProyectoChange} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="">Selecciona Empresa</option>
                    {empresasCatalogo.map(emp => (<option key={emp.id} value={emp.nombre}>{emp.nombre}</option>))}
                  </select>
                  <input type="text" name="cede" placeholder="CEDE" value={isEditModalOpen ? proyectoEditando?.cede : nuevoProyecto.cede} onChange={isEditModalOpen ? handleEditProyectoChange : handleInputProyectoChange} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
                
                <select name="estatus" value={isEditModalOpen ? proyectoEditando?.estatus : nuevoProyecto.estatus} onChange={isEditModalOpen ? handleEditProyectoChange : handleInputProyectoChange} style={{ width: '100%', boxSizing:'border-box', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  <option value="Pendiente inicio">Pendiente inicio</option>
                  <option value="En progreso">En progreso</option>
                  <option value="Completado">Completado</option>
                </select>
              </div>

              <div style={{ padding: '15px', border: '1px dashed #007bff', borderRadius: '4px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h4 style={{ margin: 0, fontSize: '14px', color: '#007bff' }}>Campos Dinámicos</h4>
                  <button type="button" onClick={agregarCampoDinamico} style={{ padding: '4px 8px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', fontSize: '12px', cursor: 'pointer' }}>Agregar Campo</button>
                </div>
                
                {camposDinamicos.map((campo, index) => (
                  <div key={index} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                    <input type="text" placeholder="Dato Extra" value={campo.clave} onChange={(e) => actualizarCampoDinamico(index, 'clave', e.target.value)} style={{ flex: 1, minWidth: '120px', padding: '8px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '13px' }} />
                    <input type="text" placeholder="Valor" value={campo.valor} onChange={(e) => actualizarCampoDinamico(index, 'valor', e.target.value)} style={{ flex: 1, minWidth: '120px', padding: '8px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '13px' }} />
                    <button type="button" onClick={() => eliminarCampoDinamico(index)} style={{ backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', padding: '8px 12px', cursor: 'pointer' }}>X</button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => { setIsModalOpen(false); setIsEditModalOpen(false); }} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Proyecto</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isFasesModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '5px', color: '#003366' }}>Diseñador de Fases</h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#6c757d' }}>Proyecto: {proyectoActivo?.titulo}</p>
            
            <form onSubmit={handleGuardarFases}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '25px', padding: '15px', backgroundColor: '#e9ecef', borderRadius: '4px' }}>
                <input type="text" placeholder="Nueva fase" value={nuevaFaseNombre} onChange={(e) => setNuevaFaseNombre(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
                <button type="button" onClick={agregarNuevaFaseLista} style={{ padding: '10px 15px', backgroundColor: '#343a40', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Agregar</button>
              </div>

              {fasesForm.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#666', fontStyle: 'italic' }}>Este proyecto no tiene fases asignadas aún.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: '500px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '0.5fr 2fr 1fr 1fr', gap: '10px', marginBottom: '10px', fontWeight: 'bold', fontSize: '13px', color: '#333' }}>
                      <div style={{ textAlign: 'center' }}>Guardar</div>
                      <div>Nombre de la Fase</div>
                      <div style={{ textAlign: 'center' }}>% Estimado</div>
                      <div style={{ textAlign: 'center' }}>% Real</div>
                    </div>

                    {fasesForm.map((fase, index) => {
                      const hayAtraso = Number(fase.porcentaje_real) < Number(fase.porcentaje_estimado);
                      return (
                        <div key={index} style={{ marginBottom: '15px', paddingBottom: '10px', borderBottom: '1px solid #eee' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '0.5fr 2fr 1fr 1fr', gap: '10px', alignItems: 'center', opacity: fase.aplica ? 1 : 0.5 }}>
                            <div style={{ textAlign: 'center' }}>
                              <input type="checkbox" checked={fase.aplica} onChange={(e) => handleFaseChange(index, 'aplica', e.target.checked)} style={{ transform: 'scale(1.5)', cursor: 'pointer' }} />
                            </div>
                            <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#003366', textDecoration: fase.aplica ? 'none' : 'line-through', overflowWrap: 'anywhere' }}>{fase.tipo_fase}</div>
                            <input type="number" min="0" max="100" required={fase.aplica} disabled={!fase.aplica} value={fase.porcentaje_estimado} onChange={(e) => handleFaseChange(index, 'porcentaje_estimado', e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textAlign: 'center', backgroundColor: fase.aplica ? 'white' : '#e9ecef', width: '100%', boxSizing: 'border-box' }} />
                            <input type="number" min="0" max="100" required={fase.aplica} disabled={!fase.aplica} value={fase.porcentaje_real} onChange={(e) => handleFaseChange(index, 'porcentaje_real', e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textAlign: 'center', backgroundColor: fase.aplica ? 'white' : '#e9ecef', width: '100%', boxSizing: 'border-box' }} />
                          </div>
                          {fase.aplica && hayAtraso && (
                            <div style={{ marginTop: '8px', paddingLeft: '10%' }}>
                              <textarea placeholder="Justifica el atraso de esta fase..." required value={fase.comentario} onChange={(e) => handleFaseChange(index, 'comentario', e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #dc3545', fontSize: '12px', boxSizing: 'border-box', minHeight: '40px', resize: 'vertical' }} />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => setIsFasesModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#e2e3e5', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                <button type="submit" style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Guardar Estructura</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isHistorialModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '10px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '95%', maxWidth: '700px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '5px', color: '#17a2b8' }}>Bitácora de Historial</h3>
            <p style={{ margin: '0 0 15px 0', fontSize: '14px', color: '#6c757d' }}>Proyecto: <strong>{proyectoActivo?.titulo}</strong></p>
            
            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #dee2e6', borderRadius: '4px' }}>
              {historialDatos.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '20px', color: '#6c757d', fontStyle: 'italic', margin: 0 }}>No hay registros de historial aún.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead style={{ position: 'sticky', top: 0, backgroundColor: '#f8f9fa', zIndex: 1 }}>
                    <tr style={{ borderBottom: '2px solid #dee2e6', textAlign: 'left' }}>
                      <th style={{ padding: '10px' }}>Fecha</th>
                      <th style={{ padding: '10px' }}>Fase</th>
                      <th style={{ padding: '10px', textAlign: 'center' }}>Avance</th>
                      <th style={{ padding: '10px' }}>Comentario / Estatus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historialDatos.map((item, index) => {
                      const hayAtraso = Number(item.porcentaje_real) < Number(item.porcentaje_estimado);
                      return (
                        <tr key={index} style={{ borderBottom: '1px solid #eee' }}>
                          <td style={{ padding: '10px', color: '#555', whiteSpace: 'nowrap' }}>
                            {new Date(item.fecha_registro).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td style={{ padding: '10px', fontWeight: 'bold', color: '#0056b3' }}>{item.tipo_fase}</td>
                          <td style={{ padding: '10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <span style={{ color: hayAtraso ? '#dc3545' : '#28a745', fontWeight: 'bold' }}>
                              {item.porcentaje_real}% Real
                            </span> 
                            <br/>
                            <span style={{ color: '#6c757d', fontSize: '11px' }}>{item.porcentaje_estimado}% Est.</span>
                          </td>
                          <td style={{ padding: '10px', color: hayAtraso ? '#dc3545' : '#333' }}>
                            {item.comentario || <span style={{ color: '#28a745', fontStyle: 'italic' }}>A tiempo</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button type="button" onClick={() => setIsHistorialModalOpen(false)} style={{ padding: '10px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cerrar Historial</button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}