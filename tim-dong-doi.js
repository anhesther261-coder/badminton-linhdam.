(()=>{
'use strict';
const $=id=>document.getElementById(id);
const LEVELS=['Mới tập','Cơ bản','Trung bình','Khá','Nâng cao','Thi đấu phong trào'];
const STRENGTHS=['Cầu lưới','Tấn công','Phòng thủ','Điều cầu','Di chuyển','Phối hợp đánh đôi'];
const GOALS=["Cùng trình độ","Trình độ nhỉnh hơn","Tấn công tốt","Phòng thủ tốt","Cầu lưới tốt","Phối hợp đánh đôi tốt","Không yêu cầu, vui vẻ là chính"];
const OLD_GOALS=['Giao lưu, tích lũy kinh nghiệm','Học hỏi, cải thiện kỹ thuật','Thi đấu hết mình','Hướng tới thành tích'];
let avatarData='',avatarLoading=false,avatarVersion=0;
const KEY='ldm27_private_access';
let token='',pendingToken='',my=null,profiles=[],editing=false,newProfileMode=false,target=null,suggestionReady=false;
try{token=localStorage.getItem(KEY)||'';}catch(_){}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function button(text,cls,handler){const b=node('button',cls,text);b.type='button';b.addEventListener('click',handler);return b;}
function link(text,cls,href){const a=node('a',cls,text);a.href=href;return a;}
function externalZalo(phone){const a=link('Mở Zalo','btn solid','https://zalo.me/'+phone);a.target='_blank';a.rel='noopener noreferrer';return a;}
function message(el,text,error=false){el.hidden=!text;el.textContent=text||'';el.classList.toggle('error',error);}
function showMessage(text,error=false){message($('globalMessage'),text,error);}
function saveToken(v){token=v;try{if(v)localStorage.setItem(KEY,v);else localStorage.removeItem(KEY);}catch(_){}}
function randomToken(){return [...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function api(action,fields={}){
 const r=await fetch('/api/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
 const data=await r.json();if(!data.ok)throw Error(data.message||'Hệ thống chưa phản hồi. Vui lòng thử lại.');return data;
}
function showTab(which){
 const browse=which==='browse';$('browse').hidden=!browse;$('mine').hidden=browse;
 $('tabBrowse').classList.toggle('active',browse);$('tabMine').classList.toggle('active',!browse);
 $('tabBrowse').setAttribute('aria-selected',String(browse));$('tabMine').setAttribute('aria-selected',String(!browse));
 if(!browse){renderMine();if(token&&!editing)refreshSession(true);}
}
function addOptions(el,items){items.forEach(x=>el.append(new Option(x,x)));}
addOptions($('level'),LEVELS);addOptions($('filterLevel'),LEVELS);addOptions($('goal'),GOALS);
function choices(host,items,name,selected=[]){host.replaceChildren();items.forEach(item=>{
 const label=node('label','choice');const input=node('input');input.type='checkbox';input.name=name;input.value=item;input.checked=selected.includes(item);label.append(input,node('span','',item));host.append(label);
});}
function checked(name){return [...document.querySelectorAll('input[name="'+name+'"]:checked')].map(x=>x.value);}
function renderEvents(selected=[]){const gender=$('gender').value;const options=gender==='Nam'?['Đôi nam','Đôi nam nữ']:gender==='Nữ'?['Đôi nam nữ',...(selected.includes('Đôi nữ')?['Đôi nữ']:[])]:[];choices($('eventChoices'),options,'matchEvent',selected);if(!options.length)$('eventChoices').append(node('p','muted','Chọn giới tính trước.'));}
$('gender').addEventListener('change',()=>renderEvents());
choices($('strengthChoices'),STRENGTHS,'strength');
$('strengthChoices').addEventListener('change',e=>{if(e.target.checked&&checked('strength').length>3){e.target.checked=false;message($('formMessage'),'Chỉ chọn tối đa 3 sở trường.',true);}else message($('formMessage'),'');});
function tags(items,neutral=false){const box=node('div','tags');(items||[]).forEach(x=>box.append(node('span','tag'+(neutral?' neutral':''),x)));return box;}
function dataGroup(label,child){const box=node('div');box.append(node('span','mini-label',label),child);return box;}
function avatar(alias,photo){const box=node('div','avatar',Array.from(String(alias||'V'))[0].toLocaleUpperCase('vi-VN'));if(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(photo||'')&&photo.length<=3000){const img=node('img');img.src=photo;img.alt='';box.replaceChildren(img);}return box;}
function previewAvatar(){const box=$('avatarPreview');box.replaceChildren(...avatar($('alias').value||'🏸',avatarData).childNodes);$('removeAvatar').hidden=!avatarData;}
$('alias').addEventListener('input',previewAvatar);
$('removeAvatar').addEventListener('click',()=>{avatarVersion++;avatarLoading=false;avatarData='';$('avatarFile').value='';$('saveProfile').disabled=false;previewAvatar();message($('formMessage'),'');});
$('avatarFile').addEventListener('change',async()=>{
 const file=$('avatarFile').files[0];if(!file)return;const turn=++avatarVersion;avatarLoading=true;$('saveProfile').disabled=true;message($('formMessage'),'Đang xử lý ảnh…');
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Chọn ảnh JPG, PNG hoặc WEBP tối đa 5 MB.');
  const url=URL.createObjectURL(file);let img;
  try{img=new Image();img.src=url;await img.decode();}finally{URL.revokeObjectURL(url);}
  if(turn!==avatarVersion)return;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),side=Math.min(img.naturalWidth,img.naturalHeight);
  let data='';for(const size of [112,96,80,64,48]){canvas.width=canvas.height=size;ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);for(const q of [.8,.65,.5,.35,.2]){data=canvas.toDataURL('image/jpeg',q);if(data.length<=3000)break;}if(data.length<=3000)break;}
  if(data.length>3000||!data.startsWith('data:image/jpeg;base64,'))throw Error('Không thể nén ảnh. Hãy chọn ảnh khác hoặc bỏ qua.');
  avatarData=data;previewAvatar();message($('formMessage'),'');
 }catch(error){if(turn===avatarVersion){$('avatarFile').value='';message($('formMessage'),error.message||'Không đọc được ảnh.',true);}}
 finally{if(turn===avatarVersion){avatarLoading=false;$('saveProfile').disabled=false;}}
});
function heading(p){const top=node('div','profile-top'),text=node('div');text.append(node('h3','',p.alias),node('p','',p.age+' · '+p.gender));top.append(avatar(p.alias,p.avatar),text);return top;}
function filtered(){const age=$('filterAge').value,e=$('filterEvent').value,l=$('filterLevel').value,t=$('filterName').value.trim().toLocaleLowerCase('vi-VN');return profiles.filter(p=>(!age||p.age===age)&&(!e||p.events.includes(e))&&(!l||p.level===l)&&(!t||p.alias.toLocaleLowerCase('vi-VN').includes(t)));}
function renderProfiles(){
 renderSuggestions();const items=filtered(),host=$('profiles');host.replaceChildren();$('listCount').textContent=items.length+' hồ sơ phù hợp · '+profiles.filter(p=>!p.matched).length+' VĐV đang tìm đồng đội';
 if(!items.length){const empty=node('div','empty'),box=node('div');box.append(node('h3','',profiles.length?'Chưa có hồ sơ phù hợp':'Chưa có VĐV đăng hồ sơ'),node('p','',profiles.length?'Thử thay đổi bộ lọc hoặc tạo hồ sơ để người khác tìm thấy bạn.':'Hãy là người đầu tiên tạo hồ sơ và mời bạn bè cùng tìm đồng đội.'));box.append(button(my?'Hồ sơ của tôi':'Tạo hồ sơ tìm đồng đội','btn gold',()=>my?showTab('mine'):openEdit()));empty.append(box);host.append(empty);return;}
 items.forEach(p=>{
  const card=node('article','profile-card');card.append(heading(p),node('div','profile-level','Trình độ: '+p.level),dataGroup('MUỐN GHÉP',tags(p.events)),...(p.strengths?.length?[dataGroup('SỞ TRƯỜNG',tags(p.strengths,true))]:[]),dataGroup('MONG MUỐN ĐỒNG ĐỘI',node('p','goal-text',p.goal)));
  if(p.matched&&my&&my.profile.id===p.id)card.append(node('span','state ok','✓ Đã tìm được đồng đội'));
  if(my&&my.profile.id===p.id){const b=button('Hồ sơ của bạn','btn outline',()=>showTab('mine'));card.append(b);}
  else if(p.matched)card.append(node('span','state ok','✓ Đã tìm được đồng đội'));
  else card.append(button('Gửi lời mời','btn gold',()=>openInvite(p)));
  host.append(card);
 });
}
async function refreshList(){
 $('refreshList').disabled=true;
 try{const data=await api('matchList');profiles=Array.isArray(data.profiles)?data.profiles:[];suggestionReady=data.suggestionVersion>=2;renderProfiles();}
 catch(e){$('listCount').textContent='Chưa tải được hồ sơ.';showMessage(e.message,true);}
 finally{$('refreshList').disabled=false;}
}
function renderContact(phone){
 const box=node('div','contact-result');box.append(node('span','mini-label','SỐ ZALO ĐÃ ĐƯỢC ĐỒNG Ý CHIA SẺ'),node('span','number',phone),externalZalo(phone));return box;
}
function setSession(data){my=data;renderMine();renderProfiles();$('heroCreate').textContent='Hồ sơ & lời mời của tôi';}
async function refreshSession(silent=false){
 const sessionToken=token;if(!sessionToken)return;
 try{const data=await api('matchSession',{token:sessionToken});if(token===sessionToken)setSession(data);}
 catch(e){if(token===sessionToken&&!silent)showMessage(e.message,true);}
}
function openNewProfile(){openEdit(true);}
function openEdit(forceNew=false){
 newProfileMode=forceNew===true||!my;pendingToken='';editing=true;showTab('mine');
 const p=newProfileMode?null:my?.profile;$('editTitle').textContent=p?'Cập nhật hồ sơ':my?'Tạo hồ sơ mới':'Tạo hồ sơ tìm đồng đội đánh đôi';
 message($('newProfileNotice'),newProfileMode&&my?(my.profile.hasPin?'Hồ sơ mới được lưu riêng. Dùng PIN khác nếu sử dụng cùng số Zalo; bạn có thể đăng xuất và mở lại hồ sơ cũ bằng số Zalo và PIN.':'Hồ sơ mới được lưu riêng. Hồ sơ cũ chưa có PIN; hãy đóng biểu mẫu và tạo PIN cho hồ sơ cũ nếu muốn mở lại sau. Nếu dùng cùng số Zalo, hãy tạo PIN riêng cho hồ sơ mới.'):'');
 $('profileForm').reset();$('alias').value=p?.alias||'';$('age').value=p?.age||'';$('gender').value=p?.gender||'';$('level').value=p?.level||'';$('goal').replaceChildren(new Option('Chọn kiểu đồng đội bạn muốn',''));addOptions($('goal'),GOALS);if(p?.goal&&OLD_GOALS.includes(p.goal))addOptions($('goal'),[p.goal]);$('goal').value=p?.goal||'';avatarVersion++;avatarLoading=false;$('saveProfile').disabled=false;avatarData=p?.avatar||'';previewAvatar();$('phone').value=p?.phone||'';$('profilePin').required=!p?.hasPin;$('pinLabel').textContent=p?.hasPin?'Đổi PIN (nếu muốn)':'Tạo PIN riêng 6 số *';$('pinHint').textContent=p?.hasPin?'Để trống nếu giữ PIN cũ. Nếu đổi số Zalo, hãy nhập PIN mới.':'Ghi nhớ PIN để mở và sửa hồ sơ bằng số Zalo.';
 renderEvents(p?.events||[]);choices($('strengthChoices'),STRENGTHS,'strength',p?.strengths||[]);
 const mode=p?.shareMode||'instant';document.querySelector('input[name="shareMode"][value="'+mode+'"]').checked=true;
 message($('formMessage'),'');$('editBox').scrollIntoView({behavior:'smooth',block:'start'});
}
function closeEdit(){avatarVersion++;avatarLoading=false;editing=false;newProfileMode=false;pendingToken='';$('editBox').hidden=true;renderMine();}
function statusText(s){return {pending:'Chờ phản hồi',accepted:'Đã kết nối',declined:'Đã từ chối',cancelled:'Đã hủy'}[s]||'Không xác định';}
function stateBadge(s){return node('span','state '+(s==='accepted'?'ok':['declined','cancelled'].includes(s)?'closed':''),statusText(s));}
async function respond(i,response,buttonElement){
 buttonElement.disabled=true;
 try{const data=await api('matchRespond',{token,invite:i.id,response});setSession(data.session);if(response==='matched'||response==='reopen')await refreshList();showMessage(response==='matched'?'Đã tìm được đồng đội. Xin chân thành cảm ơn bạn!':response==='reopen'?'Đã mở lại trạng thái tìm đồng đội.':response==='accept'?'Đã đồng ý kết nối. Bạn có thể mở Zalo.':'Đã cập nhật lời mời.');}
 catch(e){showMessage(e.message,true);buttonElement.disabled=false;}
}
function renderMine(){
 $('signedOut').hidden=!!my||editing;$('signedIn').hidden=!my||editing;$('editBox').hidden=!editing;
 if(!my){$('unread').hidden=true;$('heroCreate').textContent='Tạo hồ sơ đánh đôi';return;}
 const p=my.profile,host=$('ownPanel');host.replaceChildren();
 const head=node('div','own-head'),info=node('div');info.append(node('h2','',p.alias),node('p','muted',p.age+' · '+p.level+' · '+(p.active?(p.matched?'Đã tìm được đồng đội':'Đang tìm đồng đội'):'Đã ẩn hồ sơ')));head.append(avatar(p.alias,p.avatar),info);
 host.append(head,dataGroup('NỘI DUNG MUỐN GHÉP',tags(p.events)),...(p.strengths?.length?[dataGroup('SỞ TRƯỜNG',tags(p.strengths,true))]:[]),dataGroup('MONG MUỐN ĐỒNG ĐỘI',node('p','goal-text',p.goal)),node('p','muted',p.shareMode==='instant'?'Mở số Zalo ngay khi bạn nhận lời mời phù hợp.':'Mở số Zalo sau khi bạn chấp nhận lời mời.'));
 const actions=node('div','own-actions');actions.append(button(p.active?'Sửa hồ sơ':'Mở lại hồ sơ','btn outline',openEdit),link('Đăng ký thi đấu','btn gold','dang-ky.html'));
 if(p.active)actions.append(button('Ẩn hồ sơ','btn outline',async()=>{if(!confirm('Ẩn hồ sơ khỏi danh sách tìm đồng đội? Bạn có thể mở lại sau.'))return;try{const data=await api('matchHide',{token});setSession(data.session);await refreshList();showMessage('Đã ẩn hồ sơ khỏi danh sách tìm đồng đội.');}catch(e){showMessage(e.message,true);}}));
 actions.append(button('Tạo hồ sơ mới','btn solid',openNewProfile),button('Đăng xuất','btn outline',()=>{saveToken('');my=null;editing=false;newProfileMode=false;pendingToken='';renderMine();renderProfiles();showMessage('Đã đăng xuất. Bạn có thể mở lại hồ sơ bằng số Zalo và PIN.');}));host.append(actions);
 const details=node('div','key-box');details.append(node('strong','','Mã hồ sơ: '+p.phone),node('p','muted',p.hasPin?'Dùng số Zalo và PIN riêng để mở hồ sơ trên thiết bị khác.':'Hồ sơ cũ chưa có PIN. Hãy cập nhật hồ sơ để tạo PIN 6 số.'));if(!p.hasPin)details.append(button('Tạo PIN','btn solid small',openEdit));host.append(details);
 const list=$('invites');list.replaceChildren();
 const incoming=my.invites.filter(i=>i.direction==='incoming'&&i.state==='pending').length;
 $('unread').hidden=!incoming;$('unread').textContent=incoming;
 if(!my.invites.length){const empty=node('div','empty'),box=node('div');box.append(node('h3','','Chưa có lời mời'),node('p','','Tìm hồ sơ phù hợp và gửi lời mời kết nối.'));box.append(button('Xem danh sách','btn gold',()=>showTab('browse')));empty.append(box);list.append(empty);return;}
 my.invites.forEach(i=>{
  const card=node('article','invite-card');const head=node('div','invite-head');head.append(node('h3','',i.other?.alias||'Hồ sơ không còn hoạt động'),(i.matchedByMe?node('span','state ok','✓ Đã ghép cặp thành công'):i.matchedByOther?node('span','state ok','Đồng đội đã xác nhận'):stateBadge(i.state)));card.append(head,node('p','',(i.direction==='incoming'?'Lời mời đến':'Lời mời đã gửi')+' · '+i.event+' · '+(i.other?.age||p.age)));
  if(i.phone)card.append(renderContact(i.phone),link('Quay lại đăng ký đôi','btn gold','dang-ky.html'));
  else if(i.state==='pending')card.append(node('p','','Số Zalo sẽ hiển thị sau khi người nhận chấp nhận.'));
  else if(i.state==='accepted')card.append(node('p','','Hồ sơ hiện đã ẩn hoặc không còn phù hợp.'));
  const actions=node('div','invite-actions');
  if(i.matchedByMe){card.append(node('p','contact-result','Đã tìm được đồng đội. Xin chân thành cảm ơn!'));actions.append(button('Tìm đồng đội lại','btn outline small',async e=>{if(confirm('Mở lại trạng thái tìm đồng đội?'))await respond(i,'reopen',e.currentTarget);}));}
  else if(i.state==='accepted'&&i.phone&&!p.matched&&(!i.other?.matched||i.matchedByOther)){actions.append(button('✓ Báo đã ghép cặp thành công','btn solid',async e=>{if(confirm('Xác nhận bạn và đồng đội đã thống nhất ghép cặp? Hồ sơ của bạn vẫn hiển thị với trạng thái đã tìm được đồng đội.'))await respond(i,'matched',e.currentTarget);}));}
  if(i.direction==='incoming'&&i.state==='pending'&&!p.matched&&!i.other?.matched){let accept,decline;accept=button('Chấp nhận','btn solid small',()=>respond(i,'accept',accept));decline=button('Từ chối','btn outline small',()=>respond(i,'decline',decline));actions.append(accept,decline);}
  if(['pending','accepted'].includes(i.state)&&!i.matchedByMe&&!i.matchedByOther){let cancel;cancel=button(i.state==='accepted'?'Ngừng kết nối':'Hủy lời mời','btn outline small',()=>respond(i,'cancel',cancel));actions.append(cancel);}
  card.append(actions);list.append(card);
 });
}
const MATCH_EVENTS=['Đôi nam','Đôi nam nữ'];
function matchGroup(a,b,event){
 if(!a?.active||!b?.active||a.id===b.id||a.matched||b.matched||!a.events.includes(event)||!b.events.includes(event))return '';
 const ages=[a.age,b.age],upper=ages.every(x=>['U16','U19'].includes(x)),junior=ages.every(x=>['U14','U16'].includes(x));
 if(event==='Đôi nam'&&a.gender==='Nam'&&b.gender==='Nam'&&(upper||junior))return ages.includes('U19')?'U19':ages.includes('U16')?'U16':'U14';
 if(event==='Đôi nam nữ'&&upper&&((a.gender==='Nam'&&b.gender==='Nữ')||(a.gender==='Nữ'&&b.gender==='Nam')))return ages.includes('U19')?'U19':'U16';
 return '';
}
function commonEvents(p){
 const own=my?.profile;
 if(!own||my.excludedProfileIds?.includes(p.id))return [];
 return MATCH_EVENTS.filter(e=>matchGroup(own,p,e)&&suggestionReady);
}
function renderSuggestions(){
 const own=my?.profile;
 for(const id of ['suggestBrowse','suggestMine']){
  const host=$(id),wasOpen=host.dataset.profileId===own?.id&&host.querySelector('details')?.open===true;
  host.replaceChildren();host.hidden=!own||!own.active||own.matched;
  if(host.hidden){delete host.dataset.profileId;continue;}
  host.dataset.profileId=own.id;
  const disclosure=node('details','suggest-disclosure');disclosure.open=wasOpen;
  const summary=node('summary','suggest-summary');summary.append(node('span','suggest-title','Đồng đội gợi ý cho bạn'),node('span','suggest-toggle-label',''));disclosure.append(summary);
  const content=node('div','suggest-content');disclosure.append(content);host.append(disclosure);
  if(!suggestionReady){content.append(node('p','muted','Đang cập nhật danh sách gợi ý. Hãy thử làm mới nếu chưa thấy kết quả.'));continue;}
  if(own.age==='U14')content.append(node('p','muted','U14 có thể ghép Đôi nam với U14 tại nhóm U14 (hoặc tự nguyện thi đấu U16), hoặc với U16 tại nhóm U16 nếu đủ điều kiện.'));
  content.append(node('p','muted','Tự động gợi ý theo nhu cầu đã đăng ký, không giới hạn trình độ. Cặp khác nhóm tuổi cần đáp ứng điều lệ ở nhóm thi đấu đề xuất.'));
  const events=MATCH_EVENTS.filter(e=>own.events.includes(e)&&(own.age!=='U14'||e==='Đôi nam'));
  if(!events.length){content.append(node('p','muted','Hãy cập nhật nhu cầu Đôi nam hoặc Đôi nam nữ để nhận gợi ý.'));continue;}
  for(const event of events){
   const items=profiles.filter(p=>commonEvents(p).includes(event)).sort((a,b)=>Number(b.age===own.age)-Number(a.age===own.age)||a.alias.localeCompare(b.alias,'vi'));
   const part=node('section','suggest-group');part.append(node('h3','',event+' · '+items.length+' gợi ý'));
   if(!items.length){part.append(node('p','muted','Chưa có hồ sơ phù hợp. Gợi ý sẽ cập nhật khi có VĐV mới.'));content.append(part);continue;}
   const list=node('div','suggest-grid');
   for(const p of items){
    const card=node('article','suggest-card');card.append(heading(p),node('p','suggest-age','Nhóm thi đấu đề xuất: '+matchGroup(own,p,event)),node('p','muted','Trình độ: '+p.level));
    const invite=my.invites?.find(i=>i.other?.id===p.id&&i.event===event&&['pending','accepted'].includes(i.state));
    card.append(invite?button('Xem lời mời','btn outline',()=>showTab('mine')):button('Gửi lời mời','btn gold',()=>openInvite(p,event)));list.append(card);
   }
   part.append(list);content.append(part);
  }
 }
}
function openInvite(p,preferredEvent){
 const dialog=$('inviteDialog'),body=$('inviteBody');target=p;$('inviteTitle').textContent='Gửi lời mời cho '+p.alias;body.replaceChildren();message($('inviteMessage'),'');
 if(!my){body.append(node('p','','Tạo hồ sơ tìm đồng đội của bạn trước khi gửi lời mời.'));body.append(button('Tạo hồ sơ','btn gold block',()=>{dialog.close();openEdit();}));}
 else if(my.profile.matched){body.append(node('p','','Bạn đã tìm được đồng đội. Bạn có thể mở lại trạng thái tìm đồng đội trong mục Lời mời của tôi.'),button('Xem lời mời của tôi','btn gold block',()=>{dialog.close();showTab('mine');}));}
 else if(!my.profile.active){body.append(node('p','','Hồ sơ của bạn đang ẩn. Hãy mở lại hồ sơ trước khi gửi lời mời.'),button('Mở lại hồ sơ','btn gold block',()=>{dialog.close();openEdit();}));}
 else{
  const options=commonEvents(p);
  if(!options.length){body.append(node('p','','Hai hồ sơ cần có nhu cầu, giới tính và nhóm tuổi thi đấu phù hợp. Hãy kiểm tra điều lệ và nhu cầu trong hồ sơ của mình.'),button('Cập nhật hồ sơ','btn outline block',()=>{dialog.close();openEdit();}));}
  else{
   body.append(node('p','','Chọn nội dung muốn kết nối. Khi lời mời được chấp nhận, hai bên sẽ thấy số Zalo đã đồng ý chia sẻ.'));
   const select=node('select');addOptions(select,options);if(options.includes(preferredEvent))select.value=preferredEvent;select.setAttribute('aria-label','Nội dung muốn ghép');
   const consent=node('label','checkline'),check=node('input');check.type='checkbox';consent.append(check,node('span','','Tôi đồng ý chia sẻ số Zalo liên hệ đã đăng ký khi lời mời được chấp nhận.'));
   const send=button('Gửi lời mời','btn gold block',async()=>{
    if(!check.checked){message($('inviteMessage'),'Vui lòng xác nhận chia sẻ số Zalo khi kết nối.',true);return;}
    send.disabled=true;
    try{
      const data=await api('matchInvite',{token,target:p.id,event:select.value});setSession(data.session);
      message($('inviteMessage'),data.message);body.replaceChildren();
      const connected=data.session.invites.find(i=>i.other?.id===p.id&&i.event===select.value&&i.phone);
      if(connected)body.append(renderContact(connected.phone),link('Đăng ký thi đấu','btn gold block','dang-ky.html'));
      body.append(button('Xem lời mời của tôi','btn outline block',()=>{dialog.close();showTab('mine');}));
    }catch(e){message($('inviteMessage'),e.message,true);send.disabled=false;}
   });
   const groupNote=node('p','suggest-age','Nhóm thi đấu đề xuất: '+matchGroup(my.profile,p,select.value)+' (cần đủ điều kiện theo điều lệ).');select.addEventListener('change',()=>{groupNote.textContent='Nhóm thi đấu đề xuất: '+matchGroup(my.profile,p,select.value)+' (cần đủ điều kiện theo điều lệ).';});body.append(select,groupNote,consent,send);
  }
 }
 dialog.showModal();
}
$('closeInvite').addEventListener('click',()=>$('inviteDialog').close());
$('tabBrowse').addEventListener('click',()=>showTab('browse'));
$('tabMine').addEventListener('click',()=>showTab('mine'));
$('heroCreate').addEventListener('click',()=>my?showTab('mine'):openEdit());$('createUnregistered').addEventListener('click',openNewProfile);$('newProfile').addEventListener('click',openNewProfile);$('closeEdit').addEventListener('click',closeEdit);
$('refreshList').addEventListener('click',refreshList);$('refreshMine').addEventListener('click',()=>refreshSession(false));
['filterAge','filterEvent','filterLevel'].forEach(id=>$(id).addEventListener('change',renderProfiles));$('filterName').addEventListener('input',renderProfiles);
$('profileForm').addEventListener('submit',async e=>{
 e.preventDefault();const events=checked('matchEvent'),strengths=checked('strength');
 if(avatarLoading)return;if(!events.length){message($('formMessage'),'Chọn ít nhất một nội dung muốn ghép.',true);return;}
 if(!$('publishConsent').checked){message($('formMessage'),'Vui lòng xác nhận quyền sử dụng và chia sẻ số Zalo.',true);return;}
 const creating=newProfileMode;const current=creating?null:my?.profile;
 const chosenToken=creating?(pendingToken||randomToken()):token;if(creating)pendingToken=chosenToken;
 const pin=$('profilePin').value;if(!pin&&(!current?.hasPin||$('phone').value.trim()!==current?.phone)){message($('formMessage'),'Tạo PIN 6 số để truy cập bằng số Zalo.',true);return;}
 const submit=$('saveProfile');submit.disabled=true;message($('formMessage'),'Đang lưu hồ sơ…');
 try{
  const saved=await api('matchSave',{token:chosenToken,pin,edit:creating?'no':'yes',alias:$('alias').value,age:$('age').value,gender:$('gender').value,events,level:$('level').value,strengths,goal:$('goal').value,avatar:avatarData,phone:$('phone').value,shareMode:document.querySelector('input[name="shareMode"]:checked').value,adultConsent:'yes',shareConsent:'yes'});
  saveToken(saved.token||chosenToken);if(creating)my=null;pendingToken='';editing=false;newProfileMode=false;await refreshSession(false);await refreshList();renderMine();showMessage('Đã đăng hồ sơ công khai! Dùng số Zalo và PIN để quản lý hồ sơ. Khi tìm được đồng đội, hãy đăng ký thi đấu đôi.');$('filterAge').value='';$('filterEvent').value='';$('filterLevel').value='';$('filterName').value='';renderProfiles();showTab('browse');window.scrollTo({top:0,behavior:'smooth'});
 }catch(e){message($('formMessage'),e.message,true);}
 finally{submit.disabled=false;}
});
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const form=$('loginForm'),submit=form.querySelector('button[type=submit]');submit.disabled=true;try{const data=await api('matchLogin',{phone:$('loginPhone').value,pin:$('loginPin').value});saveToken(data.token);$('loginPin').value='';editing=false;setSession(data);showMessage('Đã mở hồ sơ.');}catch(e){showMessage(e.message,true);}finally{submit.disabled=false;}});
$('legacyForm').addEventListener('submit',async e=>{e.preventDefault();const candidate=$('accessCode').value.trim().toLowerCase();if(!/^[0-9a-f]{64}$/.test(candidate)){showMessage('Mã truy cập gồm 64 ký tự chữ/số. Vui lòng kiểm tra lại.',true);return;}try{const data=await api('matchSession',{token:candidate});saveToken(candidate);$('accessCode').value='';editing=false;setSession(data);showMessage('Đã mở hồ sơ cũ. Hãy cập nhật để tạo PIN riêng.');if(!data.profile.hasPin)openEdit();}catch(e){showMessage(e.message,true);}});
refreshList();if(token)refreshSession(true);
setInterval(()=>{if(token&&!editing&&!document.hidden)refreshSession(true);},25000);
setInterval(()=>{if(token&&!editing&&!document.hidden&&!$('refreshList').disabled)refreshList();},60000);
})();