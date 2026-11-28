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
 document.querySelector('.admin-open')?.addEventListener('click',()=>{closeMore();document.getElementById('admin-dialog')?.showModal();});
 document.querySelectorAll('dialog').forEach(dialog=>{dialog.querySelectorAll('.dialog-close,.dialog-dismiss,.bag-shop').forEach(button=>button.addEventListener('click',()=>dialog.close()));});
 const nav=document.querySelector('.main-nav'), toggle=document.querySelector('.menu-toggle');
 new MutationObserver(()=>toggle.setAttribute('aria-expanded',String(nav.classList.contains('open')))).observe(nav,{attributes:true,attributeFilter:['class']});
 // Translate the navigation, hero copy and shopping controls locally, without a third-party widget.
 const translations={
 en:['Home','Order','Ingredients','About','Contact','Handmade Beauty','Stop scrolling, your perfect shade is here','Blend it, love it, repeat it - NIKS','Explore collection','Add to Bag','Admin login'],
 ta:['முகப்பு','ஆர்டர்','மூலப்பொருட்கள்','எங்களைப் பற்றி','தொடர்பு','உங்கள் தினசரி NIKS','தேடுவதை நிறுத்துங்கள், உங்கள் சரியான நிறம் இங்கே','கலந்திடுங்கள், நேசியுங்கள், மீண்டும் பயன்படுத்துங்கள் - NIKS','தொகுப்பைப் பாருங்கள்','பையில் சேர்','நிர்வாகி உள்நுழைவு'],
 te:['హోమ్','ఆర్డర్','పదార్థాలు','మా గురించి','సంప్రదించండి','మీ రోజువారీ NIKS','వెతకడం ఆపండి, మీకు సరైన రంగు ఇక్కడే ఉంది','కలపండి, ప్రేమించండి, మళ్లీ వాడండి - NIKS','కలెక్షన్ చూడండి','బ్యాగ్‌లో చేర్చండి','అడ్మిన్ లాగిన్'],
 hi:['होम','ऑर्डर','सामग्री','हमारे बारे में','संपर्क','हर दिन आपके साथ NIKS','तलाश रोकिए, आपका पसंदीदा शेड यहाँ है','मिलाएँ, प्यार करें, फिर लगाएँ - NIKS','कलेक्शन देखें','बैग में डालें','एडमिन लॉगिन'],
 bn:['হোম','অর্ডার','উপাদান','আমাদের সম্পর্কে','যোগাযোগ','প্রতিদিন আপনার সঙ্গে NIKS','খোঁজা থামান, আপনার পছন্দের শেড এখানেই','মেশান, ভালোবাসুন, আবার ব্যবহার করুন - NIKS','কালেকশন দেখুন','ব্যাগে যোগ করুন','অ্যাডমিন লগইন'],
 mr:['होम','ऑर्डर','साहित्य','आमच्याबद्दल','संपर्क','दररोज तुमच्यासोबत NIKS','शोध थांबवा, तुमची आवडती शेड इथेच आहे','मिसळा, प्रेम करा, पुन्हा वापरा - NIKS','कलेक्शन पाहा','बॅगमध्ये जोडा','ॲडमिन लॉगिन']};
 const select=document.querySelector('.language-select');
 function language(code){const t=translations[code]||translations.en;root.lang=translations[code]?code:'en';select.value=root.lang;document.querySelector('.language-code').textContent=root.lang.toUpperCase();const navKeys=[0,1,2,3,4];document.querySelectorAll('.main-nav .nav-link').forEach((a,i)=>a.textContent=t[navKeys[i]]||a.textContent);['.campaign-kicker-text','.line-two','.line-three','.campaign-shop-text'].forEach((selector,i)=>{const el=document.querySelector(selector);if(el)el.textContent=t[i+5];});const tagline=document.querySelector('.line-three');if(tagline){tagline.textContent=t[7].replace(/NIKS$/, '');tagline.append(document.createTextNode('NikS'));}document.querySelectorAll('.add-btn').forEach(b=>b.textContent=t[9]);const admin=document.querySelector('.admin-open');if(admin)admin.textContent=t[10];applyBrandLettering();}
 language(read('niks_language')||'en');select.addEventListener('change',()=>{language(select.value);save('niks_language',select.value);});

 // Mobile-only nav-drawer words (Dark Mode / Language / Admin login) just
 // forward to the real header controls above, so all existing behaviour,
 // state and translations stay exactly in sync. Desktop is untouched.
 document.querySelector('.mobile-theme-proxy')?.addEventListener('click',()=>themeButton.click());
 document.querySelector('.mobile-admin-proxy')?.addEventListener('click',()=>document.querySelector('.admin-open')?.click());
 const mobileSelect=document.querySelector('.mobile-language-select');
 if(mobileSelect){
  mobileSelect.value=select.value;
  mobileSelect.addEventListener('change',()=>{select.value=mobileSelect.value;select.dispatchEvent(new Event('change'));});
  const syncMobileSelect=()=>{mobileSelect.value=select.value;};
  select.addEventListener('change',syncMobileSelect);
 }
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
