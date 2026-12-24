/** LINHDAM OPEN II — self-service partner directory; private contacts in Script Properties only. */
const LDM_PROFILE_PREFIX='LDM27_P_';
const LDM_INVITE_PREFIX='LDM27_I_';
const LDM_AGES=['U14','U16','U19'];
const LDM_LEVELS=['Mới tập','Cơ bản','Trung bình','Khá','Nâng cao','Thi đấu phong trào'];
const LDM_STRENGTHS=['Cầu lưới','Tấn công','Phòng thủ','Điều cầu','Di chuyển','Phối hợp đánh đôi'];
const LDM_GOALS=['Giao lưu, tích lũy kinh nghiệm','Học hỏi, cải thiện kỹ thuật','Thi đấu hết mình','Hướng tới thành tích','Cùng trình độ','Trình độ nhỉnh hơn','Tấn công tốt','Phòng thủ tốt','Cầu lưới tốt','Phối hợp đánh đôi tốt','Không yêu cầu, vui vẻ là chính'];
function ldmAvatar_(v){const x=String(v||'');if(x&&(x.length>3000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(x)))throw new Error('Ảnh đại diện chưa hợp lệ. Vui lòng chọn lại ảnh hoặc bỏ qua.');return x;}
const LDM_EVENTS=['Đôi nam','Đôi nữ','Đôi nam nữ'];
function ldmHash_(v){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,v,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
function ldmProps_(){return PropertiesService.getScriptProperties();}
function ldmParse_(v){try{return JSON.parse(v);}catch(e){return null;}}
function ldmAll_(prefix){const props=ldmProps_().getProperties();return Object.keys(props).filter(k=>k.indexOf(prefix)===0).map(k=>({key:k,value:ldmParse_(props[k])})).filter(x=>x.value);}
function ldmToken_(value){const s=String(value||'').trim().toLowerCase();if(!/^[0-9a-f]{64}$/.test(s))throw new Error('Mã truy cập hồ sơ chưa hợp lệ.');return s;}
function ldmKey_(token){return LDM_PROFILE_PREFIX+ldmHash_(ldmToken_(token));}
function ldmAuth_(p){const key=ldmKey_(p.token),v=ldmParse_(ldmProps_().getProperty(key));if(!v)throw new Error('Không tìm thấy hồ sơ. Vui lòng kiểm tra mã truy cập riêng.');return {key,value:v};}
function ldmAllowed_(gender){return gender==='Nam'?['Đôi nam','Đôi nam nữ']:gender==='Nữ'?['Đôi nữ','Đôi nam nữ']:[];}
function ldmPhone_(v){let s=String(v||'').replace(/\s|[-.()]/g,'');if(/^\+84[0-9]{9}$/.test(s))s='0'+s.slice(3);if(!/^0[0-9]{9}$/.test(s))throw new Error('Vui lòng nhập số Zalo 10 chữ số hợp lệ.');return s;}
function ldmSafeAlias_(value){const s=String(value||'').trim().replace(/\s+/g,' ');if(s.length<2||s.length>28||! /^[\p{L}\p{M} ._'-]+$/u.test(s))throw new Error('Tên hiển thị dài 2–28 ký tự, chỉ dùng chữ hoặc bí danh, không nhập số điện thoại hay địa chỉ.');return s;}
function ldmPublic_(v){return {id:v.id,alias:v.alias,age:v.age,gender:v.gender,events:v.events,level:v.level,strengths:v.strengths,goal:v.goal,avatar:v.avatar||'',updated:v.updated,active:v.active};}
function ldmProfileData_(p){
 const alias=ldmSafeAlias_(p.alias), age=String(p.age||''),gender=String(p.gender||''),level=String(p.level||''),goal=String(p.goal||'');
 const events=[...new Set(String(p.events||'').split('|').filter(Boolean))];
 const strengths=[...new Set(String(p.strengths||'').split('|').filter(Boolean))];
 if(!LDM_AGES.includes(age)||!ldmAllowed_(gender).length||!LDM_LEVELS.includes(level)||!LDM_GOALS.includes(goal)||!events.length||events.some(e=>!ldmAllowed_(gender).includes(e))||strengths.length>3||strengths.some(s=>!LDM_STRENGTHS.includes(s)))throw new Error('Vui lòng chọn đầy đủ nhóm tuổi, nội dung, trình độ và mong muốn đồng đội.');
 if(p.adultConsent!=='yes'||p.shareConsent!=='yes')throw new Error('Cần xác nhận quyền sử dụng và chia sẻ số Zalo của người lớn.');
 const mode=p.shareMode==='instant'?'instant':'approval';
 return {alias,age,gender,events,level,strengths,goal,phone:ldmPhone_(p.phone),shareMode:mode,active:true,updated:Date.now(),consentAt:Date.now()};
}
function ldmList_(){return {ok:true,profiles:ldmAll_(LDM_PROFILE_PREFIX).map(x=>x.value).filter(v=>v.active).sort((a,b)=>b.updated-a.updated).map(ldmPublic_)};}
function ldmFind_(id){return ldmAll_(LDM_PROFILE_PREFIX).find(x=>x.value.id===String(id||''));}
function ldmCompat_(a,b,event){return a.active&&b.active&&a.age===b.age&&a.events.includes(event)&&b.events.includes(event)&&LDM_EVENTS.includes(event)&&(event!=='Đôi nam nữ'||a.gender!==b.gender);}
function ldmSession_(p){
 const own=ldmAuth_(p).value;
 const profiles=ldmAll_(LDM_PROFILE_PREFIX).map(x=>x.value),byId={};profiles.forEach(x=>byId[x.id]=x);
 const invites=ldmAll_(LDM_INVITE_PREFIX).map(x=>x.value).filter(x=>x.from===own.id||x.to===own.id).sort((a,b)=>b.created-a.created).map(i=>{
   const other=byId[i.from===own.id?i.to:i.from],canReveal=i.state==='accepted'&&own.active&&other&&other.active&&ldmCompat_(own,other,i.event);
   return {id:i.id,direction:i.from===own.id?'outgoing':'incoming',state:i.state,event:i.event,created:i.created,other:other?ldmPublic_(other):null,phone:canReveal?other.phone:''};
 });
 return {ok:true,profile:{...ldmPublic_(own),phone:own.phone,shareMode:own.shareMode},invites};
}
function ldmSave_(p){
 const key=ldmKey_(p.token),props=ldmProps_(),old=ldmParse_(props.getProperty(key)),data=ldmProfileData_(p);
 const all=ldmAll_(LDM_PROFILE_PREFIX);
 if(!old&&all.length>=240)throw new Error('Danh sách tạm đầy. Vui lòng liên hệ BTC.');
 if(all.filter(x=>x.key!==key&&x.value.active&&x.value.phone===data.phone).length>=5)throw new Error('Số liên hệ này đã tạo đủ số hồ sơ.');
 const id=old?old.id:'LDM-'+key.slice(LDM_PROFILE_PREFIX.length,LDM_PROFILE_PREFIX.length+16);
 const avatar=p.avatar===undefined?(old&&old.avatar||''):ldmAvatar_(p.avatar);
 const profile={...data,id,avatar,created:old?old.created:Date.now()};
 if(avatar){const existing=props.getProperties();let used=Object.keys(existing).reduce((n,k)=>n+(k===key?0:Utilities.newBlob(k+existing[k]).getBytes().length),0);if(used+Utilities.newBlob(key+JSON.stringify(profile)).getBytes().length>385000)throw new Error('Kho ảnh đã đầy. Bạn vẫn có thể đăng hồ sơ không kèm ảnh.');}
 props.setProperty(key,JSON.stringify(profile));
 return {ok:true,profile:{...ldmPublic_(profile),phone:profile.phone,shareMode:profile.shareMode}};
}
function ldmInvite_(p){
 const own=ldmAuth_(p).value, otherRow=ldmFind_(p.target),other=otherRow&&otherRow.value,event=String(p.event||'');
 if(!other||own.id===other.id||!ldmCompat_(own,other,event))throw new Error('Hồ sơ hoặc nội dung không còn phù hợp.');
 if(own.phone===other.phone)throw new Error('Không thể gửi lời mời đến cùng số liên hệ.');
 const all=ldmAll_(LDM_INVITE_PREFIX),existing=all.find(x=>x.value.event===event&&((x.value.from===own.id&&x.value.to===other.id)||(x.value.to===own.id&&x.value.from===other.id))&&['pending','accepted'].includes(x.value.state));
 if(existing)return {ok:true,state:existing.value.state,message:'Hai hồ sơ đã có lời mời. Xem mục Lời mời của tôi.',session:ldmSession_(p)};
 if(all.filter(x=>x.value.from===own.id&&Date.now()-x.value.created<86400000).length>=10)throw new Error('Đã đạt giới hạn 10 lời mời trong 24 giờ.');
 if(all.length>=850)throw new Error('Hệ thống lời mời tạm đầy. Vui lòng liên hệ BTC.');
 const id='INV-'+Utilities.getUuid().replace(/-/g,'');
 const state=other.shareMode==='instant'?'accepted':'pending';
 const invitation={id,from:own.id,to:other.id,event,state,created:Date.now(),updated:Date.now()};
 ldmProps_().setProperty(LDM_INVITE_PREFIX+id,JSON.stringify(invitation));
 return {ok:true,state,message:state==='accepted'?'Đã kết nối! Hai bên có thể liên hệ qua Zalo.':'Đã gửi lời mời. Khi người nhận đồng ý, số Zalo sẽ hiện trong mục Lời mời.',session:ldmSession_(p)};
}
function ldmRespond_(p){
 const own=ldmAuth_(p).value,key=LDM_INVITE_PREFIX+String(p.invite||''),props=ldmProps_(),i=ldmParse_(props.getProperty(key));
 if(!i||![i.from,i.to].includes(own.id))throw new Error('Không tìm thấy lời mời.');
 const response=String(p.response||'');
 if(response==='accept'){
   const other=ldmFind_(i.from);
   if(i.to!==own.id||i.state!=='pending'||!other||!ldmCompat_(own,other.value,i.event))throw new Error('Không thể chấp nhận lời mời này.');
   i.state='accepted';
 }else if(response==='decline'){
   if(i.to!==own.id||i.state!=='pending')throw new Error('Không thể từ chối lời mời này.');i.state='declined';
 }else if(response==='cancel'){
   if(!['pending','accepted'].includes(i.state))throw new Error('Lời mời đã kết thúc.');i.state='cancelled';
 }else throw new Error('Thao tác không hợp lệ.');
 i.updated=Date.now();props.setProperty(key,JSON.stringify(i));
 return {ok:true,session:ldmSession_(p)};
}
function ldmHide_(p){
 const own=ldmAuth_(p);own.value.active=false;own.value.updated=Date.now();
 ldmProps_().setProperty(own.key,JSON.stringify(own.value));
 return {ok:true,session:ldmSession_(p)};
}
function ldmRoute_(p){
 const action=String(p.action||'');
 if(action==='matchList')return ldmList_();
 if(action==='matchSession')return ldmSession_(p);
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
   if(action==='matchSave')return ldmSave_(p);
   if(action==='matchInvite')return ldmInvite_(p);
   if(action==='matchRespond')return ldmRespond_(p);
   if(action==='matchHide')return ldmHide_(p);
   throw new Error('Yêu cầu tìm đồng đội không hợp lệ.');
 }finally{lock.releaseLock();}
}
