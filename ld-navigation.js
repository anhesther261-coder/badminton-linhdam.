(() => {
 const header=document.querySelector('.ld-header');
 if(!header)return;
 const nav=header.querySelector('.ld-nav');
 const mobile=header.querySelector('.ld-mobile-menu');
 const eventMenu=header.querySelector('#ld-menu-event');
 if(eventMenu&&!eventMenu.querySelector('a[href="tim-dong-doi.html"]')){
   const a=document.createElement('a');a.href='tim-dong-doi.html';a.textContent='Tìm đồng đội';eventMenu.appendChild(a);
 }
 const groups=[...header.querySelectorAll('.ld-nav-group')];
 const desktop=matchMedia('(min-width: 1091px) and (hover: hover)');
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