(() => {
  "use strict";
  const channel = document.currentScript.dataset.channel;
  const endpoint = "https://script.google.com/macros/s/AKfycbyvpQRxRpMRfpaQHtBar77dViCqPl-hdFW-2yMdozhN8RHtwcrFiNEM9cvEbny4x9q0/exec";
  const historyKey = "tfg.join.views.v1";
  const pendingKey = "tfg.join.pending.v1." + channel;
  const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    n => n.toString(16).padStart(2,"0")).join("");
  let view, opened, active = false, lastReport = 0, finished = false;
  function send(stage) {
    if (!view || finished) return;
    try {
      fetch(endpoint, {
        method:"POST", mode:"no-cors", credentials:"omit", keepalive:true, referrerPolicy:"no-referrer",
        body:JSON.stringify({...view, action:"webJoinView", stage, elapsed:Math.max(0,Date.now()-opened)})
      }).catch(()=>{});
    } catch (_) {}
  }
  function keep() {
    try { sessionStorage.setItem(pendingKey, JSON.stringify({id:view.journey, time:Date.now()})); } catch (_) {}
  }
  function display() {
    if (view || document.visibilityState !== "visible" || document.prerendering) return;
    opened = Date.now();
    const viewId = randomId();
    view = {channel,viewId,journey:viewId,views:0,previous:0};
    try {
      const old = JSON.parse(localStorage.getItem(historyKey) || "null");
      const ok = old && Number.isSafeInteger(old.views) && old.views > 0 && Number.isSafeInteger(old.at);
      const views = ok ? old.views+1 : 1;
      localStorage.setItem(historyKey,JSON.stringify({views,at:opened}));
      view.views = views;
      view.previous = ok ? old.at : 0;
    } catch (_) {}
    try {
      const p = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
      if (p && /^[a-f0-9]{32}$/.test(p.id) && opened-p.time >= 0 && opened-p.time < 1800000) {
        view.journey = p.id;
      }
    } catch (_) {}
    send("view");
  }
  function edit(e) {
    if (!view || finished || !e.isTrusted || !e.target.matches("#step2 input:not([type=hidden]), #step2 select, #step2 textarea")) return;
    if (!active || Date.now()-lastReport >= 60000) {
      send(active ? "activity" : "start");
      lastReport = Date.now();
      active = true;
      keep();
    }
  }
  function flush() {
    if (!active || finished || Date.now()-lastReport < 2000) return;
    lastReport = Date.now();
    keep();
    send("activity");
  }
  document.addEventListener("input",edit,true);
  document.addEventListener("change",edit,true);
  document.addEventListener("visibilitychange",()=>document.hidden ? flush() : display());
  document.addEventListener("prerenderingchange",display);
  window.addEventListener("pagehide",flush);
  window.addEventListener("pageshow",e=>{
    if (e.persisted) {
      view = null;
      finished = active = false;
      lastReport = 0;
    }
    display();
  });
  // Only the existing internal registration copy gets this one-application reference.
  // The external checkout URL is never changed.
  window.tfgJoinRef = () => view && !finished ? view.journey : undefined;
  window.addEventListener("tfg-join-handoff",()=>{
    if (!view || finished) return;
    send("handoff");
    finished = true;
    try { sessionStorage.removeItem(pendingKey); } catch (_) {}
  });
  display();
})();
