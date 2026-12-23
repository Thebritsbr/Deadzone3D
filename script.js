const links = document.querySelectorAll('.tablink[data-tab]');
for (const link of links) {
  link.addEventListener('click', () => {
    document.querySelectorAll('.tablink').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    link.classList.add('active');
    document.getElementById(link.dataset.tab).classList.add('active');
  });
}

// Mostra a versão e as notas publicadas no update.json
fetch('update.json').then(r => r.json()).then(d => {
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el && text) el.textContent = text;
  };
  set('version', d.Version);
  set('latest', d.Version);
  set('notes', d.Notes);
}).catch(() => {
  const notes = document.getElementById('notes');
  if (notes) notes.textContent = 'Could not load release notes.';
});
