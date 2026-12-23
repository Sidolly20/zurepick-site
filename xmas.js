// Christmas touch: a small Santa cap placed after the wordmark, beside the logo.
(function(){
  var logo=document.querySelector('header .logo');
  if(!logo || logo.querySelector('.xmas-hat')) return;
  var NS='http://www.w3.org/2000/svg';
  var svg=document.createElementNS(NS,'svg');
  svg.setAttribute('viewBox','0 0 40 30');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','xmas-hat');
  svg.innerHTML='<path d="M4 24 C10 10, 22 4, 34 6 C30 10, 30 16, 36 22 Z" fill="#c8102e"/><rect x="2" y="22" width="36" height="6" rx="3" fill="#ffffff"/><circle cx="35" cy="6" r="3.5" fill="#ffffff"/>';
  logo.appendChild(svg);
})();
