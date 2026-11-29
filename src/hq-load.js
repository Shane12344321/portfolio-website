/* ───────── The 3D room is for wide windows: its code (hq.js) is only fetched once there is room to show it ───────── */
(function loadRoom() {
  if (view.mobile) return addEventListener('resize', function grow() { if (!view.mobile) { removeEventListener('resize', grow); loadRoom(); } });
  const s = document.createElement('script');
  s.type = 'module'; s.src = '/hq.js?v=__HQV__';
  s.onerror = () => { HQ.failed = true; syncGfxBtn(); lightsUp(); };
  document.head.append(s);
})();
