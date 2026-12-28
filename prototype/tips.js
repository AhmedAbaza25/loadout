/* Tips and guides on a game's page: the best rated guides that players wrote on Steam, and where to go for a fix or a question.
   Load before app.js, which calls TIPS once with the parts it shares. Only the name, the writer and a link are shown. A guide opens at its own page, in a window of the app. */
const TIPS = X => {
const { key, pic, esc, ic, seg, render } = X;
const TOPIC = { top: ['Best rated', ''], walk: ['Walkthroughs', 'Walkthroughs'], ach: ['Achievements', 'Achievements'], secret: ['Secrets', 'Secrets'] };
let pick = { id: '', t: 'top' };
const stars = n => n ? `<span class="tst" role="img" aria-label="${n} of 5 stars">${'<i></i>'.repeat(n)}${'<i class="o"></i>'.repeat(5 - n)}</span>` : '';
/* samples for the browser. The app asks HOST */
const demo = (g, t) => (t == 'ach' ? ['Every achievement, in the best order', 'The hard ones, step by step'] : t == 'walk' ? ['Full walkthrough with maps', 'Every quest, in order'] : t == 'secret' ? ['Every secret and where it hides'] : ['What I wish I knew before I started', 'Full walkthrough with maps', 'Every achievement, in the best order', 'Interactive map']).map((n, i) => ({ t: n, by: 'a sample', n: 5 - (i > 2), u: '', img: '' }));
function block(g) {
  if (g.tool) return ''; const app = /^s\d+$/.test(key(g)) ? key(g).slice(1) : '', t = pick.id == g.id ? pick.t : 'top', l = HOST ? app ? HOST.guides(app, TOPIC[t][1]) : [] : demo(g, t), q = encodeURIComponent(g.t);
  const at = (h, i, n, d) => `<a class="btn" href="${h}" target="_blank" rel="noopener" title="${d}" data-in="${n}">${ic(i)}${n}</a>`;
  const hub = `https://steamcommunity.com/app/${app}`;
  return `<section class="block tips"><div class="head"><h2>Tips and guides</h2>${app || !HOST ? seg('tipk', Object.fromEntries(Object.entries(TOPIC).map(([k, [n]]) => [k, n])), t, 'Kind of guide', ` data-g="${esc(g.id)}"`) : ''}</div>
 ${l == null ? '<div class="tipl" aria-busy="true"><span class="tipw"></span><span class="tipw"></span></div>' : l.length ? `<div class="tipl">${l.slice(0, 4).map(x => { const inn = `<span class="tim">${pic(g)}${x.img ? `<i style="background-image:url('${esc(x.img)}')"></i>` : ''}</span><span><strong dir="auto">${esc(x.t)}</strong><small>${stars(x.n)}<bdi>by ${esc(x.by || 'a player')}</bdi></small></span>`; return x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener" data-in="${esc(x.t)}">${inn}</a>` : `<div>${inn}</div>` }).join('')}</div>` : `<p class="sub">${!app ? 'Steam does not have this game, so there are no guides to list. These places may help.' : l.err ? 'Steam did not answer. Try again in a while.' : 'No guide of this kind yet.'}</p>`}
 <div class="row">${app ? at(`${hub}/guides/?browsefilter=toprated`, 'list', 'All guides', 'Every guide on Steam') : ''}${at(app ? `https://www.pcgamingwiki.com/api/appid.php?appid=${app}` : `https://www.pcgamingwiki.com/w/index.php?search=${q}`, 'wrench', 'Fix a problem', 'PCGamingWiki: crashes, settings, controllers')}${app ? at(`${hub}/discussions/`, 'chat', 'Ask players', 'The discussions on Steam') : ''}</div></section>`;
}
/* the best rated guide, for whoever comes back to a game. Nothing while Steam is still being asked */
const first = g => { const app = /^s\d+$/.test(key(g)) ? key(g).slice(1) : ''; return g.tool ? null : (HOST ? app ? HOST.guides(app, '') || [] : [] : demo(g, 'top'))[0] || null };
return { block, first, has: g => !g.tool, A: { tipk(d) { pick = { id: d.g, t: d.id }; render(1) } } };
};
