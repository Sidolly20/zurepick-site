// Christmas and New Year touch: a Santa hat on the logo and a countdown line in the hero.
(function(){
  var logo=document.querySelector('header .logo');
  if(logo && !logo.querySelector('.xmas-hat')){
    var NS='http://www.w3.org/2000/svg';
    var svg=document.createElementNS(NS,'svg');
    svg.setAttribute('viewBox','0 0 40 30');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','xmas-hat');
    svg.innerHTML='<path d="M4 24 C10 10, 22 4, 34 6 C30 10, 30 16, 36 22 Z" fill="#c8102e"/><rect x="2" y="22" width="36" height="6" rx="3" fill="#ffffff"/><circle cx="35" cy="6" r="3.5" fill="#ffffff"/>';
    logo.insertBefore(svg,logo.firstChild);
  }
  var hero=document.querySelector('.hero .ht, .hero .w, .hero');
  if(!hero) return;
  var eb=document.createElement('span');
  eb.className='xmas-eyebrow';
  hero.insertBefore(eb,hero.firstChild);
  function tick(){
    var now=new Date();
    var target=new Date(now.getFullYear()+1,0,1);
    var s=Math.max(0,Math.floor((target-now)/1000));
    var d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60);
    eb.textContent='Christmas & New Year · '+d+'d '+h+'h '+m+'m to go';
  }
  tick(); setInterval(tick,30000);
})();
