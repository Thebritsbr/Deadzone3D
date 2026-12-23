async function loadReleaseSummary() {
  const notes = document.getElementById('notes');

  try {
    const response = await fetch('update.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Release manifest request failed.');

    const release = await response.json();
    const version = String(release.Version || '').trim();
    const releaseNotes = String(release.Notes || '').trim();

    if (version) {
      document.querySelectorAll('[data-version]').forEach(element => {
        element.textContent = version;
      });
    }
    if (releaseNotes && notes) notes.textContent = releaseNotes;
  } catch {
    if (notes) notes.textContent = 'Release information is temporarily unavailable. Visit the releases page for details.';
  }
}

loadReleaseSummary();
