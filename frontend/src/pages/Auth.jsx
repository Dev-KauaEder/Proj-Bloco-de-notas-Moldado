import { useState } from 'react';
import { Link,useLocation,useNavigate } from 'react-router-dom';
import { BookOpen,ArrowRight } from 'lucide-react';
import { api } from '../api';
import { Notice } from '../components/Common';
import { useAuth } from '../App';
export default function Auth(){const {pathname}=useLocation(),navigate=useNavigate(),{setUser}=useAuth();const mode=pathname.slice(1);const [form,setForm]=useState({name:'',email:'',identifier:'',password:'',confirm:'',code:'',new_password:''}),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const change=e=>setForm(f=>({...f,[e.target.name]:e.target.value}));
 async function submit(e){e.preventDefault();setError('');setMessage('');setBusy(true);try{
  if(mode==='register'){if(form.password!==form.confirm)throw new Error('As senhas são diferentes.');const r=await api('/auth/register',{method:'POST',body:{name:form.name,email:form.email,password:form.password}});setUser(r.data.user);navigate('/');}
  else if(mode==='login'){const r=await api('/auth/login',{method:'POST',body:{identifier:form.identifier,password:form.password}});setUser(r.data.user);navigate('/');}
  else if(mode==='forgot-password'){const r=await api('/auth/forgot-password',{method:'POST',body:{email:form.email}});setMessage(r.data.message);}
  else {await api('/auth/reset-password',{method:'POST',body:{email:form.email,code:form.code,new_password:form.new_password}});setMessage('Senha alterada. Agora você pode entrar na sua conta.');}
 }catch(e){setError(e.message);}finally{setBusy(false);}}
 const heading={login:'Entre no seu espaço',register:'Crie sua conta','forgot-password':'Recuperar senha','reset-password':'Definir nova senha'}[mode];
 return <div className="auth-screen"><div className="auth-intro"><div className="brand"><span className="brand-icon"><BookOpen/></span><span><strong>Meu Espaço</strong><small>Diário, notas e planos em um só lugar</small></span></div><h1>Um lugar para guardar suas ideias e organizar sua rotina.</h1><p>Suas anotações, registros do dia e planos semanais ficam protegidos em sua conta.</p><div className="auth-shapes"><span/><span/><span/></div></div><div className="auth-pane"><form className="auth-card" onSubmit={submit}><div className="eyebrow">MEU ESPAÇO PESSOAL</div><h2>{heading}</h2><p className="muted">{mode==='login'?'Use seu e-mail ou nome de usuário.':mode==='register'?'Comece com os dados básicos da sua conta.':'Informe os dados para recuperar o acesso.'}</p><Notice error={error} success={message}/>
 {mode==='register'&&<label>Nome<input name="name" value={form.name} onChange={change} required maxLength={100}/></label>}
 {(mode==='register'||mode==='forgot-password'||mode==='reset-password')&&<label>E-mail<input type="email" name="email" value={form.email} onChange={change} required/></label>}
 {mode==='login'&&<label>E-mail ou nome de usuário<input name="identifier" value={form.identifier} onChange={change} required autoComplete="username"/></label>}
 {(mode==='login'||mode==='register')&&<label>Senha<input type="password" name="password" value={form.password} onChange={change} minLength={mode==='register'?6:undefined} required autoComplete={mode==='login'?'current-password':'new-password'}/></label>}
 {mode==='register'&&<label>Confirme a senha<input type="password" name="confirm" value={form.confirm} onChange={change} required/></label>}
 {mode==='reset-password'&&<><label>Código de seis dígitos<input name="code" value={form.code} onChange={change} pattern="[0-9]{6}" required inputMode="numeric" maxLength={6}/></label><label>Nova senha<input type="password" name="new_password" value={form.new_password} onChange={change} minLength={6} required/></label></>}
 <button className="primary full" disabled={busy}>{busy?'Enviando...':mode==='login'?'Entrar':mode==='register'?'Criar conta':mode==='forgot-password'?'Enviar código':'Alterar senha'} <ArrowRight size={16}/></button>
 <div className="auth-links">{mode!=='login'&&<Link to="/login">Voltar ao login</Link>}{mode==='login'&&<><Link to="/register">Criar uma conta</Link><Link to="/forgot-password">Esqueci a senha</Link></>}{mode==='forgot-password'&&<Link to="/reset-password">Já tenho o código</Link>}</div>
 </form></div></div>;
}
