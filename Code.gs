/** Google Apps Script backend — LINH ĐÀM MỞ RỘNG – LINHDAM OPEN II 2027
 * Script Properties: SPREADSHEET_ID, ADMIN_KEY_BAOBINH, ADMIN_KEY_NHUNG, ADMIN_KEY_LAM, optional PROOF_FOLDER_ID.
 * Web App: Execute as Me; access Anyone.
 * Hồ sơ được tra cứu bằng số điện thoại; định danh nội bộ bằng số dòng + số điện thoại.
 */
const SHEET_NAME = 'DangKy2027';
const SPREADSHEET_ID_FALLBACK = '1NMa3vXGEbyWNqrv2cvXKp7zqqpLgudzuJbnXjh-xHH4';
const HEADERS = ['ThoiGian','HoVaTen','SoDienThoai','NoiDung','DongDoi','DonVi','GhiChu','ThanhToan','TrangThai','GhiChuBTC','AnhMinhChung','LePhi','NgaySinh','NhomTuoi','SDTDongDoi','MaCapDoi','TrangThaiCapDoi'];

function setup() {
  const ss = SpreadsheetApp.openById(getSpreadsheetId_());
  const sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Không tìm thấy tab "' + SHEET_NAME + '". Các tab hiện có: ' + ss.getSheets().map(s => s.getName()).join(', '));

  // Chuyển dữ liệu theo tên cột, giữ nguyên các trường còn dùng và loại bỏ cột cũ.
  const oldLastRow = sh.getLastRow();
  const oldLastCol = Math.max(sh.getLastColumn(), 1);
  const oldHeaders = sh.getRange(1, 1, 1, oldLastCol).getDisplayValues()[0].map(v => String(v || '').trim());
  const oldMap = {};
  oldHeaders.forEach((h, i) => { if (h && oldMap[h] === undefined) oldMap[h] = i; });
  const oldRows = oldLastRow > 1 ? sh.getRange(2, 1, oldLastRow - 1, oldLastCol).getValues() : [];
  const newRows = oldRows.map(row => HEADERS.map(h => oldMap[h] === undefined ? '' : row[oldMap[h]]));

  sh.clearContents();
  if (sh.getMaxColumns() < HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), HEADERS.length - sh.getMaxColumns());
  if (sh.getMaxColumns() > HEADERS.length) sh.deleteColumns(HEADERS.length + 1, sh.getMaxColumns() - HEADERS.length);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  if (newRows.length) sh.getRange(2, 1, newRows.length, HEADERS.length).setValues(newRows);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#BD1010').setFontColor('#FFFFFF');
  sh.getRange('C:C').setNumberFormat('@');
  sh.getRange('O:O').setNumberFormat('@');
  SpreadsheetApp.flush();
  return 'Đã chuẩn hóa ' + newRows.length + ' hồ sơ, còn đúng ' + HEADERS.length + ' cột: ' + ss.getUrl();
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  let result;
  try {
    const action = p.action || '';
    if (action === 'verifyRegistration') result = verifyRegistration_(p.phone, p.name, p.event, p.partner, p.since);
    else if (action === 'lookupByPhone') result = lookupByPhone_(p.phone);
    else if (action === 'latestByPhone') result = latestByPhone_(p.phone);
    else if (action === 'proofStatus') result = proofStatus_(p.row, p.phone);
    else if (action === 'publicList') result = publicList_();
    else if (action === 'partnerBoard') result = partnerBoard_();
    else if (action === 'ageUpStatus') result = {ok:true,enabled:true};
    else if (action === 'adminList') { requireAdmin_(p.key); result = adminList_(); }
    else result = {ok:false,message:'Yêu cầu không hợp lệ.'};
  } catch (err) { result = {ok:false,message:err.message}; }
  return output_(result, p.callback);
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const action = String(p.action || '').trim();
  let result;
  try {
    if (action === 'register' || (!action && p.Ho_va_ten && p.So_dien_thoai && p.fileData)) result = register_(p);
    else if (action === 'uploadProof') result = uploadProof_(p);
    else if (action === 'partnerRequest') result = partnerRequest_(p);
    else if (['matchList','matchSession','matchLogin','matchSave','matchInvite','matchRespond','matchHide'].includes(action)) result = ldmRoute_(p);
    else if (action === 'adminUpdate') { requireAdmin_(p.key); result = adminUpdate_(p); }
    else if (action === 'avatarDownload') { requireAdmin_(p.key); result = avatarDownload_(p); }
    else if (action === 'avatarUnpublish') { requireAdmin_(p.key); result = avatarUnpublish_(p); }
    else if (action === 'avatarSave') result = avatarSave_(p);
    else result = {ok:false,message:'Yêu cầu không hợp lệ: hệ thống không nhận diện được thao tác gửi.'};
  } catch (err) { result = {ok:false,message:err.message}; }
  if (p.responseFormat === 'json') return output_(result);
  const safe = JSON.stringify({type:'LDNV_RESPONSE',payload:result}).replace(/</g,'\\u003c');
  const html = '<!doctype html><meta charset="utf-8"><script>(function(){var msg='+safe+';try{window.top.postMessage(msg,"*");}catch(e){}try{window.parent.postMessage(msg,"*");}catch(e){}setTimeout(function(){try{window.top.postMessage(msg,"*");}catch(e){}},500);})();</script>';
  return HtmlService.createHtmlOutput(html);
}

function headerMap_(sh) {
  const headers = sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getDisplayValues()[0];
  const map = {};
  headers.forEach((h,i) => { const key=String(h||'').trim(); if(key && map[key]===undefined) map[key]=i+1; });
  return map;
}
function col_(map, name) {
  const c = map[name];
  if (!c) throw new Error('Google Sheet đang thiếu cột: '+name+'. Hãy chạy setup() trong Apps Script.');
  return c;
}
function readRecord_(row, map) {
  const v = name => row[col_(map,name)-1];
  return {
    date:v('ThoiGian'), name:v('HoVaTen'), phone:v('SoDienThoai'), event:v('NoiDung'),
    partner:v('DongDoi'), club:v('DonVi'), note:v('GhiChuBTC'), payment:v('ThanhToan'),
    status:v('TrangThai'), proofUrl:v('AnhMinhChung'), fee:Number(v('LePhi')||0),
    birthDate:v('NgaySinh'), ageGroup:v('NhomTuoi'), partnerPhone:v('SDTDongDoi'),
    pairCode:v('MaCapDoi'), pairStatus:pairStatusFor_({name:v('HoVaTen'),partner:v('DongDoi'),event:v('NoiDung'),ageGroup:v('NhomTuoi')})
  };
}
function writeRecord_(sh, map, rowNumber, record) {
  Object.keys(record).forEach(name => {
    const c = col_(map,name), cell = sh.getRange(rowNumber,c);
    if (name === 'SoDienThoai' || name === 'SDTDongDoi') {
      cell.setNumberFormat('@');
      cell.setValue(normalizePhone_(record[name]));
    } else cell.setValue(record[name]);
  });
}
function normalizePhone_(value) {
  let digits = String(value == null ? '' : value).replace(/\D/g,'');
  if (digits.length === 9) digits = '0' + digits;
  else if (digits.length === 11 && digits.startsWith('84')) digits = '0' + digits.slice(2);
  return digits;
}
function formatDate_(value) { return value instanceof Date ? value.toISOString() : value; }
function publicRecord_(r, rowNumber) {
  return {ok:true,recordRow:rowNumber,date:formatDate_(r.date),name:r.name,phone:r.phone,event:r.event,partner:r.partner,
    status:r.status,payment:r.payment,fee:r.fee,proofUrl:r.proofUrl};
}
function normalizeDuplicateText_(value) {
  return String(value||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/\s+/g,' ');
}

function doublesEvent_(event) { return String(event||'').split(' + ').map(x=>x.trim()).find(x=>x.startsWith('Đôi'))||''; }
function pairKey_(r) {
  const event=doublesEvent_(r.event), a=normalizeDuplicateText_(r.name), b=normalizeDuplicateText_(r.partner);
  if(!event||!a||!b||a===b)return '';
  return [String(r.ageGroup||'').trim(),event,[a,b].sort().join('|')].join('::');
}
function pairStatusFor_(r) { return !doublesEvent_(r.event)?'Không tham gia nội dung đôi':pairKey_(r)?'Đã đăng ký cặp':'Cần bổ sung thông tin đồng đội'; }

function register_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let proofFile = null;
  try {
    const sh = sheet_(), map = headerMap_(sh);
    const phone = normalizePhone_(p.So_dien_thoai);
    const name = String(p.Ho_va_ten||'').trim();
    const events = String(p.Noi_dung_thi_dau||'').split(' + ').map(x=>x.trim()).filter(Boolean);
    const event = events.join(' + ');
    const birthDate = String(p.Ngay_sinh||'').trim();
    const ageGroup = String(p.Nhom_tuoi||'').trim();
    const partner = String(p.Dong_doi||'').trim();
    const partnerPhone = normalizePhone_(p.SDT_dong_doi);
    const singles = events.filter(x=>x.startsWith('Đơn'));
    const doubles = events.filter(x=>x.startsWith('Đôi'));
    if (!name || phone.length<9 || phone.length>15 || !events.length) throw new Error('Vui lòng kiểm tra họ tên, số điện thoại và nội dung thi đấu.');
    if (events.length>2 || singles.length>1 || doubles.length>1) throw new Error('Mỗi vận động viên chỉ được đăng ký tối đa 01 nội dung đơn và 01 nội dung đôi.');
    if (!birthDate || !ageGroup) throw new Error('Thiếu năm sinh hoặc nhóm tuổi.');
    const allowedEvents=({"U14":["Đơn nam","Đôi nam"],"U16":["Đơn nam","Đơn nữ","Đôi nam","Đôi nam nữ"],"U19":["Đơn nam","Đôi nam","Đôi nam nữ"]})[ageGroup]||[];
    if(events.some(item=>!allowedEvents.includes(item))||new Set(events).size!==events.length)throw new Error('Nội dung thi đấu không phù hợp nhóm tuổi.');
    const from=String(p.Vuot_tuoi||'').trim();
    const achievement=String(p.Thanh_tich_vuot_tuoi||'').trim();
    const normalizeYear=value=>{const m=String(value||'').trim().match(/^([0-9]{4})(?:-[0-9]{2}-[0-9]{2})?$/);return m?Number(m[1]):0;};
    const normal=year=>year<=2027&&({U14:year>=2013,U16:year>=2011&&year<=2014,U19:year>=2008&&year<=2011})[ageGroup]===true;
    const elevated=year=>year<=2027&&((from==='U14'&&ageGroup==='U16'&&year>=2011)||(from==='U16'&&ageGroup==='U19'&&year>=2008));
    const eligible=year=>from?elevated(year):normal(year);
    if(!eligible(normalizeYear(birthDate)))throw new Error('Năm sinh chưa phù hợp với nhóm tuổi thi đấu.');
    if(from&&!achievement)throw new Error('Vui lòng ghi rõ giải đấu, nhóm tuổi và thành tích để BTC xác nhận.');
    if(doubles.length&&(from||p.Ngay_sinh_dong_doi)&&!eligible(normalizeYear(p.Ngay_sinh_dong_doi)))throw new Error('Năm sinh đồng đội chưa phù hợp với nhóm tuổi thi đấu.');
    let registrationNote=String(p.Ghi_chu||'');
    if(from){
      const marker='Đánh vượt tuổi: '+from+' → '+ageGroup;
      if(!registrationNote.includes(marker))registrationNote=marker+'; Thành tích: '+achievement+'; '+registrationNote;
    }
    if (doubles.length && (!partner || partnerPhone.length<9 || partnerPhone.length>15)) throw new Error('Nội dung đôi cần có họ tên và số điện thoại đồng đội.');
    if (doubles.length && partnerPhone===phone) throw new Error('Số điện thoại đồng đội phải khác số điện thoại của bạn.');
    if (!doubles.length && (partner || partnerPhone)) throw new Error('Chỉ nhập thông tin đồng đội khi đăng ký nội dung đôi.');

    const data = String(p.fileData||'');
    const m = data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) throw new Error('Vui lòng tải ảnh minh chứng JPG, PNG hoặc WEBP trước khi gửi đăng ký.');
    const bytes = Utilities.base64Decode(m[2]);
    if (!bytes.length || bytes.length>4*1024*1024) throw new Error('Ảnh minh chứng không hợp lệ hoặc vượt quá dung lượng 4 MB.');

    const props = PropertiesService.getScriptProperties();
    let folderId = props.getProperty('PROOF_FOLDER_ID'), folder;
    if (folderId) folder = DriveApp.getFolderById(folderId);
    else { folder = DriveApp.createFolder('Minh chung thanh toan - Linh Dam Open 2027'); props.setProperty('PROOF_FOLDER_ID',folder.getId()); }

    const existingRows = sh.getDataRange().getValues();
    if(doubles.length){
      const key=pairKey_({name,partner,event,ageGroup});
      if(!key)throw new Error('Hai VĐV trong cặp phải có họ tên riêng.');
      if(existingRows.slice(1).map(row=>readRecord_(row,map)).some(old=>pairKey_(old)===key&&!['Từ chối','Đã hủy'].includes(String(old.status))&&String(old.payment)!=='Hoàn tiền'))throw new Error('Cặp VĐV đã có hồ sơ cho nội dung và nhóm tuổi này. Không cần đăng ký hoặc thanh toán thêm; vui lòng liên hệ BTC nếu cần bổ sung nội dung đơn.');
    }
    const rowNumber = sh.getLastRow()+1;
    const ext = m[1]==='image/png'?'png':(m[1]==='image/webp'?'webp':'jpg');
    proofFile = folder.createFile(Utilities.newBlob(bytes,m[1],'VDV-'+rowNumber+'-'+Date.now()+'.'+ext));
    const fee = events.reduce((sum,item)=>sum+(item.startsWith('Đôi')?400000:200000),0);
    const pairCode=doubles.length?nextPairCode_():'';
    const pairStatus=doubles.length?'Đã đăng ký cặp':'Không tham gia nội dung đôi';
    const record = {
      ThoiGian:new Date(), HoVaTen:name, SoDienThoai:phone, NoiDung:event,
      DongDoi:partner, DonVi:p.Don_vi_cau_lac_bo||'', GhiChu:registrationNote,
      ThanhToan:'Chờ đối soát', TrangThai:'Đã tiếp nhận', GhiChuBTC:'',
      AnhMinhChung:proofFile.getUrl(), LePhi:fee, NgaySinh:birthDate, NhomTuoi:ageGroup,
      SDTDongDoi:partnerPhone, MaCapDoi:pairCode, TrangThaiCapDoi:pairStatus
    };
    writeRecord_(sh,map,rowNumber,record);
    SpreadsheetApp.flush();
    const saved = readRecord_(sh.getRange(rowNumber,1,1,sh.getLastColumn()).getValues()[0],map);
    let avatarToken='';try{avatarToken=avatarToken_(saved,true);}catch(_){}
    return {...publicRecord_(saved,rowNumber),pairCode:saved.pairCode,pairStatus:saved.pairStatus,birthDate:saved.birthDate,ageGroup:saved.ageGroup,avatarToken};
  } catch (err) {
    if (proofFile) { try { proofFile.setTrashed(true); } catch(cleanErr) {} }
    throw err;
  } finally { lock.releaseLock(); }
}
function nextPairCode_() { return 'PAIR27-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase(); }

function lookupByPhone_(phone) {
  phone = normalizePhone_(phone);
  if (!phone) throw new Error('Vui lòng nhập số điện thoại đã đăng ký.');
  const sh=sheet_(), map=headerMap_(sh), rows=sh.getDataRange().getValues(), records=[];
  for (let i=rows.length-1;i>=1;i--) {
    const r=readRecord_(rows[i],map);
    if (normalizePhone_(r.phone)===phone) records.push({
      recordRow:i+1,date:formatDate_(r.date),name:r.name,phone:r.phone,event:r.event,partner:r.partner,
      partnerPhone:r.partnerPhone,club:r.club,payment:r.payment,status:r.status,note:r.note,fee:r.fee,
      birthDate:r.birthDate,ageGroup:r.ageGroup,pairCode:r.pairCode,pairStatus:r.pairStatus,partnerInterest:partnerInterest_(rows[i][col_(map,'GhiChu')-1])
    });
  }
  return records.length?{ok:true,records}:{ok:false,message:'Không tìm thấy hồ sơ theo số điện thoại này. Vui lòng kiểm tra lại hoặc liên hệ Ban tổ chức.'};
}
function verifyRegistration_(phone,name,event,partner,since) {
  phone=normalizePhone_(phone);
  const n=normalizeDuplicateText_(name), e=normalizeDuplicateText_(event), p=normalizeDuplicateText_(partner);
  const submittedAt=Number(since||0);
  if (!phone||!n||!e) return {ok:false,message:'Thiếu thông tin để kiểm tra hồ sơ.'};
  const sh=sheet_(), map=headerMap_(sh), rows=sh.getDataRange().getValues();
  for (let i=rows.length-1;i>=1;i--) {
    const r=readRecord_(rows[i],map);
    if (normalizePhone_(r.phone)!==phone || normalizeDuplicateText_(r.name)!==n ||
        normalizeDuplicateText_(r.event)!==e || normalizeDuplicateText_(r.partner)!==p) continue;
    const recordTime=r.date instanceof Date?r.date.getTime():new Date(r.date).getTime();
    if (submittedAt && (!Number.isFinite(recordTime)||recordTime<submittedAt-15000)) continue;
    return {ok:true,verified:true,recordRow:i+1,date:formatDate_(r.date),name:r.name,event:r.event,partner:r.partner,status:r.status,payment:r.payment,fee:r.fee};
  }
  return {ok:false,message:'Hệ thống chưa tìm thấy hồ sơ vừa gửi.'};
}
function latestByPhone_(phone) {
  phone=normalizePhone_(phone);
  if (!phone) throw new Error('Thiếu số điện thoại.');
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  for (let i=rows.length-1;i>=1;i--) {
    const r=readRecord_(rows[i],map);
    if (normalizePhone_(r.phone)===phone) return {ok:true,recordRow:i+1,name:r.name,event:r.event,partner:r.partner,date:formatDate_(r.date),fee:r.fee,status:r.status,payment:r.payment};
  }
  return {ok:false,message:'Chưa tìm thấy hồ sơ vừa gửi.'};
}
function proofStatus_(row,phone) {
  const sh=sheet_(),map=headerMap_(sh);
  row=Number(row); phone=normalizePhone_(phone);
  if (!Number.isInteger(row)||row<2||row>sh.getLastRow()) return {ok:false,action:'uploadProof',message:'Thông tin hồ sơ không hợp lệ.'};
  const r=readRecord_(sh.getRange(row,1,1,sh.getLastColumn()).getValues()[0],map);
  if (normalizePhone_(r.phone)!==phone) return {ok:false,action:'uploadProof',message:'Không tìm thấy hồ sơ phù hợp.'};
  return {ok:!!r.proofUrl,action:'uploadProof',url:r.proofUrl||'',message:r.proofUrl?'Đã nhận ảnh thanh toán.':'Chưa tìm thấy ảnh thanh toán.'};
}
function publicList_() {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  const athletes=rows.slice(1).map(row=>readRecord_(row,map)).filter(r=>String(r.payment||'').trim()==='Đã thanh toán'&&String(r.status||'').trim()==='Đăng ký thành công').map(r=>({
    name:String(r.name||'').trim(),ageGroup:String(r.ageGroup||'').trim(),event:String(r.event||'').trim()
  })).filter(r=>r.name&&r.ageGroup&&r.event);
  return {ok:true,athletes};
}
function adminList_() {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  let avatars={};try{avatars=avatarIndex_();}catch(_){}
  return {ok:true,headers:HEADERS,rows:rows.slice(1).map((row,i)=>{
    const r=readRecord_(row,map);
    return {recordRow:i+2,date:formatDate_(r.date),name:r.name,phone:r.phone,event:r.event,partner:r.partner,
      partnerPhone:r.partnerPhone,ageGroup:r.ageGroup,birthDate:r.birthDate,pairCode:r.pairCode,pairStatus:r.pairStatus,
      payment:r.payment,status:r.status,note:r.note,proofUrl:r.proofUrl,fee:r.fee,avatarStatus:avatarStatus_(r,avatars),avatarPublic:avatarPublic_(r,avatars)};
  })};
}
function adminUpdate_(p) {
  const sh=sheet_(),map=headerMap_(sh),row=Number(p.row),phone=normalizePhone_(p.phone);
  if (!Number.isInteger(row)||row<2||row>sh.getLastRow()) throw new Error('Hồ sơ không còn tồn tại. Vui lòng tải lại danh sách.');
  const r=readRecord_(sh.getRange(row,1,1,sh.getLastColumn()).getValues()[0],map);
  if (!phone||normalizePhone_(r.phone)!==phone||normalizeDuplicateText_(r.name)!==normalizeDuplicateText_(p.name)||formatDate_(r.date)!==String(p.date||'')) throw new Error('Hồ sơ đã thay đổi vị trí hoặc thông tin. Vui lòng tải lại danh sách trước khi cập nhật.');
  if (p.payment) sh.getRange(row,col_(map,'ThanhToan')).setValue(p.payment);
  if (p.payment==='Đã thanh toán'&&!p.status) sh.getRange(row,col_(map,'TrangThai')).setValue('Đăng ký thành công');
  if (p.status) sh.getRange(row,col_(map,'TrangThai')).setValue(p.status);
  if (p.note!==undefined) sh.getRange(row,col_(map,'GhiChuBTC')).setValue(p.note);
  return {ok:true,message:'Đã cập nhật hồ sơ của '+r.name+'.'};
}

function uploadProof_(p) {
  const row=Number(p.row),phone=normalizePhone_(p.phone),data=String(p.fileData||'');
  if (!row||!phone||!data) throw new Error('Thiếu thông tin hồ sơ hoặc ảnh thanh toán.');
  const sh=sheet_(),map=headerMap_(sh);
  if (!Number.isInteger(row)||row<2||row>sh.getLastRow()) throw new Error('Không tìm thấy hồ sơ phù hợp để gắn ảnh thanh toán.');
  const r=readRecord_(sh.getRange(row,1,1,sh.getLastColumn()).getValues()[0],map);
  if (normalizePhone_(r.phone)!==phone) throw new Error('Không tìm thấy hồ sơ phù hợp để gắn ảnh thanh toán.');
  const m=data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new Error('Định dạng ảnh không hợp lệ. Chỉ nhận JPG, PNG hoặc WEBP.');
  const bytes=Utilities.base64Decode(m[2]);
  if (bytes.length>4*1024*1024) throw new Error('Ảnh vượt quá dung lượng 4 MB.');
  const props=PropertiesService.getScriptProperties();
  let folderId=props.getProperty('PROOF_FOLDER_ID'),folder;
  if (folderId) folder=DriveApp.getFolderById(folderId);
  else {folder=DriveApp.createFolder('Minh chung thanh toan - Linh Dam Open 2027');props.setProperty('PROOF_FOLDER_ID',folder.getId());}
  const ext=m[1]==='image/png'?'png':(m[1]==='image/webp'?'webp':'jpg');
  const file=folder.createFile(Utilities.newBlob(bytes,m[1],'VDV-'+row+'-'+Date.now()+'.'+ext));
  sh.getRange(row,col_(map,'AnhMinhChung')).setValue(file.getUrl());
  return {ok:true,action:'uploadProof',url:file.getUrl()};
}
function getSpreadsheetId_() {
  return PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || SPREADSHEET_ID_FALLBACK;
}
function sheet_() {
  const sh=SpreadsheetApp.openById(getSpreadsheetId_()).getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Chưa có sheet. Hãy chạy setup().');
  return sh;
}
function requireAdmin_(key) {
  const props = PropertiesService.getScriptProperties();
  const entered = String(key || '');
  const admins = [
    ['Bảo Bình', 'ADMIN_KEY_BAOBINH'],
    ['Cẩm Nhung', 'ADMIN_KEY_NHUNG'],
    ['Bảo Lâm', 'ADMIN_KEY_LAM']
  ];
  if (!entered) throw new Error('Mã quản trị không chính xác.');
  for (const [name, property] of admins) {
    const expected = props.getProperty(property);
    if (expected && entered === expected) return name;
  }
  throw new Error('Mã quản trị không chính xác.');
}
function output_(obj,callback) {
  const json=JSON.stringify(obj);
  if (callback&&/^[A-Za-z_$][\w$]*$/.test(callback)) return ContentService.createTextOutput(callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
// Ghép cặp: yêu cầu được BTC xác minh; không sửa hồ sơ hoặc lệ phí tự động.
const PARTNER_REQUEST_SHEET = 'YeuCauGhepCap';
const PARTNER_REQUEST_HEADERS = ['Mã yêu cầu','Thời gian','Dòng hồ sơ','Ngày đăng ký','Họ tên VĐV','SĐT liên hệ','Nhóm tuổi','Nội dung muốn ghép','Nhu cầu','Trạng thái BTC','Ghi chú BTC'];
function eligiblePartnerEvents_(r) {
  const items=String(r.event||'').split(' + ').map(x=>x.trim());
  if(items.some(x=>x.startsWith('Đôi'))) return [];
  if(items.includes('Đơn nam')) return ['Đôi nam','Đôi nam nữ'];
  if(items.includes('Đơn nữ')) return ['Đôi nữ','Đôi nam nữ'];
  return [];
}
function partnerInterest_(raw) {
  const note=String(raw||'');
  if(!/Nhu cầu tìm đồng đội:\s*Có(?:;|$)/i.test(note)) return '';
  const match=note.match(/Nội dung muốn ghép:\s*(Đôi nam nữ|Đôi nam|Đôi nữ)(?:;|$)/i);
  return match ? match[1] : 'Chưa chọn nội dung';
}
function partnerRequestSheet_(create) {
  const ss=SpreadsheetApp.openById(getSpreadsheetId_());
  let sh=ss.getSheetByName(PARTNER_REQUEST_SHEET);
  if(!sh && create){
    sh=ss.insertSheet(PARTNER_REQUEST_SHEET);
    sh.getRange(1,1,1,PARTNER_REQUEST_HEADERS.length).setValues([PARTNER_REQUEST_HEADERS]).setFontWeight('bold').setBackground('#07552f').setFontColor('#ffffff');
    sh.setFrozenRows(1); sh.getRange('F:F').setNumberFormat('@');
  }
  return sh;
}
function partnerRequest_(p) {
  const lock=LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sh=sheet_(), map=headerMap_(sh), row=Number(p.row), phone=normalizePhone_(p.phone);
    if(!Number.isInteger(row)||row<2||row>sh.getLastRow()||!phone) throw new Error('Hồ sơ không hợp lệ. Vui lòng tra cứu lại.');
    const r=readRecord_(sh.getRange(row,1,1,sh.getLastColumn()).getValues()[0],map);
    if(normalizePhone_(r.phone)!==phone||normalizeDuplicateText_(r.name)!==normalizeDuplicateText_(p.name)||String(formatDate_(r.date))!==String(p.date||'')) throw new Error('Thông tin hồ sơ đã thay đổi. Vui lòng tra cứu lại.');
    const kind=String(p.kind||''), event=String(p.event||'');
    const eligible=eligiblePartnerEvents_(r);
    if(!eligible.length) throw new Error('Hồ sơ đã đăng ký nội dung đôi; vui lòng liên hệ BTC nếu cần thay đổi.');
    if(!['find','withdraw'].includes(kind)||!eligible.includes(event)||p.consent!=='yes') throw new Error('Vui lòng chọn nội dung phù hợp và xác nhận yêu cầu.');
    const requests=partnerRequestSheet_(true), rows=requests.getDataRange().getValues();
    const label=kind==='find'?'Tìm đồng đội':'Rút nhu cầu';
    const existing=rows.slice(1).reverse().find(x=>String(x[3])===String(formatDate_(r.date))&&normalizePhone_(x[5])===phone&&normalizeDuplicateText_(x[4])===normalizeDuplicateText_(r.name)&&String(x[7])===event);
    if(existing&&existing[8]===label&&['Chờ BTC xác minh','Đã xác nhận nhu cầu','Đã rút'].includes(existing[9])) return {ok:true,requestCode:existing[0],message:'Yêu cầu này đã được ghi nhận. BTC sẽ liên hệ xác minh.'};
    const code='MATCH27-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase();
    const next=requests.getLastRow()+1;
    requests.getRange(next,4).setNumberFormat('@'); requests.getRange(next,6).setNumberFormat('@');
    const safeText=v=>{const s=String(v||'');return /^[=+@-]/.test(s)?"'"+s:s;};
    requests.getRange(next,1,1,11).setValues([[code,new Date(),row,safeText(formatDate_(r.date)),safeText(r.name),phone,String(r.ageGroup||''),event,label,'Chờ BTC xác minh','']]);
    SpreadsheetApp.flush();
    return {ok:true,requestCode:code,message:'BTC đã tiếp nhận yêu cầu. BTC sẽ xác minh và hỗ trợ kết nối; hồ sơ và lệ phí chưa thay đổi.'};
  } finally {lock.releaseLock();}
}
function partnerBoard_() {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  const requestSheet=partnerRequestSheet_(false);
  const requests=requestSheet?requestSheet.getDataRange().getValues().slice(1):[];
  const counts={};
  ['U14','U16','U19'].forEach(age=>['Đôi nam','Đôi nữ','Đôi nam nữ','Chưa chọn nội dung'].forEach(event=>counts[age+'|'+event]=0));
  for(let i=1;i<rows.length;i++){
    const r=readRecord_(rows[i],map), eligible=eligiblePartnerEvents_(r);
    if(!eligible.length||r.payment!=='Đã thanh toán'||r.status!=='Đăng ký thành công')continue;
    const matching=requests.filter(x=>String(x[3])===String(formatDate_(r.date))&&normalizePhone_(x[5])===normalizePhone_(r.phone)&&normalizeDuplicateText_(x[4])===normalizeDuplicateText_(r.name));
    const approved=matching.reverse().find(x=>['Đã xác nhận nhu cầu','Đã rút','Đã ghép cặp'].includes(x[9]));
    const initial=partnerInterest_(rows[i][col_(map,'GhiChu')-1]);
    const event=approved?(approved[9]==='Đã xác nhận nhu cầu'&&approved[8]==='Tìm đồng đội'?String(approved[7]):''):initial;
    if(!event||(!eligible.includes(event)&&event!=='Chưa chọn nội dung'))continue;
    const key=r.ageGroup+'|'+event;if(Object.prototype.hasOwnProperty.call(counts,key))counts[key]++;
  }
  return {ok:true,groups:Object.entries(counts).map(([key,count])=>{const [ageGroup,event]=key.split('|');return {ageGroup,event,count};})};
}

/** Private poster photos; no changes to the existing registration sheet or setup(). */
const AVATAR_SHEET = 'AnhVDV2027';
const AVATAR_HEADERS = ['RecordKey','Slot','TokenHash','FileId','ConsentAt','ConsentText','UpdatedAt','PublicConsentAt','PublicThumbnail'];
function avatarHash_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value),Utilities.Charset.UTF_8)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
}
function avatarKey_(r) {
  return avatarHash_(JSON.stringify([formatDate_(r.date),normalizePhone_(r.phone),String(r.name||'').trim(),String(r.event||'').trim(),String(r.partner||'').trim()]));
}
function avatarSlots_(r) { return doublesEvent_(r.event)&&String(r.partner||'').trim()?['1','2']:['1']; }
function avatarSheet_(create) {
  const props=PropertiesService.getScriptProperties(),id=props.getProperty('AVATAR_PRIVATE_SHEET_ID');
  if(id){
    const sh=SpreadsheetApp.openById(id).getSheetByName(AVATAR_SHEET);
    if(create&&sh.getLastColumn()<AVATAR_HEADERS.length)sh.getRange(1,8,1,2).setValues([AVATAR_HEADERS.slice(7)]);
    return sh;
  }
  if(!create)return null;
  const ss=SpreadsheetApp.create('LINHDAM OPEN II - Du lieu anh poster rieng tu');
  const sh=ss.getSheets()[0];sh.setName(AVATAR_SHEET);
  sh.getRange(1,1,1,AVATAR_HEADERS.length).setValues([AVATAR_HEADERS]);sh.setFrozenRows(1);
  props.setProperty('AVATAR_PRIVATE_SHEET_ID',ss.getId());
  return sh;
}
function avatarIndex_() {
  const sh=avatarSheet_(false), index={};
  if(!sh||sh.getLastRow()<2)return index;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,Math.min(sh.getLastColumn(),AVATAR_HEADERS.length)).getValues();
  rows.forEach((v,i)=>{index[String(v[0])+':'+String(v[1])]={row:i+2,token:String(v[2]||''),file:String(v[3]||''),publicConsent:!!v[7],thumb:String(v[8]||'')};});
  return index;
}
function avatarStatus_(r,index) {
  const key=avatarKey_(r),out={};
  avatarSlots_(r).forEach(slot=>{out[slot]=!!(index[key+':'+slot]||{}).file;});
  return out;
}
function avatarPublic_(r,index) {
  const key=avatarKey_(r),out={};
  avatarSlots_(r).forEach(slot=>{
    const v=index[key+':'+slot];
    if(v&&v.file&&v.publicConsent&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v.thumb)&&v.thumb.length<=11000)out[slot]=v.thumb;
  });
  return out;
}
function avatarRecord_(p) {
  const sh=sheet_(),map=headerMap_(sh),phone=normalizePhone_(p.phone);
  const row=Number(p.row);
  if(!phone||!Number.isInteger(row)||row<2||row>sh.getLastRow())throw new Error('Hồ sơ không hợp lệ.');
  const r=readRecord_(sh.getRange(row,1,1,sh.getLastColumn()).getValues()[0],map);
  if(normalizePhone_(r.phone)!==phone||String(r.name||'').trim()!==String(p.name||'').trim()||String(formatDate_(r.date))!==String(p.date||''))throw new Error('Thông tin hồ sơ đã thay đổi. Vui lòng tra cứu lại.');
  // Only a real athlete slot is permitted; never infer the slot from a filename.
  const slot=String(p.slot||'');
  if(!avatarSlots_(r).includes(slot))throw new Error('VĐV không hợp lệ.');
  return {r,slot,key:avatarKey_(r)};
}
// Issue a server-side bearer capability only in the original registration response.
function avatarToken_(r,create) {
  const props=PropertiesService.getScriptProperties();
  let secret=props.getProperty('AVATAR_SIGNING_SECRET');
  if(!secret&&create){secret=Utilities.getUuid()+Utilities.getUuid();props.setProperty('AVATAR_SIGNING_SECRET',secret);}
  if(!secret)return '';
  return Utilities.computeHmacSha256Signature('poster-v1:'+avatarKey_(r),secret)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
}
function avatarImage_(value) {
  const m=String(value||'').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!m||m[2].length>4194304)throw new Error('Chỉ nhận JPG, PNG hoặc WEBP tối đa 3 MB.');
  const bytes=Utilities.base64Decode(m[2]), b=i=>bytes[i]&255;
  const jpg=b(0)===255&&b(1)===216&&b(2)===255;
  const png=[137,80,78,71,13,10,26,10].every((x,i)=>b(i)===x);
  const webp=[82,73,70,70].every((x,i)=>b(i)===x)&&[87,69,66,80].every((x,i)=>b(8+i)===x);
  if(bytes.length<16||bytes.length>3*1024*1024||!(m[1]==='image/jpeg'?jpg:m[1]==='image/png'?png:webp))throw new Error('Ảnh không hợp lệ.');
  return {bytes,type:m[1],ext:m[1]==='image/jpeg'?'jpg':m[1].split('/')[1]};
}
function avatarSave_(p) {
  if(p.consent!=='yes'||!(/^[a-f0-9]{64}$/i.test(String(p.token||''))))throw new Error('Cần mã cập nhật riêng và xác nhận quyền sử dụng ảnh.');
  const image=avatarImage_(p.fileData);
  const publicConsent=p.publicConsent==='yes';
  const thumb=publicConsent?String(p.publicThumbnail||''):'';
  if(publicConsent&&(!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(thumb)||thumb.length>11000))throw new Error('Ảnh đại diện công khai chưa hợp lệ. Vui lòng chọn lại hoặc bỏ tích công khai.');
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  let file=null;
  try {
    const {r,key,slot}=avatarRecord_(p);
    if(avatarToken_(r,false)!==String(p.token).toLowerCase())throw new Error('Phiên gửi ảnh không hợp lệ.');
    const sh=avatarSheet_(true),current=avatarIndex_()[key+':'+slot];
    const props=PropertiesService.getScriptProperties();
    let folderId=props.getProperty('AVATAR_PRIVATE_FOLDER_ID'),folder;
    if(folderId)folder=DriveApp.getFolderById(folderId);
    else {folder=DriveApp.createFolder('LINHDAM OPEN II - Anh poster rieng tu');props.setProperty('AVATAR_PRIVATE_FOLDER_ID',folder.getId());}
    // Do not grant public or link-based access.
    file=folder.createFile(Utilities.newBlob(image.bytes,image.type,'avatar-'+Utilities.getUuid()+'.'+image.ext));
    const consent='Đồng ý BTC sử dụng ảnh để thiết kế và đăng tải poster xác nhận tham gia LINHDAM OPEN II; xác nhận đã có sự đồng ý của VĐV và phụ huynh/người giám hộ nếu VĐV chưa đủ 18 tuổi.';
    const now=new Date();
    if(current)sh.getRange(current.row,4,1,6).setValues([[file.getId(),now,consent,now,publicConsent?now:'',thumb]]);
    else sh.appendRow([key,slot,'',file.getId(),now,consent,now,publicConsent?now:'',thumb]);
    SpreadsheetApp.flush();
    file=null;
    if(current&&current.file){try{DriveApp.getFileById(current.file).setTrashed(true);}catch(_){}}
    return {ok:true,message:'Đã lưu ảnh VĐV.'};
  } finally {if(file){try{file.setTrashed(true);}catch(_){}}lock.releaseLock();}
}
function avatarDownload_(p) {
  const {key,slot}=avatarRecord_(p),current=avatarIndex_()[key+':'+slot];
  if(!current||!current.file)throw new Error('VĐV chưa gửi ảnh.');
  const blob=DriveApp.getFileById(current.file).getBlob(),type=blob.getContentType();
  if(!['image/jpeg','image/png','image/webp'].includes(type))throw new Error('Ảnh không hợp lệ.');
  return {ok:true,type,data:Utilities.base64Encode(blob.getBytes())};
}

function avatarUnpublish_(p) {
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    const {key,slot}=avatarRecord_(p),sh=avatarSheet_(false),v=avatarIndex_()[key+':'+slot];
    if(v&&sh.getLastColumn()>=9){sh.getRange(v.row,8,1,2).clearContent();SpreadsheetApp.flush();}
    return {ok:true,message:'Đã gỡ ảnh khỏi danh sách công khai.'};
  }finally{lock.releaseLock();}
}
