import { useEffect,useState,createContext,useContext } from 'react';
import { Routes,Route,Navigate,useNavigate } from 'react-router-dom';
import { api } from './api';
import Auth from './pages/Auth';
import Profile from './pages/Profile';
const AuthContext=createContext(null);
export const useAuth=()=>useContext(AuthContext);
function OriginalShell(){
 const {setUser}=useAuth();const navigate=useNavigate();
 useEffect(()=>{
   async function onMessage(event){
     if(event.origin!==location.origin || event.source!==document.querySelector('#original-interface')?.contentWindow)return;
     if(event.data?.type==='meu-espaco-account')navigate('/settings');
     if(event.data?.type==='meu-espaco-session-expired'){setUser(null);navigate('/login');}
     if(event.data?.type==='meu-espaco-logout'){
       try{await api('/auth/logout',{method:'POST'});}finally{setUser(null);navigate('/login');}
     }
   }
   window.addEventListener('message',onMessage);
   return()=>window.removeEventListener('message',onMessage);
 },[navigate,setUser]);
 return <iframe id="original-interface" title="Meu Espaço — Interface original" src="/meu-espaco-original.html" style={{display:'block',width:'100%',height:'100dvh',border:0,margin:0,padding:0}}/>;
}
function SettingsShell(){
 const navigate=useNavigate();
 return <div style={{padding:'24px',maxWidth:'780px',margin:'auto'}}>
   <button onClick={()=>navigate('/')} style={{padding:'10px 16px',marginBottom:16}}>← Voltar ao Meu Espaço</button>
   <Profile/>
 </div>;
}
export default function App(){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true);
 useEffect(()=>{api('/auth/me').then(r=>setUser(r.data.user)).catch(()=>setUser(null)).finally(()=>setLoading(false));},[]);
 if(loading)return <div style={{padding:30,fontFamily:'system-ui'}}>Carregando...</div>;
 return <AuthContext.Provider value={{user,setUser}}><Routes>
   <Route path="/login" element={user?<Navigate to="/"/>:<Auth/>}/>
   <Route path="/register" element={user?<Navigate to="/"/>:<Auth/>}/>
   <Route path="/forgot-password" element={user?<Navigate to="/"/>:<Auth/>}/>
   <Route path="/reset-password" element={user?<Navigate to="/"/>:<Auth/>}/>
   <Route path="/settings" element={user?<SettingsShell/>:<Navigate to="/login"/>}/>
   <Route path="/*" element={user?<OriginalShell/>:<Navigate to="/login"/>}/>
 </Routes></AuthContext.Provider>;
}
