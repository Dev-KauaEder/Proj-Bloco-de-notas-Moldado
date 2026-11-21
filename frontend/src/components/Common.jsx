import { useEffect,useState } from 'react';
export function PageHeading({eyebrow,title,description,actions}) {return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description&&<p className="muted">{description}</p>}</div>{actions&&<div className="heading-actions">{actions}</div>}</div>;}
export function Notice({error,success}){return <>{error&&<div role="alert" className="notice error">{error}</div>}{success&&<div role="status" className="notice success">{success}</div>}</>;}
export function Empty({children}) {return <div className="empty">{children}</div>;}
export function useLoad(loader,deps=[]){const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);const [version,setVersion]=useState(0);useEffect(()=>{let live=true;setLoading(true);setError('');loader().then(value=>{if(live)setData(value);}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[version,...deps]);return {data,error,loading,reload:()=>setVersion(v=>v+1)};}
export const shortDate=date=>date?new Date(`${date.slice(0,10)}T12:00:00`).toLocaleDateString('pt-BR'):'—';
