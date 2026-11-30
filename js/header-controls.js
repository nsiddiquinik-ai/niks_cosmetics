document.addEventListener('DOMContentLoaded', () => {
 const root = document.documentElement;
 const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
 const save = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
 const themeButton = document.querySelector('.theme-toggle');
 const themeIcons={dark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="3" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="21" r="1" fill="currentColor" stroke="none"/><circle cx="3" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="21" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="18.5" cy="5.5" r="1" fill="currentColor" stroke="none"/><circle cx="5.5" cy="5.5" r="1" fill="currentColor" stroke="none"/><circle cx="18.5" cy="18.5" r="1" fill="currentColor" stroke="none"/><circle cx="5.5" cy="18.5" r="1" fill="currentColor" stroke="none"/></svg>',light:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20.5 14a8.5 8.5 0 0 1-10.5-10.5A8.5 8.5 0 1 0 20.5 14Z"/></svg>'};function theme(value){value=value==='dark'?'dark':'light';root.dataset.theme=value;if(!themeButton)return;themeButton.setAttribute('aria-pressed',String(value==='dark'));themeButton.setAttribute('aria-label',value==='dark'?'Switch to light mode':'Switch to dark mode');themeButton.innerHTML=themeIcons[value];const mobileThemeProxy=document.querySelector('.mobile-theme-proxy');if(mobileThemeProxy)mobileThemeProxy.textContent=value==='dark'?'Light Mode':'Dark Mode';}
 const syncTheme = () => theme(read('niks_theme') || 'light');
 syncTheme();
 // Back/forward navigation can restore a page without DOMContentLoaded.
 window.addEventListener('pageshow', syncTheme);
 window.addEventListener('storage', event => {
  if(event.key === 'niks_theme' || event.key === null) syncTheme();
 });
 window.addEventListener('focus', syncTheme);
 document.addEventListener('visibilitychange', () => {
  if(document.visibilityState === 'visible') syncTheme();
 });
 themeButton?.addEventListener('click',()=>{const value=root.dataset.theme==='dark'?'light':'dark';theme(value);save('niks_theme',value);});
 const more=document.querySelector('.more-toggle'), menu=document.getElementById('more-menu');
 function closeMore(){if(menu)menu.hidden=true;if(more)more.setAttribute('aria-expanded','false');}
 if(more&&menu){more.addEventListener('click',()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));});}
 document.addEventListener('click',e=>{if(!e.target.closest('.more-wrap'))closeMore();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMore();});
 document.querySelector('.admin-open')?.addEventListener('click',()=>{closeMore();window.location.href='admin/index.html';});
 document.querySelectorAll('dialog').forEach(dialog=>{dialog.querySelectorAll('.dialog-close,.dialog-dismiss,.bag-shop').forEach(button=>button.addEventListener('click',()=>dialog.close()));});
 const nav=document.querySelector('.main-nav'), toggle=document.querySelector('.menu-toggle');
 if(nav && toggle) new MutationObserver(()=>toggle.setAttribute('aria-expanded',String(nav.classList.contains('open')))).observe(nav,{attributes:true,attributeFilter:['class']});
 // Both language pickers are handled by the shared localization controller.
 document.querySelector('.mobile-theme-proxy')?.addEventListener('click',()=>themeButton?.click());
 document.querySelector('.mobile-admin-proxy')?.addEventListener('click',()=>document.querySelector('.admin-open')?.click());

});

// Use the supplied letter shapes instead of approximating the brand with a font.
// Pages below the site root (e.g. products/<slug>.html) need "../assets/…"
// instead of "assets/…" — read that prefix off the favicon link, which every
// page already points at its own assets folder correctly.
function assetsPrefix(){
 const favicon=document.querySelector('link[rel="icon"]');
 const href=favicon?favicon.getAttribute('href'):'assets/favicon.png';
 return href.replace(/favicon\.png(?:\?.*)?$/,'');
}
function applyBrandLettering(){
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 const nodes=[];
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(!node.parentElement.closest('script,style,.brand-niks,textarea,option') && /\bniks\b/i.test(node.textContent))nodes.push(node);
 }
 const prefix=assetsPrefix();
 nodes.forEach(node=>{
  const fragment=document.createDocumentFragment();
  node.textContent.split(/(\bniks\b)/ig).forEach(part=>{
   if(/^niks$/i.test(part)){
    const mark=document.createElement('span');mark.className='brand-niks';
    const image=document.createElement('img');image.src=prefix+'niks-signature-transparent.png';image.alt='NikS';
    mark.append(image);fragment.append(mark);
   }else fragment.append(document.createTextNode(part));
  });
  node.replaceWith(fragment);
 });
}
