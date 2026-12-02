(function () {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const safe = (u) => (/^https?:\/\//.test(u) ? u : '#');
  const $ = (id) => document.getElementById(id);
  const pic = (s) => s.image
    ? '<div class="pic"><img src="' + esc(safe(s.image)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>'
    : '';
  const link = (s, cls) => '<a href="' + esc(safe(s.link)) + '" target="_blank" rel="noopener"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(s.title) + '</a>';

  const quick = (items) => '<ul class="list">' + items.map((s) =>
    '<li><div class="meta">' + esc(s.source) + ' / ' + fmt(s.date) + '</div>' + link(s) + '</li>').join('') + '</ul>';

  fetch('data/stories.json', { cache: 'no-cache' }).then((r) => r.json()).then((data) => {
    const stories = data.stories || [];
    const by = (b) => stories.filter((s) => s.beat === b);

    // Ticker
    const t = $('ticker');
    if (t && stories.length) {
      t.innerHTML = '<span class="ticker-track">' + stories.slice(0, 14).map((s) =>
        '<a href="' + esc(safe(s.link)) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>').join('') + '</span>';
    }

    // Hero and Mike's stories
    const mike = by('mike');
    const hero = $('hero');
    if (hero) {
      if (!mike.length) {
        hero.innerHTML = '<p class="empty">Stories load each morning. Check back soon.</p>';
      } else {
        const h = mike.find((s) => s.image) || mike[0];
        hero.innerHTML = '<article class="hero">' + pic(h) +
          '<div class="meta" style="margin-top:10px">' + esc(h.source) + ' / ' + fmt(h.date) + '</div>' +
          '<h2>' + link(h) + '</h2>' + (h.excerpt ? '<p>' + esc(h.excerpt) + '</p>' : '') + '</article>';
        const rest = mike.filter((s) => s !== h).slice(0, 6);
        const g = $('mike-grid');
        if (g) g.innerHTML = rest.map((s) =>
          '<article class="card">' + pic(s) + '<div class="body"><div class="meta">' + fmt(s.date) + '</div><h3>' + link(s) + '</h3>' +
          (s.excerpt ? '<p>' + esc(s.excerpt) + '</p>' : '') + '</div></article>').join('');
      }
    }

    // Right column lists
    [['giants-list', 'giants'], ['fordham-list', 'fordham']].forEach(([id, beat]) => {
      const el = $(id);
      if (!el) return;
      const items = by(beat).slice(0, 5);
      el.innerHTML = items.length ? quick(items) : '<p class="empty">Loading soon.</p>';
    });

    // Video
    const take = $('daily-take');
    if (take) {
      const v = (data.videos || [])[0];
      take.innerHTML = v && v.id
        ? '<div class="video"><iframe src="https://www.youtube.com/embed/' + esc(v.id) + '" title="' + esc(v.title) +
          '" allowfullscreen loading="lazy"></iframe></div><div class="meta">' + fmt(v.date) + '</div><div>' + esc(v.title) + '</div>'
        : '<p class="empty">New video coming soon.</p>';
    }

    // Archive page
    const arch = $('archive');
    if (arch) {
      const beat = new URLSearchParams(location.search).get('beat') || 'all';
      document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.beat === beat));
      const items = beat === 'all' ? stories : by(beat);
      let day = '', html = '';
      items.forEach((s) => {
        const d = fmt(s.date);
        if (d !== day) { if (day) html += '</ul>'; html += '<h3 class="day">' + d + '</h3><ul class="list">'; day = d; }
        html += '<li><div class="meta">' + esc(s.source) + '</div>' + link(s) + '</li>';
      });
      arch.innerHTML = html ? html + '</ul>' : '<p class="empty">Nothing here yet.</p>';
    }

    const stamp = $('updated');
    if (stamp && data.updatedAt) stamp.textContent = 'Updated ' + fmt(data.updatedAt);
  }).catch(() => {});

  // Social and contact boxes come from config.json
  fetch('config.json', { cache: 'no-cache' }).then((r) => r.json()).then((c) => {
    const soc = Object.entries(c.social || {}).filter(([, u]) => /^https?:\/\//.test(u));
    const s = $('follow-box');
    if (s && soc.length) {
      s.style.display = '';
      s.querySelector('.links').innerHTML = soc.map(([n, u]) =>
        '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(n) + '</a>').join('');
    }
    const ct = $('contact-box');
    if (ct && c.contactEmail) {
      ct.style.display = '';
      ct.querySelector('.links').innerHTML = '<a href="mailto:' + esc(c.contactEmail) + '">' + esc(c.contactEmail) + '</a>';
    }
  }).catch(() => {});
})();
