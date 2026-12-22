/** Google Apps Script backend — Giải cầu lông Linh Đàm – Ngọc Vân 2027
 * Script Properties: SPREADSHEET_ID, ADMIN_KEY, optional PROOF_FOLDER_ID.
 * Web App: Execute as Me; access Anyone.
 */
const SHEET_NAME = 'DangKy2027';
const SPREADSHEET_ID_FALLBACK = '1NMa3vXGEbyWNqrv2cvXKp7zqqpLgudzuJbnXjh-xHH4';
const HEADERS = ['MaDangKy','ThoiGian','HoVaTen','SoDienThoai','NoiDung','TrinhDo','DongDoi','DonVi','GhiChu','ThanhToan','TrangThai','GhiChuBTC','AnhMinhChung','Email','LePhi','EmailXacNhanLuc','EmailTiepNhanLuc','NgaySinh','NhomTuoi','SDTDongDoi','MaCapDoi','TrangThaiCapDoi'];
const CODE_PREFIX = 'LDNV27-';
const CODE_PATTERN = /^LDNV27-[A-Z0-9]{8}$/;

function setup() {
  const id = getSpreadsheetId_();
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Không tìm thấy tab "' + SHEET_NAME + '" trong Google Sheet cũ. Các tab hiện có: ' + ss.getSheets().map(s => s.getName()).join(', '));
  ensureHeaders_(sh);
  sh.setFrozenRows(1);
  sh.getRange(1,1,1,sh.getLastColumn()).setFontWeight('bold').setBackground('#BD1010').setFontColor('#FFFFFF');
  migrateLegacyRegistrationCodes_(sh);
  return 'Đã sẵn sàng: ' + ss.getUrl();
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  let result;
  try {
    const action = p.action || '';
    if (action === 'lookup') result = lookup_(p.code, p.phone);
    else if (action === 'verifyRegistration') result = verifyRegistration_(p.phone, p.name, p.event, p.partner, p.since);
    else if (action === 'lookupByPhone') result = lookupByPhone_(p.phone);
    else if (action === 'latestByPhone') result = latestByPhone_(p.phone);
    else if (action === 'proofStatus') result = proofStatus_(p.code, p.phone);
    else if (action === 'publicList') result = publicList_();
    else if (action === 'adminList') { requireAdmin_(p.key); result = adminList_(); }
    else result = {ok:false,message:'Yêu cầu không hợp lệ.'};
  } catch(err) { result = {ok:false,message:err.message}; }
  return output_(result, p.callback);
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const action = String(p.action || '').trim();
  let result;
  try {
    if (action === 'register' || (!action && p.Ho_va_ten && p.So_dien_thoai && p.fileData)) result = register_(p);
    else if (action === 'uploadProof') result = uploadProof_(p);
    else if (action === 'adminUpdate') { requireAdmin_(p.key); result = adminUpdate_(p); }
    else result = {ok:false,message:'Yêu cầu không hợp lệ: hệ thống không nhận diện được thao tác gửi.'};
  } catch(err) { result = {ok:false,message:err.message}; }
  const safe = JSON.stringify({type:'LDNV_RESPONSE',payload:result}).replace(/</g,'\\u003c');
  const html = '<!doctype html><meta charset="utf-8"><script>(function(){var msg='+safe+';try{window.top.postMessage(msg,"*");}catch(e){}try{window.parent.postMessage(msg,"*");}catch(e){}setTimeout(function(){try{window.top.postMessage(msg,"*");}catch(e){}},500);})();</script>';
  return HtmlService.createHtmlOutput(html);
}

/* Header-based access: column order in Google Sheets no longer matters. */
function headerMap_(sh) {
  const headers = sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getDisplayValues()[0];
  const map = {};
  headers.forEach((h,i) => { const key=String(h||'').trim(); if(key && map[key]===undefined) map[key]=i+1; });
  return map;
}
function col_(map, name) {
  const c=map[name];
  if(!c) throw new Error('Google Sheet đang thiếu cột: '+name+'. Hãy chạy setup() trong Apps Script.');
  return c;
}
function readRecord_(row, map) {
  const v=name=>row[col_(map,name)-1];
  return {
    code:v('MaDangKy'), date:v('ThoiGian'), name:v('HoVaTen'), phone:v('SoDienThoai'),
    event:v('NoiDung'), level:v('TrinhDo'), partner:v('DongDoi'), club:v('DonVi'),
    note:v('GhiChuBTC'), payment:v('ThanhToan'), status:v('TrangThai'),
    proofUrl:v('AnhMinhChung'), email:v('Email'), fee:Number(v('LePhi')||0),
    emailSentAt:v('EmailXacNhanLuc'), receiptEmailSentAt:v('EmailTiepNhanLuc'), birthDate:v('NgaySinh'), ageGroup:v('NhomTuoi'), partnerPhone:v('SDTDongDoi'), pairCode:v('MaCapDoi'), pairStatus:v('TrangThaiCapDoi')
  };
}
function writeRecord_(sh, map, rowNumber, record) {
  Object.keys(record).forEach(name => {
    const c=col_(map,name);
    const cell=sh.getRange(rowNumber,c);
    if(name==='SoDienThoai'||name==='SDTDongDoi') {
      cell.setNumberFormat('@');
      cell.setValue(normalizePhone_(record[name]));
    } else {
      cell.setValue(record[name]);
    }
  });
}
function normalizePhone_(value) {
  let digits=String(value==null?'':value).replace(/\D/g,'');
  // Google Sheets có thể tự bỏ số 0 đầu khi lưu số điện thoại dưới dạng số.
  if(digits.length===9) digits='0'+digits;
  else if(digits.length===11&&digits.startsWith('84')) digits='0'+digits.slice(2);
  return digits;
}
function formatDate_(value) {
  return value instanceof Date ? value.toISOString() : value;
}
function publicRecord_(r) {
  return {ok:true,code:r.code,date:formatDate_(r.date),name:r.name,event:r.event,partner:r.partner,
    status:r.status,payment:r.payment,fee:r.fee,proofUrl:r.proofUrl};
}

function register_(p) {
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  let proofFile=null;
  try {
    const sh=sheet_(), map=headerMap_(sh);
    const phone=normalizePhone_(p.So_dien_thoai);
    const name=String(p.Ho_va_ten||'').trim();
    const events=String(p.Noi_dung_thi_dau||'').split(' + ').map(x=>x.trim()).filter(Boolean);
    const event=events.join(' + ');
    const email=String(p.Email||'').trim();
    const birthDate=String(p.Ngay_sinh||'').trim();
    const ageGroup=String(p.Nhom_tuoi||'').trim();
    const partner=String(p.Dong_doi||'').trim();
    const partnerPhone=normalizePhone_(p.SDT_dong_doi);
    const singles=events.filter(x=>x.startsWith('Đơn'));
    const doubles=events.filter(x=>x.startsWith('Đôi'));
    if(!name||phone.length<9||phone.length>15||!events.length) throw new Error('Vui lòng kiểm tra họ tên, số điện thoại và nội dung thi đấu.');
    if(events.length>2||singles.length>1||doubles.length>1) throw new Error('Mỗi vận động viên chỉ được đăng ký tối đa 01 nội dung đơn và 01 nội dung đôi.');
    if(!birthDate||!ageGroup) throw new Error('Thiếu ngày sinh hoặc nhóm tuổi.');
    const year=Number(birthDate.slice(0,4));
    const validAge={U14:year>=2013,U16:year>=2011&&year<=2014,U19:year>=2008&&year<=2011};
    if(!validAge[ageGroup]) throw new Error('Ngày sinh chưa khớp nhóm tuổi đã chọn. Vui lòng kiểm tra lại.');
    if(doubles.length && (!partner||partnerPhone.length<9||partnerPhone.length>15)) throw new Error('Nội dung đôi cần có họ tên và số điện thoại đồng đội để BTC ghép cặp.');
    if(doubles.length && partnerPhone===phone) throw new Error('Số điện thoại đồng đội phải khác số điện thoại của bạn.');
    if(!doubles.length && (partner||partnerPhone)) throw new Error('Chỉ nhập thông tin đồng đội khi đăng ký nội dung đôi.');
    // Email không còn bắt buộc; tra cứu hồ sơ thực hiện bằng số điện thoại.
    // Cho phép một số điện thoại đăng ký nhiều hồ sơ (ví dụ phụ huynh đăng ký cho nhiều VĐV).
    // Mỗi hồ sơ được nhận diện bằng mã đăng ký riêng.
    const existingRows=sh.getDataRange().getValues();
    const data=String(p.fileData||'');
    const m=data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if(!m) throw new Error('Vui lòng tải ảnh minh chứng JPG, PNG hoặc WEBP trước khi gửi đăng ký.');
    const bytes=Utilities.base64Decode(m[2]);
    if(!bytes.length||bytes.length>4*1024*1024) throw new Error('Ảnh minh chứng không hợp lệ hoặc vượt quá dung lượng 4 MB.');

    const props=PropertiesService.getScriptProperties();
    let folderId=props.getProperty('PROOF_FOLDER_ID'),folder;
    if(folderId) folder=DriveApp.getFolderById(folderId);
    else { folder=DriveApp.createFolder('Minh chung thanh toan - Giai Linh Dam Ngoc Van 2027'); props.setProperty('PROOF_FOLDER_ID',folder.getId()); }
    const code=nextRegistrationCode_(sh,map);
    const ext=m[1]==='image/png'?'png':(m[1]==='image/webp'?'webp':'jpg');
    proofFile=folder.createFile(Utilities.newBlob(bytes,m[1],code+'-'+Date.now()+'.'+ext));
    const fee=events.reduce((sum,item)=>sum+(item.startsWith('Đôi')?400000:200000),0);
    let pairCode='',pairStatus=doubles.length?'Chờ đồng đội đăng ký':'Không tham gia nội dung đôi';
    if(doubles.length){
      const wantedEvent=doubles[0];
      for(let i=1;i<existingRows.length;i++){
        const old=readRecord_(existingRows[i],map);
        const oldEvents=String(old.event||'').split(' + ').map(x=>x.trim());
        const reciprocal=normalizePhone_(old.phone)===partnerPhone &&
          normalizePhone_(old.partnerPhone)===phone &&
          normalizeDuplicateText_(old.name)===normalizeDuplicateText_(partner) &&
          normalizeDuplicateText_(old.partner)===normalizeDuplicateText_(name) &&
          oldEvents.includes(wantedEvent) && old.ageGroup===ageGroup;
        if(reciprocal && old.pairCode){
          pairCode=old.pairCode; pairStatus='Đã ghép cặp';
          sh.getRange(i+1,col_(map,'TrangThaiCapDoi')).setValue(pairStatus);
          break;
        }
        if(reciprocal){
          pairCode=nextPairCode_(); pairStatus='Đã ghép cặp';
          sh.getRange(i+1,col_(map,'MaCapDoi')).setValue(pairCode);
          sh.getRange(i+1,col_(map,'TrangThaiCapDoi')).setValue(pairStatus);
          break;
        }
      }
    }
    const rowNumber=sh.getLastRow()+1;
    const record={
      MaDangKy:code,ThoiGian:new Date(),HoVaTen:name,SoDienThoai:phone,NoiDung:event,
      TrinhDo:'',DongDoi:partner,DonVi:p.Don_vi_cau_lac_bo||'',
      GhiChu:p.Ghi_chu||'',ThanhToan:'Chờ đối soát',TrangThai:'Đã tiếp nhận',
      GhiChuBTC:'',AnhMinhChung:proofFile.getUrl(),Email:email,LePhi:fee,
      EmailXacNhanLuc:'',NgaySinh:birthDate,NhomTuoi:ageGroup,SDTDongDoi:partnerPhone,
      MaCapDoi:pairCode,TrangThaiCapDoi:pairStatus
    };
    writeRecord_(sh,map,rowNumber,record);
    SpreadsheetApp.flush();
    let receiptEmailSent=false, receiptEmailMessage='';
    if(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      try {
        const feeText=Number(fee||0).toLocaleString('vi-VN')+' VNĐ';
        const subject='ĐÃ TIẾP NHẬN ĐĂNG KÝ | LINH ĐÀM MỞ RỘNG – LINHDAM OPEN 2027';
        const lines=[
          'Xin chào '+name+',',
          '',
          'Ban Tổ chức đã tiếp nhận hồ sơ đăng ký tham gia giải đấu của bạn thành công.',
          '',
          'THÔNG TIN ĐĂNG KÝ',
          'Mã đăng ký: '+code,
          'Vận động viên: '+name,
          'Ngày sinh: '+birthDate,
          'Nhóm tuổi: '+ageGroup,
          'Nội dung thi đấu: '+event,
          partner ? 'Đồng đội: '+partner+' (SĐT: '+partnerPhone+')' : '',
          'Lệ phí dự kiến: '+feeText,
          '',
          'Ảnh minh chứng chuyển khoản đã được gửi kèm hồ sơ. Ban Tổ chức sẽ kiểm tra, đối soát giao dịch và cập nhật trạng thái thanh toán sau khi xác nhận.',
          'Bạn vui lòng lưu lại mã đăng ký và số điện thoại đã sử dụng để tra cứu hồ sơ.',
          '',
          'Nếu cần hỗ trợ hoặc gặp vấn đề trong quá trình đăng ký, vui lòng liên hệ Ban Tổ chức: 0981 473 028.',
          '',
          'Trân trọng,',
          'BAN TỔ CHỨC – LINH ĐÀM MỞ RỘNG – LINHDAM OPEN 2027'
        ].filter(Boolean);
        MailApp.sendEmail({to:email,subject:subject,body:lines.join('\n'),name:'Ban Tổ chức LINHDAM OPEN 2027'});
        sh.getRange(rowNumber,col_(map,'EmailTiepNhanLuc')).setValue(new Date());
        receiptEmailSent=true;
  
      } catch(mailErr) {
        receiptEmailMessage=' Hồ sơ đã được lưu nhưng email xác nhận tiếp nhận chưa gửi được: '+mailErr.message;
      }
    }
    SpreadsheetApp.flush();
    const saved=readRecord_(sh.getRange(rowNumber,1,1,sh.getLastColumn()).getValues()[0],map);
    return {...publicRecord_(saved),pairCode:saved.pairCode,pairStatus:saved.pairStatus,birthDate:saved.birthDate,ageGroup:saved.ageGroup,emailSent:receiptEmailSent,emailMessage:receiptEmailMessage};
  } catch(err) {
    if(proofFile) { try { proofFile.setTrashed(true); } catch(cleanErr) {} }
    throw err;
  } finally { lock.releaseLock(); }
}
function nextPairCode_(){
  return 'PAIR27-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase();
}

function nextRegistrationCode_(sh,map) {
  const codeCol=col_(map,'MaDangKy'),last=sh.getLastRow();
  const existing=new Set(last>1?sh.getRange(2,codeCol,last-1,1).getDisplayValues().map(r=>String(r[0]||'').trim().toUpperCase()):[]);
  for(let attempt=0;attempt<100;attempt++) {
    const suffix=Math.random().toString(36).slice(2,10).toUpperCase().padEnd(8,'0').slice(0,8);
    const code=CODE_PREFIX+suffix;
    if(!existing.has(code)) return code;
  }
  throw new Error('Chưa tạo được mã đăng ký duy nhất. Vui lòng thử lại sau.');
}

function migrateLegacyRegistrationCodes_(sh) {
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const map=headerMap_(sh),codeCol=col_(map,'MaDangKy'),last=sh.getLastRow();
    if(last<2)return 0;
    const values=sh.getRange(2,codeCol,last-1,1).getDisplayValues();
    const reserved=new Set(values.map(r=>String(r[0]||'').trim().toUpperCase()).filter(Boolean));
    const seen=new Set();
    let changed=0;
    for(let i=0;i<values.length;i++) {
      const old=String(values[i][0]||'').trim().toUpperCase();
      if(!old) continue;
      if(CODE_PATTERN.test(old)&&!seen.has(old)) { seen.add(old); continue; }
      let code='',tries=0;
      do {
        code=CODE_PREFIX+Math.random().toString(36).slice(2,10).toUpperCase().padEnd(8,'0').slice(0,8);
        tries++;
      } while((reserved.has(code)||seen.has(code))&&tries<100);
      if(reserved.has(code)||seen.has(code)) throw new Error('Không thể cấp mã mới duy nhất cho hồ sơ dòng '+(i+2)+'.');
      sh.getRange(i+2,codeCol).setNumberFormat('@').setValue(code);
      reserved.add(code); seen.add(code); changed++;
    }
    if(changed) SpreadsheetApp.flush();
    return changed;
  } finally { lock.releaseLock(); }
}
function lookupByPhone_(phone) {
  phone=normalizePhone_(phone);
  if(!phone) throw new Error('Vui lòng nhập số điện thoại đã đăng ký.');
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues(),records=[];
  for(let i=rows.length-1;i>=1;i--) {
    const r=readRecord_(rows[i],map);
    if(normalizePhone_(r.phone)===phone)
      records.push({code:r.code,date:formatDate_(r.date),name:r.name,event:r.event,level:r.level,partner:r.partner,partnerPhone:r.partnerPhone,club:r.club,payment:r.payment,status:r.status,note:r.note,fee:r.fee,birthDate:r.birthDate,ageGroup:r.ageGroup,pairCode:r.pairCode,pairStatus:r.pairStatus});
  }
  return records.length?{ok:true,records}: {ok:false,message:'Không tìm thấy hồ sơ theo số điện thoại này. Vui lòng kiểm tra lại hoặc liên hệ Ban tổ chức.'};
}
function verifyRegistration_(phone,name,event,partner,since) {
  phone=normalizePhone_(phone);
  const n=normalizeDuplicateText_(name),e=normalizeDuplicateText_(event),p=normalizeDuplicateText_(partner);
  const submittedAt=Number(since||0);
  if(!phone||!n||!e) return {ok:false,message:'Thiếu thông tin để kiểm tra hồ sơ.'};
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  for(let i=rows.length-1;i>=1;i--) {
    const r=readRecord_(rows[i],map);
    if(normalizePhone_(r.phone)!==phone||
       normalizeDuplicateText_(r.name)!==n||
       normalizeDuplicateText_(r.event)!==e||
       normalizeDuplicateText_(r.partner)!==p) continue;
    const recordTime=r.date instanceof Date?r.date.getTime():new Date(r.date).getTime();
    // Only accept a record created during this submission, not an older matching entry.
    if(submittedAt&&(!Number.isFinite(recordTime)||recordTime<submittedAt-15000)) continue;
    return {ok:true,verified:true,code:r.code,date:formatDate_(r.date),name:r.name,event:r.event,partner:r.partner,status:r.status,payment:r.payment,fee:r.fee};
  }
  return {ok:false,message:'Hệ thống chưa tìm thấy hồ sơ vừa gửi.'};
}
function normalizeDuplicateText_(value) {
  return String(value||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/\s+/g,' ');
}
function latestByPhone_(phone) {
  phone=normalizePhone_(phone);
  if(!phone) throw new Error('Thiếu số điện thoại.');
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  for(let i=rows.length-1;i>=1;i--) {
    const r=readRecord_(rows[i],map);
    if(normalizePhone_(r.phone)===phone)
      return {ok:true,code:r.code,name:r.name,event:r.event,partner:r.partner,date:formatDate_(r.date),fee:r.fee,status:r.status,payment:r.payment};
  }
  return {ok:false,message:'Chưa tìm thấy hồ sơ vừa gửi.'};
}
function proofStatus_(code,phone) {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  code=String(code||'').trim().toUpperCase(); phone=normalizePhone_(phone);
  for(let i=1;i<rows.length;i++) {
    const r=readRecord_(rows[i],map);
    if(String(r.code||'').toUpperCase()===code&&normalizePhone_(r.phone)===phone)
      return {ok:!!r.proofUrl,action:'uploadProof',url:r.proofUrl||'',message:r.proofUrl?'Đã nhận ảnh thanh toán.':'Chưa tìm thấy ảnh thanh toán.'};
  }
  return {ok:false,action:'uploadProof',message:'Không tìm thấy hồ sơ phù hợp.'};
}
function lookup_(code,phone) {
  code=String(code||'').trim().toUpperCase(); phone=normalizePhone_(phone);
  if(!code||!phone) throw new Error('Cần nhập mã đăng ký và số điện thoại.');
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  for(let i=1;i<rows.length;i++) {
    const r=readRecord_(rows[i],map);
    if(String(r.code||'').toUpperCase()===code&&normalizePhone_(r.phone)===phone)
      return {ok:true,record:{code:r.code,date:formatDate_(r.date),name:r.name,event:r.event,level:r.level,partner:r.partner,partnerPhone:r.partnerPhone,club:r.club,payment:r.payment,status:r.status,note:r.note,fee:r.fee,birthDate:r.birthDate,ageGroup:r.ageGroup,pairCode:r.pairCode,pairStatus:r.pairStatus}};
  }
  return {ok:false,message:'Không tìm thấy hồ sơ phù hợp. Hãy kiểm tra lại mã đăng ký và số điện thoại.'};
}

function publicList_() {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  const parsed=rows.slice(1).map(row=>readRecord_(row,map));
  const countsByPhone={};
  parsed.forEach(r=>{
    const phone=normalizePhone_(r.phone);
    if(phone) countsByPhone[phone]=(countsByPhone[phone]||0)+1;
  });
  const athletes=parsed.map(r=>{
    const phone=normalizePhone_(r.phone);
    return {
      name:String(r.name||'').trim(),
      ageGroup:String(r.ageGroup||'').trim(),
      event:String(r.event||'').trim(),
      phoneRegistrationCount:phone?(countsByPhone[phone]||1):1
    };
  }).filter(r=>r.name&&r.ageGroup&&r.event);
  return {ok:true,athletes};
}
function adminList_() {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  return {ok:true,headers:HEADERS,rows:rows.slice(1).map(row=>{
    const r=readRecord_(row,map);
    return {code:r.code,date:formatDate_(r.date),name:r.name,phone:r.phone,event:r.event,partner:r.partner,partnerPhone:r.partnerPhone,ageGroup:r.ageGroup,birthDate:r.birthDate,pairCode:r.pairCode,pairStatus:r.pairStatus,payment:r.payment,status:r.status,note:r.note,proofUrl:r.proofUrl,email:r.email,fee:r.fee};
  })};
}
function adminUpdate_(p) {
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues(),code=String(p.code||'').trim().toUpperCase();
  for(let i=1;i<rows.length;i++) {
    const r=readRecord_(rows[i],map);
    if(String(r.code||'').toUpperCase()!==code) continue;
    const row=i+1;
    if(p.payment) sh.getRange(row,col_(map,'ThanhToan')).setValue(p.payment);
    if(p.payment==='Đã thanh toán'&&!p.status) sh.getRange(row,col_(map,'TrangThai')).setValue('Đăng ký thành công');
    if(p.status) sh.getRange(row,col_(map,'TrangThai')).setValue(p.status);
    if(p.note!==undefined) sh.getRange(row,col_(map,'GhiChuBTC')).setValue(p.note);
    const paymentNow=String(p.payment||r.payment||''),statusNow=String(p.status||(p.payment==='Đã thanh toán'?'Đăng ký thành công':r.status)||'');
    const confirmed=paymentNow==='Đã thanh toán'||statusNow==='Đăng ký thành công';
    let emailSent=false,emailMessage='';
    if(confirmed&&!r.emailSentAt) {
      if(r.email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r.email).trim())) {
        try {
          const feeText=Number(r.fee||0).toLocaleString('vi-VN')+' VNĐ';
          const subject='THƯ XÁC NHẬN ĐĂNG KÝ | Giải cầu lông Linh Đàm – Ngọc Vân 2027';
          const body='Kính gửi '+r.name+',\n\nBan Tổ chức đã kiểm tra và xác nhận hồ sơ đăng ký của bạn.\n\nMã đăng ký: '+r.code+'\nNội dung thi đấu: '+r.event+'\nLệ phí: '+feeText+'\nTrạng thái: ĐĂNG KÝ THÀNH CÔNG\n\nVui lòng liên hệ Ban Tổ chức để nhận hướng dẫn chuyển khoản nếu email chưa có thông tin thanh toán.\n\nTrân trọng,\nBAN TỔ CHỨC – Giải cầu lông Linh Đàm – Ngọc Vân 2027';
          MailApp.sendEmail({to:r.email,subject:subject,body:body});
          sh.getRange(row,col_(map,'EmailXacNhanLuc')).setValue(new Date());
          emailSent=true;
        } catch(mailErr) { emailMessage=' Đã cập nhật nhưng gửi email chưa thành công: '+mailErr.message; }
      } else emailMessage=' Hồ sơ chưa có email hợp lệ để gửi xác nhận.';
    }
    return {ok:true,message:'Đã cập nhật hồ sơ '+code+(emailSent?' và gửi email xác nhận.':emailMessage),emailSent:emailSent};
  }
  throw new Error('Không tìm thấy mã hồ sơ.');
}

function ensureHeaders_(sh) {
  const lastCol=Math.max(sh.getLastColumn(),1);
  const existing=sh.getRange(1,1,1,lastCol).getDisplayValues()[0].map(v=>String(v||'').trim());
  if(!existing.some(Boolean)) {
    sh.getRange(1,1,1,HEADERS.length).setValues([HEADERS]);
    return;
  }
  HEADERS.forEach(h=>{
    if(existing.indexOf(h)===-1) {
      const col=sh.getLastColumn()+1;
      sh.getRange(1,col).setValue(h);
      existing.push(h);
    }
  });
}
function uploadProof_(p) {
  const code=String(p.code||'').trim().toUpperCase(),phone=normalizePhone_(p.phone),data=String(p.fileData||'');
  if(!code||!phone||!data) throw new Error('Thiếu mã đăng ký, số điện thoại hoặc ảnh thanh toán.');
  const sh=sheet_(),map=headerMap_(sh),rows=sh.getDataRange().getValues();
  let rowNumber=0;
  for(let i=1;i<rows.length;i++) {
    const r=readRecord_(rows[i],map);
    if(String(r.code||'').toUpperCase()===code&&normalizePhone_(r.phone)===phone) {rowNumber=i+1;break;}
  }
  if(!rowNumber) throw new Error('Không tìm thấy hồ sơ phù hợp để gắn ảnh thanh toán.');
  const m=data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if(!m) throw new Error('Định dạng ảnh không hợp lệ. Chỉ nhận JPG, PNG hoặc WEBP.');
  const bytes=Utilities.base64Decode(m[2]);
  if(bytes.length>4*1024*1024) throw new Error('Ảnh vượt quá dung lượng 4 MB.');
  const props=PropertiesService.getScriptProperties();
  let folderId=props.getProperty('PROOF_FOLDER_ID'),folder;
  if(folderId) folder=DriveApp.getFolderById(folderId);
  else {folder=DriveApp.createFolder('Minh chung thanh toan - Giai Linh Dam Ngoc Van 2027');props.setProperty('PROOF_FOLDER_ID',folder.getId());}
  const ext=m[1]==='image/png'?'png':(m[1]==='image/webp'?'webp':'jpg');
  const file=folder.createFile(Utilities.newBlob(bytes,m[1],code+'-'+Date.now()+'.'+ext));
  sh.getRange(rowNumber,col_(map,'AnhMinhChung')).setValue(file.getUrl());
  return {ok:true,action:'uploadProof',url:file.getUrl()};
}
function getSpreadsheetId_() {
  return PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || SPREADSHEET_ID_FALLBACK;
}
function sheet_() {
  const id=getSpreadsheetId_();
  const sh=SpreadsheetApp.openById(id).getSheetByName(SHEET_NAME);
  if(!sh) throw new Error('Chưa có sheet. Hãy chạy setup().');
  ensureHeaders_(sh);
  return sh;
}
function requireAdmin_(key) {
  const expected=PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if(!expected||String(key||'')!==expected) throw new Error('Mã quản trị không chính xác.');
}
function output_(obj,callback) {
  const json=JSON.stringify(obj);
  if(callback&&/^[A-Za-z_$][\w$]*$/.test(callback)) return ContentService.createTextOutput(callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
