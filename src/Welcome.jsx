import Glide from "./Glide";
import {brand,enabled} from "./platform";
import React, {useEffect, useRef, useState} from "react";
import {ArrowDownLeft, ArrowRight, ArrowUpRight, ArrowRightLeft, CalendarDays, ChevronLeft, ChevronRight, Cloud, HardDrive, LayoutGrid, Menu, Plane, Plus, UsersRound, Wallet, X} from "lucide-react";
import {asset} from "./data";
import Lumen from "./Lumen";
import "./Welcome.css";

function Brand() {
  return <a className="bp-wordmark" href="#overview">
    <img src={brand.logo||asset("panda-mark.webp")} alt="" width="40" height="40"/>{brand.name||"Budget-Panda"}
  </a>;
}

// Static canvas for the small stars keeps them out of the DOM and costs no frame loop.
const Horizon=React.memo(function Horizon() {
  const sky = useRef(null);
  useEffect(() => {
    const canvas = sky.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.innerWidth < 720) {
      canvas.width=960;
      canvas.height=800;
      ctx.scale(960/2000,800/1120);
    }
    let seed = 719;
    function random() { seed = (16807 * seed) % 2147483647; return seed / 2147483647; }
    for(let i=0;i<5100;i++) {
      const x=random()*2000, y=random()*1120, r=random()**5*1.18+.22;
      const edge=Math.abs(x-1000)/1000;
      ctx.fillStyle="rgba(218,213,255,"+ (random()*.76*(.22+.78*edge)*Math.min(1,y/140)) + ")";
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
    }
  }, []);
  return <div className="bp-night" aria-hidden="true">
    <canvas ref={sky} width="2000" height="1120"/>
    <svg viewBox="0 0 1600 540" preserveAspectRatio="none">
      <defs>
        <linearGradient id="bp-arc" x1="0" x2="1">
          <stop stopColor="#6041ff"/><stop offset=".09" stopColor="#d5c9ff"/>
          <stop offset=".24" stopColor="#9a77ff"/><stop offset=".5" stopColor="#7453fc"/>
          <stop offset=".76" stopColor="#9a77ff"/><stop offset=".91" stopColor="#d5c9ff"/>
          <stop offset="1" stopColor="#6041ff"/>
        </linearGradient>
        <path id="bp-orbit" d="M-90 457 C215 365 141 151 560 163 Q800 175 1040 163 C1459 151 1385 365 1690 457"/>
      </defs>
      <g fill="none">
        <use href="#bp-orbit" stroke="#5317fb" strokeWidth="150" className="bp-wide-glow"/>
        <use href="#bp-orbit" stroke="#6835ff" strokeWidth="65" className="bp-mid-glow"/>
        <use href="#bp-orbit" stroke="#9563ff" strokeWidth="26" className="bp-inner-glow"/>
        {Array.from({length:44},(_,n) => {
          const d=n-18;
          return <path key={n} stroke="url(#bp-arc)" strokeWidth=".88" opacity={.62-Math.abs(d)*.022}
            d={"M-90 "+(457+d*6)+" C215 "+(365-d*2)+" 141 "+(151+d*3.2)+" 560 163 Q800 175 1040 163 C1459 "+(151+d*3.2)+" 1385 "+(365-d*2)+" 1690 "+(457+d*6)}/>;
        })}
        <use href="#bp-orbit" stroke="#c5acff" strokeWidth="7" className="bp-hot-glow"/>
        <use href="#bp-orbit" stroke="url(#bp-arc)" strokeWidth="2.5"/>
      </g>
    </svg>
  </div>;
});

const examples = [
  {month:"October", income:82000, parts:[17800,10200,6600,4000], weeks:[[38000,4000,26000,14000,0],[11500,8200,9000,6400,3500]]},
  {month:"November", income:95000, parts:[19200,10800,7200,4800], weeks:[[32000,12000,25000,8000,18000],[10500,8500,12000,4500,6500]]}
];
const colors = ["var(--sample-blue)", "var(--sample-mint)", "var(--sample-amber)", "var(--sample-purple)"];
const labels = ["Housing","Food","Travel","Other"];
const tabs = [["Overview",LayoutGrid],["Tracker",ArrowRightLeft],["Budget plan",Wallet],["Groups",UsersRound]];
const format = n => "₹"+n.toLocaleString("en-IN");
function line(values, w, h, max) {
  const step=w/(values.length-1);
  const y=i=>h-values[i]*h/max;
  return values.reduce((d,_,i)=> !i ? "M0 "+y(0) : d+" C"+(i-.55)*step+" "+y(i-1)+" "+(i-.45)*step+" "+y(i)+" "+i*step+" "+y(i),"");
}
function SampleCash({weeks}) {
  const [week, setWeek] = useState(null);
  return <div className="bp-sbox bp-scash">
    <div className="bp-shead"><strong>Cash flow</strong><small>{week===null ? "Weekly" : "Week "+(week+1)}</small></div>
    <div className="bp-skeys">{["Income","Spending"].map((n,i)=><span key={n}><i style={{background:colors[i]}}/>{n}{week!==null && "  "+format(weeks[i][week])}</span>)}</div>
    <div className="bp-graph">
      <div className="bp-axis">{["₹40k","₹30k","₹20k","₹10k","₹0"].map(s=><span key={s}>{s}</span>)}</div>
      <div className="bp-plot">
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
          {[0,30,60,90,120].map(y=><path key={y} d={"M0 "+y+" H400"} stroke="var(--sample-grid)" strokeDasharray="3 4" />)}
          {weeks.map((a,i)=>{
            const curve = line(a,400,120,40000);
            return <g key={i}>
              <defs><linearGradient id={"fill"+i} x1="0" x2="0" y1="0" y2="1">
                <stop stopColor={colors[i]} stopOpacity=".38"/><stop offset="1" stopColor={colors[i]} stopOpacity=".01"/>
              </linearGradient></defs>
              <path d={curve+" V120 H0 Z"} fill={"url(#fill"+i+")"}/>
              <path d={curve} stroke={colors[i]} vectorEffect="non-scaling-stroke" strokeWidth="2.5" fill="none"/>
              {week!==null && <circle r="4" cx={100*week} cy={120-120*a[week]/40000} fill={colors[i]} stroke="#fff"/>}
            </g>;
          })}
        </svg>
        {weeks[0].map((n,i)=><button key={i} type="button" style={{left:(25*i)+"%"}}
          aria-label={"W"+(i+1)+" · Week "+(i+1)+", income "+format(n)+", spending "+format(weeks[1][i])}
          aria-pressed={i===week} onClick={()=>setWeek(i===week?null:i)}><span>W{i+1}</span></button>)}
      </div>
    </div>
  </div>;
}
function SampleDonut({parts,spent}) {
  const [item, setItem]=useState(null);
  let stop = 0;
  const segments=parts.map((value,i)=>{
    const start=stop;
    stop+=value/spent*100;
    return {start, size:stop-start-.7};
  });
  return <div className="bp-sbox bp-sdonut"><strong>Spending by category</strong>
    <div className="bp-ringrow">
      <div className="bp-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {segments.map(({start,size},i)=><circle key={i} cx="50" cy="50" r="43" stroke={colors[i]} fill="none"
            strokeWidth={item===i?14:11} pathLength="100" strokeDasharray={size+" "+(100-size)}
            strokeDashoffset={-start} transform="rotate(-90 50 50)" onClick={()=>setItem(i===item?null:i)}>
            <title>{labels[i]+" · "+format(parts[i])}</title></circle>)}
        </svg>
        <div aria-live="polite"><small>{item===null?"Spent":labels[item]}</small><b>{format(item===null?spent:parts[item])}</b></div>
      </div>
      <div className="bp-skeys">{labels.map((label,i)=><button type="button" key={label} aria-pressed={item===i} onClick={()=>setItem(item===i?null:i)}>
        <i style={{background:colors[i]}}/>{label}<b>{Math.round(parts[i]/spent*100)}%</b></button>)}</div>
    </div>
  </div>;
}

function Sample() {
  const [tab,setTab]=useState(0);
  const [month,setMonth]=useState(1);
  const {income,parts,weeks}=examples[month], spent=parts.reduce((a,b)=>a+b,0);
  const entries = [
    ["Rent","Housing",parts[0]],["Groceries","Food",parts[1]-2400],["Train tickets","Travel",parts[2]],
    ["Utilities","Other",parts[3]],["Dining out","Food",2400]
  ];
  const groups=[["Weekend trip","4 people",month?12400:8100],["Flatmates","3 people",month?21800:18700],["Dinner club","6 people",month?4650:3200]];
  const limits=[25000,14000,9000,6000];
  return <section id="preview" className="bp-demo" aria-label="Interactive dashboard with sample data">
    <div className="bp-console">
      <div className="bp-side">
        <div className="bp-sbrand"><img src={brand.logo||asset("panda-mark.webp")} width="28" height="28" alt=""/>{brand.name||"Budget-Panda"}</div>
        <span>Sample workspace</span>
        <div className="bp-stabs" role="group" aria-label="Preview section">
          <Glide active={tab}/>
          {tabs.map(([title,Icon],i)=><button type="button" key={title} aria-pressed={tab===i} onClick={()=>setTab(i)}><Icon size={16}/>{title}</button>)}
        </div>
        <div className="bp-demo-flag"><i/>Sample data</div>
      </div>
      <div className="bp-sbody">
        <div className="bp-sbar">
          <strong><span className="bp-sample-tiny">Sample data</span>{["Financial overview","Expense tracker","Budget plan","Groups"][tab]}</strong>
          <div className="bp-sdate">
            <button type="button" aria-label="Earlier sample month" disabled={month===0} onClick={()=>setMonth(0)}><ChevronLeft size={15}/></button>
            <CalendarDays size={14}/><span aria-live="polite">{examples[month].month}</span>
            <button type="button" aria-label="Later sample month" disabled={month===1} onClick={()=>setMonth(1)}><ChevronRight size={15}/></button>
          </div>
        </div>
        <div key={tab+"-"+month} className="bp-sview">
          {tab===0?<><div className="bp-smetrics">
            <div className="bp-sbox bp-sbalance"><Lumen/><span><Wallet size={16}/>Household balance</span>
              <b>{format(income-spent)}</b><small>After expenses</small>
            </div>
            {["Income","Spending"].map((n,i)=><div className="bp-sbox" key={n}>
              <span>{i?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>}{n}</span>
              <b>{format(i?spent:income)}</b>
              <svg className="bp-mini" viewBox="0 0 160 28" preserveAspectRatio="none" aria-hidden="true">
                <path d={line(weeks[i],160,28,Math.max(...weeks[i])*1.1)} stroke={colors[i]} strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke"/>
              </svg>
            </div>)}
          </div>
          <div className="bp-scharts"><SampleCash weeks={weeks}/><SampleDonut parts={parts} spent={spent}/></div></>:
          <div className="bp-sbox bp-slist">
            <div className="bp-shead"><strong>{["","Recorded spending","Planned vs. spent","Shared expenses"][tab]}</strong>
              <small>{tab===3?"Group total":format(spent)+" spent"}</small></div>
            {tab===2?labels.map((l,i)=><div key={l}><b>{l}</b>
              <div className="bp-gauge"><div style={{background:colors[i],width:(100*parts[i]/limits[i])+"%"}}/></div>
              <span>{format(parts[i])} of {format(limits[i])}</span></div>):
            (tab===1?entries:groups).map(([name,detail,value],i)=><div key={name}><b><i style={{background:colors[i%4]}}/>{name}</b><small>{detail}</small><span>{format(value)}</span></div>)}
          </div>}
        </div>
      </div>
    </div>
    <div className="bp-preview-label"><i/>Interactive preview · Sample data</div>
  </section>;
}

const questions=[
  ["Can I get started without an account?", "Yes. Choose Start budgeting to save your budget in this browser. If you clear site data, switch browsers or lose the device, those entries won’t follow you. Export a backup from Reports & data."],
  ["How do I share a budget with my family?", "Choose Family sign-in on a connected site to create or join a household. If you already have a browser budget, use CSV export and import to move the entries you want to share."],
  ["Can I split a trip without sharing my household budget?", "Yes. Create a group for the trip and add the people who will share costs. Invited guests use the group sign-in to access their assigned group. You can also keep a group on one device."],
  ["Can I change just one month of a recurring budget?", "Yes. Edit the entry and choose whether to change just that month or apply the new amount from that month onward."],
];
const paths=[
  ["Use this browser","Keep your budget on this device. No account needed.","?workspace=device",HardDrive],
  ["Family workspace","Manage a shared household across devices.","?workspace=online",Cloud],
  ["Group guest sign-in","Open a trip or group you’ve been invited to.","?area=guest",UsersRound]
];
export default function Welcome() {
  const [open,setOpen]=useState(false);
  const trigger=useRef(null), navigation=useRef(null);
  useEffect(()=>{
    if(open) navigation.current?.querySelector("a")?.focus({preventScroll:true});
  },[open]);
  return <div className="bp-welcome" id="overview">
    <header className="bp-header" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}} onKeyDown={e=>{if(e.key==="Escape"){setOpen(false);trigger.current?.focus();}}}>
      <Brand/>
      <nav ref={navigation} aria-label="Page" id="bp-pagenav" className={open?"is-open":""} onClick={()=>setOpen(false)}>
        <a href="#preview">Overview</a><a href="#workspaces">Workspaces</a><a href="#faq">FAQ</a>
      </nav>
      <div className="bp-topactions">
        <a className="bp-sign" href="?workspace=online">Family sign-in <ArrowUpRight size={16}/></a>
        <button type="button" ref={trigger} className="bp-burger" aria-label="Page menu" aria-expanded={open} aria-controls="bp-pagenav" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      </div>
    </header>
    <main className="bp-main">
      <div className="bp-hero">
        <div className="bp-intro">
          {document.documentElement.dataset.theme!=="glacier"&&<Horizon/>}
          <div aria-hidden="true" className="bp-aurora"><div/><div/><div/></div>
          <h1>Your money,<br/><span>in perfect focus.</span></h1>
          <p>Plan your budget, track spending and split shared expenses<br className="bp-break"/> with family and friends.</p>
          <div className="bp-actions">
            <a href="?workspace=device" className="bp-cta" title="Open a budget in this browser without an account">Start budgeting <ArrowRight size={19}/></a>
            {brand.guests!==false&&<a href="?area=guest" className="bp-secondary"><UsersRound size={18}/> Join a group</a>}
          </div>
        </div>
        <Sample/>
      </div>
      <section id="workspaces" className="bp-workspaces">
        <h2>Choose your workspace</h2>
        <div>{paths.filter(([,,href])=>!href.includes("guest")||brand.guests!==false).map(([title,subtitle,href,Icon])=><a href={href} key={title}>
          <span><Icon size={23}/></span><ArrowUpRight size={20}/><strong>{title}</strong><p>{subtitle}</p>
        </a>)}</div>
        {enabled("groups")&&<a className="bp-local-link" href="?area=groups"><Plane size={17}/> Open groups on this device <ArrowRight size={16}/></a>}
      </section>
      <section id="faq" className="bp-faq">
        <h2>Common questions</h2>
        <div>{questions.map(([q,a])=><details key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div>
      </section>
    </main>
    <footer className="bp-footer"><Brand/><a href="#overview">Back to top ↑</a></footer>
  </div>;
}
