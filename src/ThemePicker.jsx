import {HoldSetting} from "./EntryAction";
import {brand} from "./platform";
import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Palette, Moon, Sun } from "lucide-react";

const themes = ["Glacier","Obsidian","Pearl","Emerald","Graphite","Aurora","Eclipse", "Cobalt", "Violet", "Forest", "Midnight", "Ocean", "Copper"];
const key = "hearth.appearance";

export function initializeTheme() {
  let saved;
  const root=document.documentElement;
  try {
    saved = localStorage.getItem(key)||brand.theme;
    root.dataset.density=localStorage.getItem("bp.density")==="compact"?"compact":"roomy";
    const accent=localStorage.getItem("bp.accent");
    root.dataset.accent=["iris","jade","blue","berry"].includes(accent)?accent:"auto";
  } catch {
    // In restricted storage, appearance changes still apply to this page.
  }
  const theme = saved==="system"?"System":themes.find((name) => name.toLowerCase() === saved) || "Glacier";
  setPalette(theme);
  return theme;
}

let paletteTimer;
function changingPalette() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;
  root.dataset.paletteChange = "";
  clearTimeout(paletteTimer);
  paletteTimer = setTimeout(() => { delete root.dataset.paletteChange; }, 260);
}
function setPalette(theme) {
 const id=theme==="System"?(matchMedia("(prefers-color-scheme: dark)").matches?"obsidian":"pearl"):theme.toLowerCase();
 const current=document.documentElement.dataset.theme;
 if(current && current!==id) changingPalette();
 document.documentElement.dataset.theme=id;
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta) meta.content=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
}
export default function ThemePicker({inline=false,shortcut=false}) {
  const [theme, setTheme] = useState(initializeTheme);
  const [density,setDensity]=useState(document.documentElement.dataset.density);
  const [accent,setAccent]=useState(document.documentElement.dataset.accent);
  function preference(k,v){
    if(k==="accent") changingPalette();
    document.documentElement.dataset[k]=v;try{localStorage.setItem("bp."+k,v)}catch{}
    window.dispatchEvent(new CustomEvent("bp-appearance",{detail:{[k]:v}}));}
  useEffect(()=>{
    const m=matchMedia("(prefers-color-scheme: dark)");
    function update(){if(theme==="System")setPalette(theme)}
    m.addEventListener?.("change",update);return ()=>m.removeEventListener?.("change",update);
  },[theme]);
  const [open, setOpen] = useState(false);
  const wrapper = useRef(null);
  const trigger = useRef(null);
  const selected = useRef(null);

  useEffect(() => {
    const sync = (event) => {
      if (event.type==="bp-appearance"){
        const {theme,density,accent}=event.detail;
        if(theme)setTheme(theme);
        if(density)setDensity(density);
        if(accent)setAccent(accent);
      }else if([key,"bp.density","bp.accent",null].includes(event.key)){
        setTheme(initializeTheme());
        setDensity(document.documentElement.dataset.density);
        setAccent(document.documentElement.dataset.accent);
      }
    };
    window.addEventListener("storage", sync);
    window.addEventListener("bp-appearance",sync);
    return () => {window.removeEventListener("storage", sync);window.removeEventListener("bp-appearance",sync)};
  }, []);

  useEffect(() => {
    if (!open) return;
    selected.current?.focus();
    const dismiss = (event) => {
      if (!wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  function choose(name) {
    const value = name.toLowerCase();
    setPalette(name);
    setTheme(name);
    window.dispatchEvent(new CustomEvent("bp-appearance",{detail:{theme:name}}));
    try { localStorage.setItem(key, value); } catch { /* Keep this session's choice. */ }
    setOpen(false);
    trigger.current?.focus();
  }

  const extras=(
        <div className="v-extras">
          <label>Accent<select value={accent||"auto"} onChange={e=>{setAccent(e.target.value);preference("accent",e.target.value)}}>
           {["auto","iris","jade","blue","berry"].map(v=><option key={v} value={v}>{v==="auto"?"Theme":v[0].toUpperCase()+v.slice(1)}</option>)}
          </select></label>
          <label>Spacing<select value={density||"roomy"} onChange={e=>{setDensity(e.target.value);preference("density",e.target.value)}}>
           <option value="roomy">Comfortable</option><option value="compact">Compact</option></select></label>
        </div>
  );
  const last=useRef({});
  if(shortcut) {
    const dark=getComputedStyle(document.documentElement).colorScheme==="dark";
    const Icon=dark?Sun:Moon;
    return <button className="btn mp-mode" type="button" aria-label={dark?"Switch to light mode":"Switch to dark mode"} onClick={()=>{
      last.current[dark?"dark":"light"]=theme;
      choose(last.current[dark?"light":"dark"]||(dark?"Glacier":"Obsidian"));
    }}><Icon size={17}/><span>{dark?"Light":"Dark"}</span></button>
  }
  if(inline)return <section className="panel bp-section bp-look">
    <h2><Palette size={20}/>Appearance</h2>
    <div className="bp-palette-label">Color theme <strong>{theme}</strong></div>
    <div className="bp-palettes" role="group" aria-label="Theme swatches">
      {[...themes,"System"].map(name=><button type="button" key={name} className="bp-swatch" title={name}
        aria-label={"Use "+name+" theme"} aria-pressed={name===theme} onClick={()=>choose(name)}>
        <span className={"theme-swatch swatch-"+name.toLowerCase()}/>
        {theme===name&&<Check size={14} aria-hidden="true"/>}
      </button>)}
    </div>
    {extras}
    <HoldSetting/>
    <small className="bp-guidance">Appearance changes apply immediately on this device.</small>
  </section>;
  return (
    <div className="theme-picker" ref={wrapper} onKeyDown={(event) => {
      if (open && event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button type="button" className="theme-trigger" ref={trigger}
        aria-expanded={open} aria-label={`Appearance, ${theme} theme`}
        title={`Appearance · ${theme}`} onClick={() => setOpen(!open)}>
        <Palette size={17} aria-hidden="true"/>
        <span>Appearance</span><ChevronDown size={13} aria-hidden="true"/>
      </button>
      {open && <div className="theme-popover" role="group" aria-label="Choose color theme">
        <div className="theme-heading">Color theme</div>
        <div className="v-theme-options">{["System", ...themes].map((name) => <button type="button" key={name}
          ref={name === theme ? selected : null} className="theme-option"
          aria-pressed={name === theme} onClick={() => choose(name)}>
          <span aria-hidden="true" className={"theme-swatch swatch-" + name.toLowerCase()}/>
          {name}{name === theme && <Check size={16} aria-hidden="true"/>}
        </button>)}</div>
        {extras}
      </div>}
    </div>
  );
}
