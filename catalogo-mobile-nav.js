(() => {
  'use strict';
  const original = document.getElementById('client-nav');
  if (!original || document.querySelector('.ww-mobile-bottom-nav')) return;
  const icons = [
    '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2m4 0h2m-8 4h2m4 0h2m-8 3h2m4 0h2"/>',
    '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
    '<path d="M4 20h16M6 17V8l6-5 6 5v9M9 17v-6h6v6"/>',
    '<path d="M13 2 5 14h6l-1 8 9-13h-7z"/>'
  ];
  const links = [...original.querySelectorAll('a')];
  if (links.length !== icons.length) return;
  const nav = document.createElement('nav');
  nav.className = 'ww-mobile-bottom-nav';
  nav.setAttribute('aria-label','Navegação do catálogo no celular');
  links.forEach((source,index) => {
    const link = document.createElement('a');
    link.href = source.href;
    link.setAttribute('aria-label',source.textContent.trim());
    if (source.hasAttribute('aria-current')) link.setAttribute('aria-current',source.getAttribute('aria-current'));
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
    for (const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) icon.setAttribute(name,value);
    icon.innerHTML = icons[index];
    const label = document.createElement('span');
    label.textContent = index === 3 ? 'Economia' : source.textContent.trim();
    link.append(icon,label);
    nav.append(link);
  });
  document.body.append(nav);
  document.documentElement.classList.add('ww-bottom-nav-ready');
})();
