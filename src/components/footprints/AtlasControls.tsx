import {useMemo,useState} from 'react';
import {ChevronDown,Search,X} from 'lucide-react';
import type {Atlas,Place} from '../../lib/footprints/model';
import {allDates,region,searchPlaces,statistics,type Period} from '../../lib/footprints/filter';

export function AtlasControls({all,view,period,onPeriod,onPlace}:{all:Atlas;view:Atlas;period:Period;onPeriod:(p:Period)=>void;onPlace:(id:string)=>void}) {
  const [query,setQuery]=useState('');
  const months=useMemo(()=>[...new Set([...all.visits.map(v=>v.visitedOn),...all.photos.map(p=>p.local??p.taken)].filter((s):s is string=>!!s).map(d=>d.slice(0,7)))].sort().reverse(),[all]);
  const years=[...new Set(months.map(m=>m.slice(0,4)))];
  const results=searchPlaces(view.places,query);
  const ambiguous=(p:Place)=>results.some(v=>v.id!==p.id && v.name===p.name && region(v)===region(p));
  const counts=statistics(view);
  const scope=period.mode!=='all'?'筛选结果':all.visits.length||all.photos.length||all.places.length?'全部记录':'暂无公开记录';
  return <div className="atlas-toolbar"><div className="atlas-controls">
    <div className="place-search"><label><Search size={15}/><input type="search" aria-label="搜索地点" placeholder="搜索地点" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      {query && <><button title="清除搜索" aria-label="清除搜索" onClick={()=>setQuery('')}><X size={15}/></button>
      <div className="place-results">{results.length?results.map(p=><button key={p.id} onClick={()=>{setQuery('');onPlace(p.id);}}>{p.name}<small>{region(p)}{ambiguous(p)?' · '+p.id:''}</small></button>):<p>没有匹配地点。</p>}</div></>}
    </div>
    <label><select aria-label="日期范围" value={period.mode} onChange={e=>onPeriod({...allDates,mode:e.target.value as Period['mode'],year:years[0]??'',month:months[0]??''})}>
      <option value="all">全部日期</option><option value="year">按年</option><option value="month">按月</option><option value="range">自定义</option></select></label>
    {period.mode==='year' && <select aria-label="年份" value={period.year} onChange={e=>onPeriod({...period,year:e.target.value})}>{years.map(y=><option key={y}>{y}</option>)}</select>}
    {period.mode==='month' && <select aria-label="月份" value={period.month} onChange={e=>onPeriod({...period,month:e.target.value})}>{months.map(m=><option key={m}>{m}</option>)}</select>}
    {period.mode==='range' && <><label>从 <input type="date" aria-label="开始日期" value={period.start} onChange={e=>onPeriod({...period,start:e.target.value})}/></label>
      <label>至 <input type="date" aria-label="结束日期" value={period.end} onChange={e=>onPeriod({...period,end:e.target.value})}/></label>
      {period.start && period.end && period.start>period.end && <span role="status">结束日期早于开始日期。</span>}</>}
    {period.mode!=='all' && <button onClick={()=>onPeriod(allDates)}>重置日期</button>}
    </div><section className="atlas-stats" aria-label="足迹统计"><span>{scope}</span><dl>
      {Object.entries(counts).map(([k,n])=><div key={k}><dt>{k}</dt><dd>{n}</dd></div>)}</dl></section></div>;
}
export function DrawerHandle({height,onHeight}:{height:number;onHeight:(n:number)=>void}) {
  return <div className="drawer-handle"><span aria-hidden="true" onPointerDown={e=>{
    const bar=e.currentTarget, origin=e.clientY, initial=height, panel=bar.closest('.atlas')!;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove=event=>onHeight(Math.min(80,Math.max(16,initial+(origin-event.clientY)*100/panel.clientHeight)));
    bar.onlostpointercapture=()=>{bar.onpointermove=null;};
  }}><i/></span>
    <button title={height>=55?'收起抽屉':'展开抽屉'} aria-label={height>=55?'收起抽屉':'展开抽屉'} onClick={()=>onHeight(height>=55?20:72)}>
      <ChevronDown size={18} style={{transform:height>=55?'none':'rotate(180deg)'}}/></button></div>;
}
