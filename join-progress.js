(() => {
  "use strict";
  const channel = document.currentScript.dataset.channel;
  const endpoint = "https://script.google.com/macros/s/AKfycbyvpQRxRpMRfpaQHtBar77dViCqPl-hdFW-2yMdozhN8RHtwcrFiNEM9cvEbny4x9q0/exec";
  const historyKey = "tfg.join.views.v1";
  const pendingKey = "tfg.join.pending.v1." + channel;
  const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    n => n.toString(16).padStart(2,"0")).join("");
  let view, opened, active = false, lastReport = 0, finished = false;
  const jstDay = t => Math.floor((t+32400000)/86400000);
  function client() {
    const ua = navigator.userAgent || "";
    const device = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints>1) ? "iPad" :
      /iPod/.test(ua) ? "iPod" : /Android/.test(ua) ? (/Mobile/i.test(ua) ? "Androidスマートフォン" : "Androidタブレット") :
      /Windows/.test(ua) ? "Windows PC" : /Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" :
      /Linux/.test(ua) ? "Linux" : "";
    const browser = /\bLine\//i.test(ua) ? "LINE内ブラウザ" : /Instagram/i.test(ua) ? "Instagram内ブラウザ" :
      /FBAN|FBAV/.test(ua) ? "Facebook内ブラウザ" : /; wv\)/.test(ua) ? "Androidアプリ内ブラウザ" :
      /Edg(A|iOS)?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" :
      /FxiOS|Firefox/.test(ua) ? "Firefox" : /OPR\//.test(ua) ? "Opera" : /CriOS|Chrome/.test(ua) ? "Chrome" :
      /Version\/.*Safari/.test(ua) ? "Safari" : /AppleWebKit/.test(ua) ? "WebKit" : "";
    return {device,browser};
  }
  let resolveView;
  function lookup(v) {
    let done = false;
    const finish = reason => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (view !== v) return;
      resolveView = null;
      v.lookup = reason;
      send("view");
    };
    const timer = setTimeout(()=>finish("timeout"),3000);
    resolveView = () => finish("early");
    // Only the caller's network is looked up. No URL parameters, form data or IDs.
    try {
      fetch("https://free.freeipapi.com/api/v1/json", {
        credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",redirect:"error"
      }).then(r=>r.ok ? r.json() : null).then(d=>{
        if (done) return;
        if (!d || !d.ipAddress) return finish("empty");
        v.network = {ip:d.ipAddress,region:d.regionName,city:d.cityName,country:d.countryCode,
          isp:d.asnOrganization,asn:String(d.asn || "")};
        finish("ok");
      }).catch(()=>finish("error"));
    } catch (_) { finish("error"); }
  }
  function send(stage) {
    if (!view || finished) return;
    if (stage !== "view" && resolveView) resolveView();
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
    view = {channel,viewId,journey:viewId,views:0,previous:0,opened,...client()};
    try {
      const old = JSON.parse(localStorage.getItem(historyKey) || "null");
      const ok = old && Number.isSafeInteger(old.views) && old.views > 0 && Number.isSafeInteger(old.at);
      const views = ok ? old.views+1 : 1;
      const same = ok && jstDay(old.at) === jstDay(opened);
      const first = !ok ? opened : old.first || (old.views === 1 ? old.at : 0);
      const today = same ? (old.today || 1)+1 : 1;
      const lowerBound = Boolean(same && (old.lowerBound || (!old.today && old.views > 1)));
      localStorage.setItem(historyKey,JSON.stringify({views,at:opened,first,today,lowerBound}));
      Object.assign(view,{first,today,lowerBound});
      view.views = views;
      view.previous = ok ? old.at : 0;
    } catch (_) {}
    try {
      const p = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
      if (p && /^[a-f0-9]{32}$/.test(p.id) && opened-p.time >= 0 && opened-p.time < 1800000) {
        view.journey = p.id;
      }
    } catch (_) {}
    lookup(view);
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
    if (resolveView) resolveView();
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
