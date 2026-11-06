import { Routes, Route, Link, NavLink } from 'react-router-dom';
import Home from './pages/Home';
import StandardPackage from './pages/StandardPackage';
import CustomPackage from './pages/CustomPackage';
import EventRequest from './pages/EventRequest';
import Admin from './pages/Admin';
import CustomerPortal from './pages/CustomerPortal';

function Layout({children}){
  return <><header className="topbar"><Link className="brand" to="/"><span className="brand-mark">F</span><span>FIELDOPS<small>PAINTBALL VERHUUR</small></span></Link><nav><NavLink to="/">Huren</NavLink><NavLink to="/account">Mijn reservaties</NavLink><NavLink to="/admin">Backoffice</NavLink></nav></header>{children}<footer><b>FieldOps Paintball</b><span>Materiaalverhuur voor groepen en evenementen</span></footer></>;
}
export default function App(){return <Layout><Routes><Route path="/" element={<Home/>}/><Route path="/standaard" element={<StandardPackage/>}/><Route path="/zelf-samenstellen" element={<CustomPackage/>}/><Route path="/evenement" element={<EventRequest/>}/><Route path="/account" element={<CustomerPortal/>}/><Route path="/admin" element={<Admin/>}/></Routes></Layout>}
