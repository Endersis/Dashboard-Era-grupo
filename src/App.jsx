import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Login from './Pages/login'
import Dashboard from './Pages/Dashboard'
import PanelUsuarios from './Pages/PanelUsuarios'
import PanelAdmin from './Pages/PanelAdmin' 

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/panel-usuarios" element={<PanelUsuarios />} />
        <Route path="/panel-admin" element={<PanelAdmin />} /> 
      </Routes>
    </BrowserRouter>
  )
}
export default App
