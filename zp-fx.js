/* ZurePick: feeds each pick bar its chance (e.g. "80%") as --p so CSS can draw the meter. Safe if it fails: bars just show no fill. */
(function(){
  function paint(root){
    var n=(root||document).querySelectorAll('.row .oc .pc');
    for(var i=0;i<n.length;i++){
      var el=n[i],oc=el.closest('.oc');
      if(!oc)continue;
      var v=parseFloat(el.textContent);
      if(isFinite(v)&&oc.style.getPropertyValue('--p')!==String(v))oc.style.setProperty('--p',v);
    }
  }
  var t=0;
  function later(){cancelAnimationFrame(t);t=requestAnimationFrame(function(){paint()})}
  if(document.readyState!=='loading')paint();else document.addEventListener('DOMContentLoaded',function(){paint()});
  try{new MutationObserver(later).observe(document.body||document.documentElement,{childList:true,subtree:true,characterData:true})}catch(e){}
})();

;(function(){function add(){var first=document.querySelector('.lc.fin');if(!first||document.querySelector('.lcf'))return;var bar=document.createElement('div');bar.className='lcf';[['','All'],['won','No losses'],['lost','Had a loss']].forEach(function(f,i){var b=document.createElement('button');b.type='button';b.textContent=f[1];b.setAttribute('aria-pressed',i===0);b.onclick=function(){document.documentElement.dataset.lcf=f[0];bar.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)})};bar.appendChild(b)});first.parentNode.insertBefore(bar,first)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add()})();
