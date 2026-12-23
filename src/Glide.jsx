import React, { useLayoutEffect, useRef } from "react";

const place = (x, y, sx = 1, sy = 1) => `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;

// Keep hit areas and focus stationary. Repeated navigation continues from the
// visible selection, including when the previous animation is still running.
export default function Glide({ active }) {
  const ref = useRef(null), prior = useRef(null), flight = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current, rail = node.parentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const cancel = () => {
      flight.current?.cancel();
      flight.current = null;
    };
    function size() {
      const button = rail.querySelector(':scope > button[aria-current="page"],:scope > button[aria-pressed="true"]');
      if (!button || !button.offsetWidth) {
        cancel();
        node.hidden = true;
        prior.current = null;
        return;
      }
      const x = button.offsetLeft, y = button.offsetTop;
      const w = button.offsetWidth, h = button.offsetHeight;
      const last = prior.current;
      if (last?.active === active && last.x === x && last.y === y && last.w === w && last.h === h) return;
      let from = last;
      if (flight.current?.playState === "running" && last?.active !== active) {
        const box = node.getBoundingClientRect(), parent = rail.getBoundingClientRect();
        from = { x: box.left - parent.left - rail.clientLeft + rail.scrollLeft,
          y: box.top - parent.top - rail.clientTop + rail.scrollTop, w: box.width, h: box.height };
      }
      cancel();
      prior.current = { x, y, w, h, active };
      node.hidden = false;
      const end = place(x, y);
      Object.assign(node.style, { width: w + "px", height: h + "px", transform: end });
      if (!from || last?.active === active || !node.animate || reduced.matches) return;
      const dx = x - from.x, dy = y - from.y;
      const pull = Math.min(.19, Math.abs(dx) / 650), rise = Math.min(.16, Math.abs(dy) / 600);
      flight.current = node.animate([
        { transform: place(from.x, from.y, from.w / w, from.h / h) },
        { transform: place(from.x + dx * .6 - pull * w / 2, from.y + dy * .6 - rise * h / 2, 1 + pull, 1 + rise), offset: .43 },
        { transform: place(x + dx * .012, y + dy * .012, .988, .988), offset: .81 },
        { transform: end },
      ], { duration: 370, easing: "cubic-bezier(.32,.03,.12,1)" });
    }
    size();
    const observer = new ResizeObserver(size);
    observer.observe(rail);
    for (const button of rail.querySelectorAll(":scope > button")) observer.observe(button);
    reduced.addEventListener("change", cancel);
    window.addEventListener("bp-appearance", size);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", cancel);
      window.removeEventListener("bp-appearance", size);
    };
  }, [active]);
  return <span aria-hidden="true" className="bp-glide" ref={ref} />;
}
