(function () {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const safe = (u) => (/^https?:\/\//.test(u) ? u : '#');

  fetch('data/stories.json', { cache: 'no-cache' })
    .then((r) => r.json())
    .then((data) => {
      const stories = data.stories || [];

      document.querySelectorAll('[data-beat]').forEach((el) => {
        const beat = el.dataset.beat;
        const limit = parseInt(el.dataset.limit || '9', 10);
        const items = stories.filter((s) => s.beat === beat).slice(0, limit);
        if (!items.length) {
          el.innerHTML = '<p class="empty">Stories load each morning. Check back soon.</p>';
          return;
        }
        el.innerHTML = items.map((s) =>
          '<article class="card ' + esc(beat) + '">' +
          '<div class="meta">' + esc(s.source) + ' / ' + fmt(s.date) + '</div>' +
          '<h3><a href="' + esc(safe(s.link)) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a></h3>' +
          (s.excerpt ? '<p>' + esc(s.excerpt) + '</p>' : '') +
          '</article>'
        ).join('');
      });

      const ticker = document.getElementById('ticker');
      if (ticker) {
        const top = stories.slice(0, 12);
        if (top.length) {
          ticker.innerHTML = '<span class="ticker-track">' + top.map((s) =>
            '<a href="' + esc(safe(s.link)) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>'
          ).join('') + '</span>';
        }
      }

      const take = document.getElementById('daily-take');
      if (take) {
        const v = (data.videos || [])[0];
        if (v && v.id) {
          const more = (data.videos || []).slice(1, 5).map((x) =>
            '<a href="' + esc(safe(x.link)) + '" target="_blank" rel="noopener">' + esc(x.title) + ' (' + fmt(x.date) + ')</a>'
          ).join('');
          take.innerHTML =
            '<div class="video"><iframe src="https://www.youtube.com/embed/' + esc(v.id) +
            '" title="' + esc(v.title) + '" allowfullscreen loading="lazy"></iframe></div>' +
            '<div class="meta">' + fmt(v.date) + '</div><h3>' + esc(v.title) + '</h3>' +
            (more ? '<div class="vlist">' + more + '</div>' : '');
        } else {
          take.innerHTML = '<p class="empty">New video coming soon.</p>';
        }
      }

      const stamp = document.getElementById('updated');
      if (stamp && data.updatedAt) stamp.textContent = 'Updated ' + fmt(data.updatedAt);
    })
    .catch(() => {});
})();
