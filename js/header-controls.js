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
 // Lock background scrolling while any <dialog> is open (native showModal() does not
 // do this on its own), and restore it once every open dialog has closed.
 (function(){
  const lockClass='dialog-scroll-lock';
  const sync=()=>{
   const anyOpen=[...document.querySelectorAll('dialog[open]')].length>0;
   document.documentElement.classList.toggle(lockClass,anyOpen);
  };
  document.querySelectorAll('dialog').forEach(dialog=>{
   new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
   dialog.addEventListener('close',sync);
  });
  sync();
 })();
 const nav=document.querySelector('.main-nav'), toggle=document.querySelector('.menu-toggle');
 if(nav && toggle) new MutationObserver(()=>toggle.setAttribute('aria-expanded',String(nav.classList.contains('open')))).observe(nav,{attributes:true,attributeFilter:['class']});
 // Both language pickers are handled by the shared localization controller.
 document.querySelector('.mobile-theme-proxy')?.addEventListener('click',()=>themeButton?.click());
 document.querySelector('.mobile-admin-proxy')?.addEventListener('click',()=>document.querySelector('.admin-open')?.click());

 applyBrandLettering();
 // Copy loaded after this script (footer text, translated rich headings) is
 // written in later, so swap the word again whenever the page changes.
 let brandQueued=false;
 new MutationObserver(()=>{
  if(brandQueued)return;brandQueued=true;
  setTimeout(()=>{brandQueued=false;applyBrandLettering();},0);
 }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['open','hidden']});
 let weightTimer;
 window.addEventListener('resize',()=>{clearTimeout(weightTimer);weightTimer=setTimeout(refreshBrandWeight,150);});
 document.addEventListener('niks:content-change',applyBrandLettering);
 document.addEventListener('niks:language-change',applyBrandLettering);
 // A language switch must put the plain word back before the translator runs,
 // otherwise it only sees the pieces we split the sentence into.
 if(window.niksI18n&&typeof window.niksI18n.setLanguage==='function'&&!window.niksI18n.__brandLettering){
  const setLanguage=window.niksI18n.setLanguage.bind(window.niksI18n);
  window.niksI18n.setLanguage=(code,persist)=>{unwrapBrandLettering();const out=setLanguage(code,persist);applyBrandLettering();return out;};
  window.niksI18n.__brandLettering=true;
 }
});

// Use the supplied letter shapes instead of approximating the brand with a font.
// A "NikS" in running text becomes an inline span whose shape comes from a CSS
// mask (assets/niks-wordmark-niks.png) drawn in the current text colour, so it
// matches the logo exactly in both light and dark mode.
function makeBrandMark(){
 const mark=document.createElement('span');
 mark.className='brand-niks';
 // The real word stays in the text, only hidden: the translation engine and
 // screen readers must still see "NikS" inside the sentence.
 const label=document.createElement('span');
 label.className='brand-niks-label';
 label.textContent='NikS';
 mark.append(label);
 return mark;
}

// Put the plain word back. The exact text node that was split is kept aside and
// re-inserted, so the translation engine still has the original English source
// sentence (a brand-new text node would be treated as a fresh, untranslatable
// string and the brand word could be lost when switching languages).
function unwrapBrandLettering(){
 const restored=new Set();
 document.querySelectorAll('.brand-niks').forEach(mark=>{
  const parent=mark.parentNode;
  if(!parent)return;
  const parts=mark.__parts,original=mark.__original;
  if(original&&!restored.has(original)&&parts&&parts.every(p=>p.parentNode===parent)){
   restored.add(original);
   const next=parts[parts.length-1].nextSibling;
   parts.forEach(p=>p.remove());
   parent.insertBefore(original,next);
   return;
  }
  if(!original)parent.replaceChild(document.createTextNode('NikS'),mark);
 });
}

function applyBrandLettering(){
 if(!document.body)return;
 // Outside English the sentence around the word is translated, and splitting
 // that text node would break the dictionary lookup, so only a standalone
 // "NikS" is swapped there.
 const english=(document.documentElement.lang||'en').slice(0,2)==='en';
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 const nodes=[];
 while(walker.nextNode()){
  const node=walker.currentNode,text=node.nodeValue||'';
  if(!/\bniks\b/i.test(text))continue;
  if(node.parentElement&&node.parentElement.closest('script,style,textarea,option,select,.brand-niks,[contenteditable]'))continue;
  if(!english&&!/^\s*niks\s*$/i.test(text))continue;
  nodes.push(node);
 }
 nodes.forEach(node=>{
  const fragment=document.createDocumentFragment(),parts=[];
  (node.nodeValue||'').split(/(\bniks\b)/ig).forEach(part=>{
   if(!part)return;
   const piece=/^niks$/i.test(part)?makeBrandMark():document.createTextNode(part);
   parts.push(piece);fragment.append(piece);
  });
  parts.forEach(piece=>{if(piece.className==='brand-niks'){piece.__parts=parts;piece.__original=node;}});
  node.replaceWith(fragment);
 });
 refreshBrandWeight();
}

// The logo's hairlines fade away when the word is drawn small, so anything
// under roughly 28px tall uses the thickened copy of the same artwork.
function refreshBrandWeight(){
 document.querySelectorAll('.brand-niks').forEach(mark=>{
  const height=mark.getBoundingClientRect().height;
  if(!height)return;
  const small=height<28;
  if(mark.classList.contains('brand-niks-small')!==small)mark.classList.toggle('brand-niks-small',small);
 });
}
