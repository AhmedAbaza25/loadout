/* The widget's window. It draws what the main window sends, and sends back what was pressed. */
(() => {
  const { core, event } = window.__TAURI__, run = core.invoke, tell = (what, id = '') => run('widget_do', { what, id }).catch(() => {});
  let lock = 0, last = '';
  function draw(d) {
    if (!d?.games) return; lock = d.lock; document.body.innerHTML = WIDGET(d);
    const r = document.querySelector('.wg').getBoundingClientRect(), s = Math.ceil(r.width) + ',' + Math.ceil(r.height); if (s != last) { last = s; const [width, height] = s.split(',').map(Number); run('widget_size', { width, height }) }
  }
  document.addEventListener('error', e => { const i = e.target; if (i.nodeName != 'IMG') return; const [a, ...b] = (i.dataset.alt || '').split('|'); if (a) { i.dataset.alt = b.join('|'); i.src = a } else i.remove() }, true);
  /* a press opens the game, and a press that moves carries the whole widget */
  let from = null, moved = 0;
  addEventListener('pointerdown', e => { if (!e.button) { from = [e.screenX, e.screenY]; moved = 0 } });
  addEventListener('pointermove', e => { if (from && !lock && Math.hypot(e.screenX - from[0], e.screenY - from[1]) > 5) { from = null; moved = 1; tell('drag') } });
  addEventListener('pointerup', () => from = null);
  addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b && !moved) tell(b.dataset.w, b.dataset.id); moved = 0 });
  addEventListener('contextmenu', e => { e.preventDefault(); from = null; tell('menu', e.target.closest('[data-id]')?.dataset.id || '') });
  event.listen('widget', e => draw(e.payload)).then(() => run('widget_get')).then(draw);
})();
