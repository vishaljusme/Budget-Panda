import {brand} from "./platform";
import Lumen from "./Lumen";
import React from "react";
import { asset } from "./data";
import "./AccessCover.css";

export default function AccessCover() {
  return (
    <aside className="access-cover">
      <a className="access-brand" href="?workspace=choose" aria-label="Budget-Panda workspaces">
        <img src={brand.logo||asset("panda-mark.webp")} alt="" width="38" height="38" />
        <b>{brand.name||"Budget-Panda"}</b>
      </a>
      <div className="access-intro">
        <div className="access-title">Your family<br />workspace.</div>
        <p>Plan your family budget and split shared expenses.</p>
      </div>
      <a className="cover-groups" href="?area=groups">Open groups on this device</a>
      <div className="engraving" aria-hidden="true"><Lumen/></div>
    </aside>
  );
}
