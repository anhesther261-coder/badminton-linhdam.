(() => {
 const header=document.querySelector('.ld-header');
 if(!header)return;
 const nav=header.querySelector('.ld-nav');
 const mobile=header.querySelector('.ld-mobile-menu');
 const eventMenu=header.querySelector('#ld-menu-event');
 if(eventMenu&&!eventMenu.querySelector('a[href="tim-dong-doi.html"]')){
   const a=document.createElement('a');a.href='tim-dong-doi.html';a.textContent='Tìm đồng đội';eventMenu.appendChild(a);
 }
 if(nav&&!nav.querySelector('a[href="cua-hang.html"]')){
   const shop=document.createElement('a');shop.className='ld-nav-direct';shop.href='cua-hang.html';shop.textContent='Cửa hàng';if(location.pathname.endsWith('/cua-hang.html'))shop.setAttribute('aria-current','page');
   nav.insertBefore(shop,nav.querySelector('.ld-coach')||null);
 }
 if(!document.querySelector('.ld-contact-dock')){
   const dock=document.createElement('aside');dock.className='ld-contact-dock';dock.setAttribute('aria-label','Liên hệ trung tâm');
   const contacts=[
     {name:'Zalo',href:'https://zalo.me/0981473028',type:'zalo',icon:'<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="#fff" d="M6 3.5h20a4.5 4.5 0 0 1 4.5 4.5v15a4.5 4.5 0 0 1-4.5 4.5H15l-7.5 3v-3H6A4.5 4.5 0 0 1 1.5 23V8A4.5 4.5 0 0 1 6 3.5Z"/><text x="16" y="20" font-size="10.5" font-family="Arial,sans-serif" font-weight="800" text-anchor="middle" fill="#0068ff">Zalo</text></svg>'},
     {name:'Gọi điện',href:'tel:0981473028',type:'phone',icon:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M7.1 3.3 10 8.1c.3.5.2 1.1-.2 1.5l-1.7 1.7a14 14 0 0 0 4.6 4.6l1.7-1.7c.4-.4 1-.5 1.5-.2l4.8 2.9c.5.3.7.9.5 1.5l-.7 2.1c-.2.6-.8 1-1.4 1C10 21.5 2.5 14 2.5 4.9c0-.6.4-1.2 1-1.4l2.1-.7c.6-.2 1.2 0 1.5.5Z" fill="currentColor"/></svg>'},
     {name:'Facebook',href:'https://www.facebook.com/profile.php?id=61577241694877',type:'facebook',icon:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M14.2 22v-8.7h2.9l.4-3.4h-3.3V7.7c0-1 .3-1.7 1.7-1.7h1.8V3a24 24 0 0 0-2.6-.1c-2.6 0-4.4 1.6-4.4 4.5v2.5H7.8v3.4h2.9V22z"/></svg>'},
     {name:'TikTok',href:'https://www.tiktok.com/@hvcaulonglinhdam',type:'tiktok',icon:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#25f4ee" transform="translate(-.65 .55)" d="M14 3h3a5.4 5.4 0 0 0 4 4.4v3a8.5 8.5 0 0 1-4-1.2v7A5.8 5.8 0 1 1 9 10.8v3.1a2.8 2.8 0 1 0 5 2.3z"/><path fill="#fe2c55" transform="translate(.65 -.35)" d="M14 3h3a5.4 5.4 0 0 0 4 4.4v3a8.5 8.5 0 0 1-4-1.2v7A5.8 5.8 0 1 1 9 10.8v3.1a2.8 2.8 0 1 0 5 2.3z"/><path fill="white" d="M14 3h3a5.4 5.4 0 0 0 4 4.4v3a8.5 8.5 0 0 1-4-1.2v7A5.8 5.8 0 1 1 9 10.8v3.1a2.8 2.8 0 1 0 5 2.3z"/></svg>'},
     {name:'Gmail',href:'mailto:lindanbadminton70@gmail.com',type:'gmail',icon:'<svg viewBox="0 0 32 24" aria-hidden="true" focusable="false"><path d="M3 21V4" stroke="#4285F4" stroke-width="5" stroke-linecap="round"/><path d="M29 21V4" stroke="#34A853" stroke-width="5" stroke-linecap="round"/><path d="M3 4 16 14 29 4" fill="none" stroke="#EA4335" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 4v5" stroke="#FBBC04" stroke-width="5" stroke-linecap="round"/><path d="M3 4v5" stroke="#C5221F" stroke-width="5" stroke-linecap="round"/></svg>'}
   ];
   contacts.forEach(({name,href,type,icon})=>{
     const a=document.createElement('a');a.className='ld-contact-icon ld-contact-'+type;a.href=href;a.setAttribute('aria-label',name);a.title=name;a.innerHTML=icon;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener'}dock.append(a);
   });document.body.append(dock);
 }
 const groups=[...header.querySelectorAll('.ld-nav-group')];
 const desktop=matchMedia('(min-width: 1191px) and (hover: hover)');
 function setGroup(group,open){
   group.querySelector('.ld-nav-trigger').setAttribute('aria-expanded',String(open));
   group.querySelector('.ld-dropdown').hidden=!open;
   if(!open)delete group.dataset.pinned;
 }
 function openGroup(group){groups.forEach(g=>setGroup(g,g===group));}
 function closeGroups(){groups.forEach(g=>setGroup(g,false));}
 function closeMobile(){nav.classList.remove('is-open');mobile.setAttribute('aria-expanded','false');}
 groups.forEach(group=>{
   const button=group.querySelector('.ld-nav-trigger');
   button.addEventListener('click',e=>{
     const open=button.getAttribute('aria-expanded')==='true';
     if(desktop.matches&&e.detail>0&&open&&!group.dataset.pinned){group.dataset.pinned='true';return;}
     if(open){setGroup(group,false);return;}
     openGroup(group);group.dataset.pinned='true';
   });
   group.addEventListener('pointerenter',e=>{if(desktop.matches&&e.pointerType==='mouse')openGroup(group);});
   group.addEventListener('pointerleave',e=>{if(desktop.matches&&e.pointerType==='mouse'&&!group.dataset.pinned&&!group.contains(document.activeElement))setGroup(group,false);});
 });
 mobile.addEventListener('click',()=>{
   const open=nav.classList.toggle('is-open');
   mobile.setAttribute('aria-expanded',String(open));if(!open)closeGroups();
 });
 document.addEventListener('click',e=>{if(!header.contains(e.target)){closeGroups();closeMobile();}});
 header.addEventListener('keydown',e=>{
   if(e.key!=='Escape')return;
   const active=groups.find(g=>g.querySelector('.ld-nav-trigger').getAttribute('aria-expanded')==='true');
   if(active){setGroup(active,false);active.querySelector('.ld-nav-trigger').focus();}
   else if(nav.classList.contains('is-open')){closeMobile();mobile.focus();}
 });
 desktop.addEventListener('change',()=>{closeGroups();closeMobile();});
 nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{closeGroups();closeMobile();}));
 header.dataset.ready='true';
})();