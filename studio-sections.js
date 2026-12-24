// Illustrationen für die Hauptregister. Die vorhandenen Bedienelemente bleiben an ihrem Platz.
(() => {
  'use strict';
  const sections = [
    ['inventoryPanel', 'inventory', 'Materialverwaltung'],
    ['printersPanel', 'printers', 'Drucker & Wartung'],
    ['jobsPanel', 'jobs', 'Planung & Verlauf'],
    ['statisticsPanel', 'statistics', 'Auswertung'],
    ['partsPanel', 'parts', 'Werkstattbedarf'],
    ['settingsPanel', 'settings', 'App-Verwaltung']
  ];
  for (const [id, key, label] of sections) {
    const panel = document.getElementById(id);
    const heading = panel?.querySelector(':scope > .panel-heading');
    const title = heading?.firstElementChild;
    if (!heading || !title || heading.classList.contains('studio-section-heading')) continue;
    panel.dataset.studioSection = key;
    heading.classList.add('studio-section-heading');
    if (heading.children.length > 1) heading.classList.add('has-actions');
    const kicker = document.createElement('span');
    kicker.className = 'section-kicker'; kicker.textContent = label;
    title.prepend(kicker);
    const art = document.createElement('span');
    art.className = 'section-art'; art.setAttribute('aria-hidden', 'true');
    heading.append(art);
  }
})();
