import { useEffect,useState,createContext,useContext } from 'react';
import { Routes,Route,Navigate,NavLink,useNavigate } from 'react-router-dom';
import { BookOpen,House,NotebookPen,CalendarDays,Settings,LogOut,LoaderCircle,Sun,Moon } from 'lucide-react';
import { api } from './api';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Notes from './pages/Notes';
import Diary from './pages/Diary';
import Planner from './pages/Planner';
import Profile from './pages/Profile';
const AuthContext=createContext(null);
export const useAuth=()=>useContext(AuthContext);
function Shell(){const {user,setUser}=useAuth();const navigate=useNavigate();const [theme,setTheme]=useState('light');
 async function logout(){try{await api('/auth/logout',{method:'POST'});}finally{setUser(null);navigate('/login');}}
 return <div className="app-shell" data-theme={theme}>
   <aside className="sidebar"><div className="brand"><span className="brand-icon"><BookOpen size={22}/></span><span><strong>Meu Espaço</strong><small>Seu ambiente pessoal</small></span></div>
   <nav className="nav">
    <NavLink end to="/" className={({isActive})=>isActive?'active':''}><House size={18}/> Visão geral</NavLink>
    <NavLink to="/notes" className={({isActive})=>isActive?'active':''}><NotebookPen size={18}/> Bloco de notas</NavLink>
    <NavLink to="/diary" className={({isActive})=>isActive?'active':''}><BookOpen size={18}/> Diário digital</NavLink>
    <NavLink to="/planner" className={({isActive})=>isActive?'active':''}><CalendarDays size={18}/> Planner semanal</NavLink>
    <NavLink to="/settings" className={({isActive})=>isActive?'active':''}><Settings size={18}/> Configurações</NavLink>
   </nav><div className="sidebar-footer"><button className="ghost" onClick={()=>setTheme(t=>t==='light'?'dark':'light')}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>} Tema {theme==='light'?'escuro':'claro'}</button><button className="ghost" onClick={logout}><LogOut size={17}/> Sair</button></div></aside>
   <main className="main"><header className="topbar"><span className="muted">Organize suas ideias, dias e planos</span><span className="user-badge">{user?.name?.slice(0,1)?.toUpperCase()} <span>{user?.name}</span></span></header><div className="content"><Routes><Route index element={<Dashboard/>}/><Route path="notes" element={<Notes/>}/><Route path="diary" element={<Diary/>}/><Route path="planner" element={<Planner/>}/><Route path="settings" element={<Profile/>}/><Route path="*" element={<Navigate to="/"/>}/></Routes></div></main>
 </div>;
}
export default function App(){const [user,setUser]=useState(null),[loading,setLoading]=useState(true);
 useEffect(()=>{api('/auth/me').then(r=>setUser(r.data.user)).catch(()=>setUser(null)).finally(()=>setLoading(false));},[]);
 if(loading)return <div className="center-screen"><LoaderCircle className="spin"/> Carregando...</div>;
 return <AuthContext.Provider value={{user,setUser}}><Routes><Route path="/login" element={user?<Navigate to="/"/>:<Auth/>}/><Route path="/register" element={user?<Navigate to="/"/>:<Auth/>}/><Route path="/forgot-password" element={user?<Navigate to="/"/>:<Auth/>}/><Route path="/reset-password" element={user?<Navigate to="/"/>:<Auth/>}/><Route path="/*" element={user?<Shell/>:<Navigate to="/login"/>}/></Routes></AuthContext.Provider>;
}
