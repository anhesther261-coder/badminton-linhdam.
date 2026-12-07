/** Google Apps Script backend — Giải cầu lông Linh Đàm – Ngọc Vân 2027
 * Deploy as Web App: Execute as Me; access Anyone.
 * Set Script Properties: SPREADSHEET_ID and ADMIN_KEY.
 */
const SHEET_NAME = 'DangKy2027';
const HEADERS = ['MaDangKy','ThoiGian','HoVaTen','SoDienThoai','NoiDung','TrinhDo','DongDoi','DonVi','GhiChu','ThanhToan','TrangThai','GhiChuBTC','AnhMinhChung','Email','LePhi','EmailXacNhanLuc','RequestToken'];

function setup() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Hãy đặt Script Property SPREADSHEET_ID trước khi chạy setup().');
  const ss = SpreadsheetApp.openById(id);
  DriveApp.getRootFolder();
  MailApp.getRemainingDailyQuota();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); }
  ensureHeaders_(sh);
  sh.getRange(1,1,1,HEADERS.length).setFontWeight('bold').setBackground('#BD1010').setFontColor('#FFFFFF');
  return 'Đã sẵn sàng: ' + ss.getUrl();
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const action = p.action || '';
  let result;
  try {
    if (action === 'lookup') result = lookup_(p.code, p.phone);
    else if (action === 'verifyRegistration') result = verifyRegistration_(p.phone, p.name, p.event, p.partner);
    else if (action === 'lookupByPhone') result = lookupByPhone_(p.phone);
    else if (action === 'lookupByRequestToken') result = lookupByRequestToken_(p.token);
    else if (action === 'latestByPhone') result = latestByPhone_(p.phone);
    else if (action === 'proofStatus') result = proofStatus_(p.code, p.phone);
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
    // Một số lần gửi từ biểu mẫu có thể không truyền được trường action.
    // Chỉ suy luận là đăng ký khi đồng thời có đủ dữ liệu nhận diện hồ sơ và ảnh minh chứng.
    if (action === 'register' || (!action && p.Ho_va_ten && p.So_dien_thoai && p.fileData)) result = register_(p);
    else if (action === 'uploadProof') result = uploadProof_(p);
    else if (action === 'adminUpdate') { requireAdmin_(p.key); result = adminUpdate_(p); }
    else result = {ok:false,message:'Yêu cầu không hợp lệ: hệ thống không nhận diện được thao tác gửi.'};
  } catch(err) { result = {ok:false,message:err.message}; }
  const safe = JSON.stringify({type:'LDNV_RESPONSE',payload:result}).replace(/</g,'\\u003c');
  const html = '<!doctype html><meta charset="utf-8"><script>(function(){var msg='+safe+';try{window.top.postMessage(msg,"*");}catch(e){}try{window.parent.postMessage(msg,"*");}catch(e){}setTimeout(function(){try{window.top.postMessage(msg,"*");}catch(e){}},500);})();</script>';
  return HtmlService.createHtmlOutput(html);
}

function register_(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  let proofFile = null;
  try {
    const sh = sheet_();
    const phone = String(p.So_dien_thoai || '').replace(/[^0-9+]/g,'');
    const name = String(p.Ho_va_ten || '').trim();
    const event = String(p.Noi_dung_thi_dau || '').trim();
    const email = String(p.Email||'').trim();
    const isDoubles = event.indexOf('Đôi') === 0;
    const participantCount = String(p.So_luong_vdv || (isDoubles ? '2' : '1'));
    if (!name || phone.length < 9 || phone.length > 15 || !event) throw new Error('Vui lòng kiểm tra họ tên, số điện thoại và nội dung thi đấu.');
    if (participantCount !== '1' && participantCount !== '2') throw new Error('Vui lòng chọn số lượng vận động viên là 01 hoặc 02 người.');
    if ((isDoubles && participantCount !== '2') || (!isDoubles && participantCount !== '1')) throw new Error('Số lượng vận động viên chưa khớp với nội dung thi đấu: nội dung đơn đăng ký 01 người, nội dung đôi đăng ký 02 người.');
    if (isDoubles && !String(p.Dong_doi || '').trim()) throw new Error('Vui lòng nhập họ tên đồng đội cho nội dung đôi.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Vui lòng nhập email hợp lệ để nhận xác nhận đăng ký.');
    const data = String(p.fileData||'');
    const m = data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) throw new Error('Vui lòng tải ảnh minh chứng JPG, PNG hoặc WEBP trước khi gửi đăng ký.');
    const bytes = Utilities.base64Decode(m[2]);
    if (bytes.length > 4*1024*1024) throw new Error('Ảnh minh chứng vượt quá dung lượng 4 MB.');
    if (bytes.length === 0) throw new Error('Ảnh minh chứng không hợp lệ.');

    // Mỗi lần gửi hợp lệ tạo một hồ sơ và mã đăng ký riêng; không giới hạn số hồ sơ theo SĐT.

    const props=PropertiesService.getScriptProperties();
    let folderId=props.getProperty('PROOF_FOLDER_ID'),folder;
    if(folderId) folder=DriveApp.getFolderById(folderId);
    else {folder=DriveApp.createFolder('Minh chung thanh toan - Giai Linh Dam Ngoc Van 2027');props.setProperty('PROOF_FOLDER_ID',folder.getId());}
    const ext=m[1]==='image/png'?'png':(m[1]==='image/webp'?'webp':'jpg');
    const code=nextRegistrationCode_(sh);
    proofFile=folder.createFile(Utilities.newBlob(bytes,m[1],code+'-'+Date.now()+'.'+ext));
    const fee = participantCount === '2' ? 400000 : 200000;
    const newRow = sh.getLastRow()+1;
    sh.getRange(newRow,1).setNumberFormat('@');
    sh.getRange(newRow,4).setNumberFormat('@');
    sh.getRange(newRow,1,1,HEADERS.length).setValues([[code,new Date(),name,phone,event,p.Trinh_do||'',p.Dong_doi||'',p.Don_vi_cau_lac_bo||'',p.Ghi_chu||'','Chờ đối soát','Đã tiếp nhận','',proofFile.getUrl(),email,fee,'',String(p.RequestToken||'')]]);
    return {ok:true,code:code,status:'Đã tiếp nhận',payment:'Chờ đối soát',name:name,event:event,partner:String(p.Dong_doi||''),date:new Date().toISOString(),fee:fee,proofUrl:proofFile.getUrl()};
  } catch(err) {
    if (proofFile) { try { proofFile.setTrashed(true); } catch(cleanErr) {} }
    throw err;
  } finally { lock.releaseLock(); }
}

function lookupByPhone_(phone) {
  phone = String(phone||'').replace(/[^0-9+]/g,'');
  if (!phone) throw new Error('Vui lòng nhập số điện thoại đã đăng ký.');
  const rows = sheet_().getDataRange().getValues();
  const records = [];
  for (let i=rows.length-1;i>=1;i--) {
    const r=rows[i];
    if (String(r[3]).replace(/[^0-9+]/g,'')===phone) {
      records.push({code:r[0],date:r[1] instanceof Date?r[1].toISOString():r[1],name:r[2],event:r[4],level:r[5],partner:r[6],club:r[7],payment:r[9],status:r[10],note:r[11],fee:Number(r[14]||0)});
    }
  }
  if (!records.length) return {ok:false,message:'Không tìm thấy hồ sơ theo số điện thoại này. Vui lòng kiểm tra lại hoặc liên hệ Ban tổ chức.'};
  return {ok:true,records:records};
}

function lookupByRequestToken_(token) {
  token=String(token||'').trim();
  if(!token) throw new Error('Thiếu mã yêu cầu gửi hồ sơ.');
  const rows=sheet_().getDataRange().getValues();
  for(let i=rows.length-1;i>=1;i--){
    const r=rows[i];
    if(String(r[16]||'')===token){
      return {ok:true,code:r[0],date:r[1] instanceof Date?r[1].toISOString():r[1],name:r[2],event:r[4],partner:r[6],status:r[10],payment:r[9],fee:Number(r[14]||0)};
    }
  }
  return {ok:false,message:'Hồ sơ đang được ghi nhận.'};
}

function verifyRegistration_(phone, name, event, partner) {
  phone = String(phone||'').replace(/[^0-9+]/g,'');
  const targetName = normalizeDuplicateText_(name);
  const targetEvent = normalizeDuplicateText_(event);
  const targetPartner = normalizeDuplicateText_(partner);
  if (!phone || !targetName || !targetEvent) {
    return {ok:false,message:'Thiếu thông tin để kiểm tra hồ sơ.'};
  }
  const rows = sheet_().getDataRange().getValues();
  for (let i=rows.length-1;i>=1;i--) {
    const r=rows[i];
    if (String(r[3]||'').replace(/[^0-9+]/g,'') !== phone) continue;
    if (normalizeDuplicateText_(r[2]) !== targetName) continue;
    if (normalizeDuplicateText_(r[4]) !== targetEvent) continue;
    if (normalizeDuplicateText_(r[6]) !== targetPartner) continue;
    return {
      ok:true, verified:true, code:r[0], name:r[2],
      status:r[10], payment:r[9], fee:Number(r[14]||0)
    };
  }
  return {ok:false,message:'Hệ thống chưa tìm thấy hồ sơ.'};
}

function normalizeDuplicateText_(value) {
  return String(value||'').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/đ/g,'d').replace(/\s+/g,' ');
}

function findDuplicateRegistration_(sh, phone, name, event, partner) {
  const rows = sh.getDataRange().getValues();
  const targetPhone = String(phone||'').replace(/[^0-9+]/g,'');
  const targetName = normalizeDuplicateText_(name);
  const targetEvent = normalizeDuplicateText_(event);
  const targetPartner = normalizeDuplicateText_(partner);
  for (let i=rows.length-1;i>=1;i--) {
    const r=rows[i];
    const rowPhone=String(r[3]||'').replace(/[^0-9+]/g,'');
    if (rowPhone!==targetPhone) continue;
    if (normalizeDuplicateText_(r[2])!==targetName) continue;
    if (normalizeDuplicateText_(r[4])!==targetEvent) continue;
    if (normalizeDuplicateText_(r[6])!==targetPartner) continue;
    return {code:r[0],name:r[2],status:r[10],payment:r[9],fee:r[14]};
  }
  return null;
}

function nextRegistrationCode_(sh) {
  const values = sh.getLastRow() > 1 ? sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues() : [];
  let maxNumber = 0;
  values.forEach(row => {
    const match = String(row[0]||'').trim().match(/^LDNV27-(\d+)$/i);
    if (match) maxNumber = Math.max(maxNumber, Number(match[1]));
  });
  return 'LDNV27-' + String(maxNumber + 1).padStart(4,'0');
}

// Chuyển các hồ sơ cũ từng dùng số điện thoại làm MaDangKy sang mã LDNV27-xxxx.
// Chỉ đổi những dòng mà MaDangKy trùng chính xác với SoDienThoai; không đụng tới hồ sơ đã có mã chuẩn.
function migrateLegacyRegistrationCodes_(sh) {
  const lastRow=sh.getLastRow();
  if(lastRow<2)return;
  const rows=sh.getRange(2,1,lastRow-1,4).getDisplayValues();
  let changed=false;
  for(let i=0;i<rows.length;i++){
    const oldCode=String(rows[i][0]||'').trim();
    const phone=String(rows[i][3]||'').replace(/[^0-9+]/g,'');
    if(!oldCode || !phone || oldCode.replace(/[^0-9+]/g,'')!==phone)continue;
    const normalized=oldCode.toUpperCase();
    if(/^LDNV27-\d+$/.test(normalized))continue;
    const newCode=nextRegistrationCode_(sh);
    sh.getRange(i+2,1).setNumberFormat('@').setValue(newCode);
    rows[i][0]=newCode;
    changed=true;
  }
  if(changed)SpreadsheetApp.flush();
}

function latestByPhone_(phone) {
  phone = String(phone||'').replace(/[^0-9+]/g,'');
  if (!phone) throw new Error('Thiếu số điện thoại.');
  const rows = sheet_().getDataRange().getValues();
  for (let i=rows.length-1;i>=1;i--) {
    const r=rows[i];
    if (String(r[3]).replace(/[^0-9+]/g,'')===phone) {
      return {ok:true,code:r[0],name:r[2],event:r[4],partner:r[6],date:r[1] instanceof Date?r[1].toISOString():r[1],fee:Number(r[14]||0),status:r[10],payment:r[9]};
    }
  }
  return {ok:false,message:'Chưa tìm thấy hồ sơ vừa gửi.'};
}

function proofStatus_(code, phone) {
  code = String(code||'').trim().toUpperCase();
  phone = String(phone||'').replace(/[^0-9+]/g,'');
  const rows = sheet_().getDataRange().getValues();
  for (let i=1;i<rows.length;i++) {
    const r=rows[i];
    if (String(r[0]).toUpperCase()===code && String(r[3]).replace(/[^0-9+]/g,'')===phone) {
      return {ok:!!r[12],action:'uploadProof',url:r[12]||'',message:r[12]?'Đã nhận ảnh thanh toán.':'Chưa tìm thấy ảnh thanh toán.'};
    }
  }
  return {ok:false,action:'uploadProof',message:'Không tìm thấy hồ sơ phù hợp.'};
}

function lookup_(code, phone) {
  code = String(code||'').trim().toUpperCase();
  phone = String(phone||'').replace(/[^0-9+]/g,'');
  if (!code || !phone) throw new Error('Cần nhập mã đăng ký và số điện thoại.');
  const rows = sheet_().getDataRange().getValues();
  for (let i=1;i<rows.length;i++) {
    const r=rows[i];
    if (String(r[0]).toUpperCase()===code && String(r[3]).replace(/[^0-9+]/g,'')===phone) {
      return {ok:true,record:{code:r[0],date:r[1] instanceof Date?r[1].toISOString():r[1],name:r[2],event:r[4],level:r[5],partner:r[6],club:r[7],payment:r[9],status:r[10],note:r[11],fee:Number(r[14]||0)}};
    }
  }
  return {ok:false,message:'Không tìm thấy hồ sơ phù hợp. Hãy kiểm tra lại mã đăng ký và số điện thoại.'};
}

function adminList_() {
  const rows=sheet_().getDataRange().getDisplayValues();
  return {ok:true,headers:HEADERS,rows:rows.slice(1).map(r=>({code:r[0],date:r[1],name:r[2],phone:r[3],event:r[4],payment:r[9],status:r[10],note:r[11],proofUrl:r[12],email:r[13],fee:r[14]}))};
}
function adminUpdate_(p) {
  const sh=sheet_(), rows=sh.getDataRange().getValues(), code=String(p.code||'').trim().toUpperCase();
  for(let i=1;i<rows.length;i++) if(String(rows[i][0]).toUpperCase()===code) {
    const row=i+1;
    if(p.payment) sh.getRange(row,10).setValue(p.payment);
    if(p.payment==='Đã thanh toán' && !p.status) sh.getRange(row,11).setValue('Đăng ký thành công');
    if(p.status) sh.getRange(row,11).setValue(p.status);
    if(p.note!==undefined) sh.getRange(row,12).setValue(p.note);
    const paymentNow=String(p.payment||rows[i][9]||'');
    const statusNow=String(p.status||rows[i][10]||'');
    const confirmed=paymentNow==='Đã thanh toán' || statusNow==='Đăng ký thành công';
    let emailSent=false, emailMessage='';
    const emailAlreadySent=!!rows[i][15];
    if(confirmed && !emailAlreadySent) {
      const email=String(rows[i][13]||'').trim();
      if(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        try {
          const fee=Number(rows[i][14]||0);
          const participantName = String(rows[i][2] || '').trim();
          const registrationCode = String(rows[i][0] || '').trim();
          const eventName = String(rows[i][4] || '').trim();
          const feeText = fee.toLocaleString('vi-VN') + ' VNĐ';
          const subject = 'THƯ XÁC NHẬN ĐĂNG KÝ | Giải cầu lông Linh Đàm – Ngọc Vân 2027';
          const plainBody =
            'Kính gửi ' + participantName + ',\\n\\n' +
            'Ban Tổ chức Giải cầu lông Linh Đàm – Ngọc Vân 2027 trân trọng thông báo: hồ sơ đăng ký của bạn đã được kiểm tra và xác nhận. Hướng dẫn chuyển khoản lệ phí được gửi kèm trong email này.\\n\\n' +
            'THÔNG TIN ĐĂNG KÝ\\n' +
            '• Họ và tên: ' + participantName + '\\n' +
            '• Mã đăng ký: ' + registrationCode + '\\n' +
            '• Nội dung thi đấu: ' + eventName + '\\n' +
            '• Lệ phí: ' + feeText + '\\n' +
            '• Trạng thái: ĐĂNG KÝ THÀNH CÔNG\\n\\n' +
            'Bạn vui lòng lưu lại email này để thuận tiện tra cứu khi cần. Nếu phát hiện thông tin chưa chính xác, vui lòng liên hệ Ban Tổ chức để được hỗ trợ.\\n\\n' +
            'Ban Tổ chức cảm ơn bạn đã quan tâm và đăng ký tham dự. Rất mong được gặp bạn tại giải đấu!\\n\\n' +
            'Trân trọng,\\n' +
            'BAN TỔ CHỨC\\n' +
            'Giải cầu lông Linh Đàm – Ngọc Vân 2027';
          const htmlBody =
            '<div style="margin:0;padding:28px 12px;background:#f3f6fa;font-family:Arial,Helvetica,sans-serif;color:#243247;">' +
              '<div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e4eaf1;border-radius:12px;overflow:hidden;">' +
                '<div style="padding:26px 30px;background:#123b68;color:#ffffff;">' +
                  '<div style="font-size:12px;letter-spacing:1.5px;font-weight:700;color:#d8e8f8;">BAN TỔ CHỨC THÔNG BÁO</div>' +
                  '<div style="font-size:22px;line-height:1.35;font-weight:700;margin-top:9px;">XÁC NHẬN ĐĂNG KÝ THÀNH CÔNG</div>' +
                  '<div style="font-size:14px;line-height:1.5;margin-top:7px;color:#e7f0fa;">Giải cầu lông Linh Đàm – Ngọc Vân 2027</div>' +
                '</div>' +
                '<div style="padding:28px 30px;">' +
                  '<p style="font-size:15px;line-height:1.7;margin:0 0 14px;">Kính gửi <strong>' + escapeHtml_(participantName) + '</strong>,</p>' +
                  '<p style="font-size:15px;line-height:1.7;margin:0 0 20px;">Ban Tổ chức đã kiểm tra và xác nhận hồ sơ đăng ký của bạn. Vui lòng thực hiện chuyển khoản lệ phí theo hướng dẫn tài khoản/QR do Ban Tổ chức cung cấp. Nếu email chưa hiển thị thông tin chuyển khoản, vui lòng liên hệ Ban Tổ chức để được hỗ trợ.</p>' +
                  '<div style="padding:18px 20px;background:#f5f8fc;border:1px solid #e5edf5;border-radius:9px;">' +
                    '<div style="font-size:13px;font-weight:700;letter-spacing:.5px;color:#45617e;margin-bottom:12px;">THÔNG TIN ĐĂNG KÝ</div>' +
                    '<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">' +
                      '<tr><td style="padding:7px 0;color:#64748b;width:42%;">Họ và tên</td><td style="padding:7px 0;font-weight:600;">' + escapeHtml_(participantName) + '</td></tr>' +
                      '<tr><td style="padding:7px 0;color:#64748b;">Mã đăng ký</td><td style="padding:7px 0;font-weight:600;">' + escapeHtml_(registrationCode) + '</td></tr>' +
                      '<tr><td style="padding:7px 0;color:#64748b;">Nội dung thi đấu</td><td style="padding:7px 0;font-weight:600;">' + escapeHtml_(eventName) + '</td></tr>' +
                      '<tr><td style="padding:7px 0;color:#64748b;">Lệ phí</td><td style="padding:7px 0;font-weight:600;">' + feeText + '</td></tr>' +
                      '<tr><td style="padding:7px 0;color:#64748b;">Trạng thái</td><td style="padding:7px 0;font-weight:700;color:#167447;">ĐÃ ĐƯỢC BAN TỔ CHỨC XÁC NHẬN</td></tr>' +
                    '</table>' +
                  '</div>' +
                  '<p style="font-size:14px;line-height:1.7;margin:20px 0 10px;">Bạn vui lòng lưu lại email này để thuận tiện tra cứu khi cần. Nếu phát hiện thông tin chưa chính xác, vui lòng liên hệ Ban Tổ chức để được hỗ trợ.</p>' +
                  '<p style="font-size:14px;line-height:1.7;margin:0 0 22px;">Cảm ơn bạn đã quan tâm và đăng ký tham dự. Ban Tổ chức rất mong được gặp bạn tại giải đấu!</p>' +
                  '<p style="font-size:14px;line-height:1.7;margin:0;">Trân trọng,<br><strong>BAN TỔ CHỨC</strong><br>Giải cầu lông Linh Đàm – Ngọc Vân 2027</p>' +
                '</div>' +
                '<div style="padding:14px 30px;background:#f7f9fc;border-top:1px solid #e8edf3;font-size:11px;line-height:1.5;color:#8794a5;">Email được gửi tự động từ hệ thống đăng ký giải đấu. Vui lòng không trả lời trực tiếp email này nếu cần hỗ trợ.</div>' +
              '</div>' +
            '</div>';
          MailApp.sendEmail({to:email,subject:subject,body:plainBody,htmlBody:htmlBody});
          sh.getRange(row,16).setValue(new Date());
          emailSent=true;
        } catch(mailErr) { emailMessage=' Đã cập nhật thanh toán nhưng gửi email chưa thành công: '+mailErr.message; }
      } else { emailMessage=' Hồ sơ chưa có email hợp lệ để gửi xác nhận.'; }
    }
    return {ok:true,message:'Đã cập nhật hồ sơ '+code+(emailSent?' và gửi email xác nhận.':emailMessage),emailSent:emailSent};
  }
  throw new Error('Không tìm thấy mã hồ sơ.');
}

function ensureHeaders_(sh) {
  const existing=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getDisplayValues()[0];
  HEADERS.forEach(h=>{if(existing.indexOf(h)===-1){const col=sh.getLastColumn()+1;sh.getRange(1,col).setValue(h);existing.push(h);}});
}

function uploadProof_(p) {
  const code=String(p.code||'').trim().toUpperCase();
  const phone=String(p.phone||'').replace(/[^0-9+]/g,'');
  const data=String(p.fileData||'');
  if(!code||!phone||!data) throw new Error('Thiếu mã đăng ký, số điện thoại hoặc ảnh thanh toán.');
  const sh=sheet_(), rows=sh.getDataRange().getValues();
  let rowNumber=0;
  for(let i=1;i<rows.length;i++){if(String(rows[i][0]).toUpperCase()===code&&String(rows[i][3]).replace(/[^0-9+]/g,'')===phone){rowNumber=i+1;break;}}
  if(!rowNumber) throw new Error('Không tìm thấy hồ sơ phù hợp để gắn ảnh thanh toán.');
  const m=data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if(!m) throw new Error('Định dạng ảnh không hợp lệ. Chỉ nhận JPG, PNG hoặc WEBP.');
  const bytes=Utilities.base64Decode(m[2]);
  if(bytes.length>4*1024*1024) throw new Error('Ảnh vượt quá dung lượng 4 MB.');
  const props=PropertiesService.getScriptProperties();
  let folderId=props.getProperty('PROOF_FOLDER_ID'), folder;
  if(folderId) folder=DriveApp.getFolderById(folderId);
  else {folder=DriveApp.createFolder('Minh chung thanh toan - Giai Linh Dam Ngoc Van 2027');props.setProperty('PROOF_FOLDER_ID',folder.getId());}
  const ext=m[1]==='image/png'?'png':(m[1]==='image/webp'?'webp':'jpg');
  const file=folder.createFile(Utilities.newBlob(bytes,m[1],code+'-'+Date.now()+'.'+ext));
  sh.getRange(rowNumber,13).setValue(file.getUrl());
  return {ok:true,action:'uploadProof',url:file.getUrl()};
}

function sheet_() {
  const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if(!id) throw new Error('Chưa cấu hình SPREADSHEET_ID.');
  const sh=SpreadsheetApp.openById(id).getSheetByName(SHEET_NAME);
  if(!sh) throw new Error('Chưa có sheet. Hãy chạy setup().');
  ensureHeaders_(sh);
  migrateLegacyRegistrationCodes_(sh);
  return sh;
}
function requireAdmin_(key) {
  const expected=PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if(!expected || String(key||'')!==expected) throw new Error('Mã quản trị không chính xác.');
}
function output_(obj, callback) {
  const json=JSON.stringify(obj);
  if(callback && /^[A-Za-z_$][\w$]*$/.test(callback)) return ContentService.createTextOutput(callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}