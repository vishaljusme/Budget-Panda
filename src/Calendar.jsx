import React, {useEffect, useId, useRef, useState} from "react";
import {CalendarDays, ChevronDown, ChevronLeft, ChevronRight} from "lucide-react";
import {monthLabel, monthEnd, today} from "./data";
import "./Calendar.css";

const dateLabel = new Intl.DateTimeFormat("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
const monthShort = new Intl.DateTimeFormat("en-IN",{month:"short"});
const weekdays = ["Mo","Tu","We","Th","Fr","Sa","Su"];

function useCalendar() {
  const [open,setOpen]=useState(false);
  const container=useRef(null), trigger=useRef(null), id=useId();
  function close() {setOpen(false);trigger.current?.focus();}
  useEffect(()=>{
    if(!open)return;
    function outside(event){ if(!container.current?.contains(event.target))setOpen(false); }
    function escape(event){if(event.key==="Escape"){event.preventDefault();event.stopPropagation();setOpen(false);trigger.current?.focus();}}
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape,true);
    return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);document.removeEventListener("keydown",escape,true);};
  },[open]);
  return {open,setOpen,close,container,trigger,id};
}

export function Month({month,change}) {
  const cal=useCalendar(), [year,setYear]=useState(Number(month.slice(0,4)));
  const thisMonth=today().slice(0,7);
  function choose(value){change(value);cal.close();}
  return <div className="monthbox bp-calendar" ref={cal.container}>
    <button className="btn calendar-trigger" ref={cal.trigger} type="button" aria-expanded={cal.open} aria-controls={cal.open?cal.id:undefined}
      onClick={()=>{setYear(Number(month.slice(0,4)));cal.setOpen(!cal.open);}}>
      <CalendarDays size={17}/><span>{monthLabel(month)}</span><ChevronDown size={15}/>
    </button>
    {cal.open && <section id={cal.id} aria-label="Choose a budget month" className="calendar-sheet month-sheet">
      <header><button type="button" className="iconbtn" aria-label="Previous year" disabled={year<=1900} onClick={()=>setYear(year-1)}><ChevronLeft size={17}/></button>
        <strong aria-live="polite">{year}</strong>
        <button type="button" className="iconbtn" aria-label="Next year" disabled={year>=9999} onClick={()=>setYear(year+1)}><ChevronRight size={17}/></button></header>
      <div className="calendar-months">{Array.from({length:12},(_,i)=>{
        const value=year+"-"+String(i+1).padStart(2,"0");
        return <button key={value} type="button" aria-label={monthLabel(value)} aria-pressed={value===month} aria-current={value===thisMonth?"date":undefined}
          onClick={()=>choose(value)}>{monthShort.format(new Date(year,i,15))}</button>;
      })}</div>
      <footer><button type="button" onClick={()=>choose(thisMonth)}>This month</button></footer>
    </section>}
  </div>;
}

export function ExpenseDate({month,value,onChange,disabled=false}) {
  const cal=useCalendar(), last=Number(monthEnd(month).slice(-2)), first=(new Date(month+"-01T12:00:00").getDay()+6)%7;
  const current=today(), field=useId();
  const dayDate=day=>month+"-"+String(day).padStart(2,"0");
  function choose(day){onChange(dayDate(day));cal.close();}
  function move(event, day) {
    const offsets={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7,Home:1-day,End:last-day};
    if(!(event.key in offsets))return;
    event.preventDefault();
    const next=Math.min(last,Math.max(1,day+offsets[event.key]));
    cal.container.current?.querySelector('[data-day="'+next+'"]')?.focus();
  }
  return <div className="expense-date bp-calendar" ref={cal.container}>
    <span id={field}>Date</span>
    <button ref={cal.trigger} className="calendar-trigger" type="button" disabled={disabled} aria-labelledby={field+" "+cal.id+"-value"} aria-expanded={cal.open}
      aria-controls={cal.open?cal.id:undefined} onClick={()=>cal.setOpen(!cal.open)}>
      <CalendarDays size={16}/><span id={cal.id+"-value"}>{dateLabel.format(new Date(value+"T12:00:00"))}</span><ChevronDown size={14}/>
    </button>
    {cal.open && <section className="calendar-sheet day-sheet" id={cal.id} aria-label="Choose an expense date">
      <header><strong>{monthLabel(month)}</strong></header>
      <div className="calendar-days">
        {weekdays.map(d=><small key={d} aria-hidden="true">{d}</small>)}
        {Array.from({length:first},(_,i)=><span key={"gap"+i}/>)}
        {Array.from({length:last},(_,i)=>{const day=i+1, iso=dayDate(day);
          return <button type="button" key={day} data-day={day} aria-label={dateLabel.format(new Date(iso+"T12:00:00"))} aria-pressed={value===iso} aria-current={iso===current?"date":undefined}
            onKeyDown={e=>move(e,day)} onClick={()=>choose(day)}>{day}</button>;
        })}
      </div>
      {current.startsWith(month+"-")&&<footer><button type="button" onClick={()=>choose(Number(current.slice(-2)))}>Today</button></footer>}
    </section>}
  </div>;
}
