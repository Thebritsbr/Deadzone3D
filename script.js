const links = document.querySelectorAll('.tablink[data-tab]');
for (const link of links) {
  link.addEventListener('click', () => {
    document.querySelectorAll('.tablink').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    link.classList.add('active');
    document.getElementById(link.dataset.tab).classList.add('active');
  });
}

// Version is published through update.json for the in-game updater only.
fetch('update.json').then(r => r.json()).then(d => {
  const el = document.getElementById('version');
  if (el && el.textContent.indexOf('1.2.0') < 0) el.textContent = 'Version ' + (d.Version || '1.2.0');
}).catch(() => {});
