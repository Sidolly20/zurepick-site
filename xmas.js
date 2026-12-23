// Christmas touch: a small Santa cap placed after the wordmark, beside the logo.
(function(){
  var logo=document.querySelector('header .logo');
  if(logo && !logo.querySelector('.xmas-hat')){
    var NS='http://www.w3.org/2000/svg';
    var svg=document.createElementNS(NS,'svg');
    svg.setAttribute('viewBox','0 0 40 30');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','xmas-hat');
    svg.innerHTML='<path d="M4 24 C10 10, 22 4, 34 6 C30 10, 30 16, 36 22 Z" fill="#c8102e"/><rect x="2" y="22" width="36" height="6" rx="3" fill="#ffffff"/><circle cx="35" cy="6" r="3.5" fill="#ffffff"/>';
    logo.appendChild(svg);
    // sparkles in a ring around the cap (cap centre is 21px in from the logo's right edge and about 5px above its top edge)
    [[-21,-12,''],[17,-17,'s2'],[21,12,''],[-17,17,'s2'],[0,-26,'s2']].forEach(function(p){
      var sp=document.createElement('span');
      sp.className='xmas-spark '+p[2];
      sp.setAttribute('aria-hidden','true');
      sp.style.left='calc(100% - 21px + '+p[0]+'px)';
      sp.style.top=(-5+p[1])+'px';
      var h=(p[2]==='s2'?2.5:3.5); sp.style.marginLeft=(-h)+'px'; sp.style.marginTop=(-h)+'px';
      logo.appendChild(sp);
    });
  }
  // Chip-strip fallback for browsers without :has(): mark any .bar that holds a filter strip (.scr) so the CSS can release its 10px clamp.
  document.querySelectorAll('.bar').forEach(function(b){
    if(b.querySelector('.scr')) b.classList.add('chips-bar');
  });
})();
