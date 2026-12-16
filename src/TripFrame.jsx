import Lumen from "./Lumen";
import React from 'react';
import {Compass} from 'lucide-react';
import {asset} from './data';
import './Trips.css';

export default function TripFrame({guest=false,local=false,controls,children}){
  return <main className="travel-shell"><div className="travel-bar"><a href="?workspace=choose" className="travel-brand" aria-label="Budget-Panda workspaces"><img src={asset('panda-mark.webp')} alt=""/><b>Budget-Panda</b><span>Groups</span></a><div className="travel-controls">{controls}</div></div>
    <div className="travel-content"><header className="travel-heading"><div className="engraving" aria-hidden="true"><Lumen/></div><div className="travel-icon"><Compass size={30}/></div><div><p>{guest?'Guest workspace':local?'Saved in this browser':'Family workspace'}</p><h1>{guest?'Your shared expenses':'Group expenses'}</h1></div></header>{children}</div></main>;
}
