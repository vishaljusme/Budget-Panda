import React, {useId} from "react";

// Small contour illustration used by the balance and sign-in panels.
function Lumen() {
  const paint = useId().replace(/[^A-Za-z0-9]/g, "");
  return <svg className="bp-lumen" aria-hidden="true" viewBox="0 0 580 260" preserveAspectRatio="none">
    <defs>
      <linearGradient id={paint} x1="0" x2="1" y1=".8" y2=".2">
        <stop stopColor="currentColor" stopOpacity="0"/>
        <stop offset=".45" stopColor="currentColor" stopOpacity=".42"/>
        <stop offset="1" stopColor="currentColor"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke={"url(#" + paint + ")"} strokeWidth="0.8">
      {Array.from({length:32}, (_,i) =>
        <path key={i} d={"M-10 " + (220+i*3.5) + " C145 " + (330-i*5) + " 211 " + (27+i*7.8) +
          " 338 " + (115+i*3.2) + " S488 " + (268-i*6.5) + " 604 " + (-50+i*6.8)}/>)}
    </g>
  </svg>;
}

export default React.memo(Lumen);
