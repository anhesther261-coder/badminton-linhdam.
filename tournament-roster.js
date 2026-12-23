(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentRoster=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const categories=[{age:'U14',event:'Đơn nam'},{age:'U16',event:'Đơn nam'},{age:'U16',event:'Đôi nam'},{age:'U16',event:'Đơn nữ'},{age:'U19',event:'Đơn nam'},{age:'U19',event:'Đôi nam'},{age:'U19',event:'Đôi nam nữ'}];
  const clean=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ');
  const norm=v=>clean(v).toLocaleLowerCase('vi');
  const valid=r=>!!clean(r.name);
  const approved=r=>valid(r)&&norm(r.payment)==='đã thanh toán'&&norm(r.status)==='đăng ký thành công';
  const events=r=>clean(r.event).split(/[+,;|·/]+/).map(norm).filter(Boolean);
  const matches=(r,c)=>valid(r)&&clean(r.ageGroup).toUpperCase()===c.age&&events(r).includes(norm(c.event));
  const isDouble=c=>c.event.startsWith('Đôi');
  const paired=r=>norm(r.pairStatus)==='đã ghép cặp';
  function groups(rows){
    const source=rows.filter(valid),codes=new Map();
    for(const r of source){const code=clean(r.pairCode);if(code){if(!codes.has(code))codes.set(code,[]);codes.get(code).push(r)}}
    return categories.map((c,i)=>{
      const members=source.filter(r=>matches(r,c)), confirmed=members.filter(approved), doubles=isDouble(c);
      const entries=[],waiting=[];
      if(!doubles){confirmed.forEach(r=>entries.push([clean(r.name)]))}
      else{
        const used=new Set();
        for(const [code,pair] of codes){
          if(pair.length===2&&pair[0]!==pair[1]&&String(pair[0].recordRow)!==String(pair[1].recordRow)&&pair.every(r=>matches(r,c)&&approved(r)&&paired(r))){
            entries.push(pair.map(r=>clean(r.name)));pair.forEach(r=>used.add(r));
          }
        }
        confirmed.filter(r=>!used.has(r)).forEach(r=>waiting.push(clean(r.name)));
      }
      return {...c,sheetId:270100+i,unit:doubles?'cặp':'VĐV',registrations:members.length,approvedAthletes:confirmed.length,eligible:entries.length,missing:Math.max(0,16-entries.length),qualified:entries.length>=16,entries,waiting};
    });
  }
  function publicRoster(rows){
    const source=rows.filter(r=>approved(r)&&categories.some(c=>matches(r,c)));
    return {ok:true,totalAthletes:source.length,groups:groups(rows).map(({age,event,unit,eligible,missing,qualified,entries,waiting})=>({age,event,unit,eligible,missing,qualified,entries,waiting}))};
  }
  return {categories,approved,matches,valid,groups,publicRoster};
});
