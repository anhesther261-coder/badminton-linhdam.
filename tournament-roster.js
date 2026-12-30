(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentRoster=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const categories=[{"age":"U14","event":"Đơn nam","sheetId":270100},{"age":"U14","event":"Đôi nam","sheetId":270109},{"age":"U16","event":"Đơn nam","sheetId":270101},{"age":"U16","event":"Đôi nam","sheetId":270102},{"age":"U16","event":"Đơn nữ","sheetId":270103},{"age":"U16","event":"Đôi nam nữ","sheetId":270110},{"age":"U19","event":"Đơn nam","sheetId":270104},{"age":"U19","event":"Đôi nam","sheetId":270105},{"age":"U19","event":"Đôi nam nữ","sheetId":270106}];
  const clean=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ');
  const norm=v=>clean(v).toLocaleLowerCase('vi');
  const identity=v=>norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const valid=r=>!!clean(r.name);
  const approved=r=>valid(r)&&norm(r.payment)==='đã thanh toán'&&norm(r.status)==='đăng ký thành công';
  const events=r=>clean(r.event).split(/[+,;|·/]+/).map(norm).filter(Boolean);
  const matches=(r,c)=>valid(r)&&clean(r.ageGroup).toUpperCase()===c.age&&events(r).includes(norm(c.event));
  const isDouble=c=>c.event.startsWith('Đôi');
  const isDoubleRecord=r=>events(r).some(e=>e.startsWith('đôi'));
  const pairKey=r=>{
    const ev=events(r).find(e=>e.startsWith('đôi'));
    const names=[identity(r.name),identity(r.partner)];
    if(!ev||!names[0]||!names[1]||names[0]===names[1])return '';
    return JSON.stringify([clean(r.ageGroup).toUpperCase(),ev,names.sort()]);
  };
  const displayName=r=>isDoubleRecord(r)&&clean(r.partner)?[clean(r.name),clean(r.partner)].join(' – '):clean(r.name);
  function groups(rows){
    const source=rows.filter(valid);
    return categories.map(c=>{
      const members=source.filter(r=>matches(r,c)), confirmed=members.filter(approved), doubles=isDouble(c);
      const entries=[],entryPhotos=[],waiting=[],used=new Set();
      const photo=(r,slot)=>{const v=r.avatarPublic?.[slot];return typeof v==='string'&&v.length<=11000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v)?v:'';};
      if(!doubles){confirmed.forEach(r=>{entries.push([clean(r.name)]);entryPhotos.push([photo(r,'1')]);})}
      else for(const r of confirmed){
        const key=pairKey(r);
        if(!key){waiting.push(clean(r.name));continue;}
        if(used.has(key))continue;
        used.add(key);entries.push([clean(r.name),clean(r.partner)]);entryPhotos.push([photo(r,'1'),photo(r,'2')]);
      }
      return {...c,sheetId:c.sheetId,unit:doubles?'cặp':'VĐV',registrations:members.length,approvedAthletes:entries.reduce((sum,a)=>sum+a.length,0),eligible:entries.length,missing:Math.max(0,16-entries.length),qualified:entries.length>=16,entries,entryPhotos,waiting};
    });
  }
  function publicRoster(rows){
    const result=groups(rows);
    const athletes=new Set();
    for(const g of result)for(const entry of g.entries)for(const n of entry)athletes.add(JSON.stringify([g.age,identity(n)]));
    return {ok:true,totalAthletes:athletes.size,groups:result.map(({age,event,unit,eligible,missing,qualified,entries,entryPhotos})=>({age,event,unit,eligible,missing,qualified,entries,entryPhotos,waiting:[]}))};
  }
  return {categories,approved,matches,valid,groups,publicRoster,isDoubleRecord,pairKey,displayName};
});
