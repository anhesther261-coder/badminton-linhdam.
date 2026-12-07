/** Google Apps Script backend — Giải cầu lông Linh Đàm – Ngọc Vân 2027
 * Deploy as Web App: Execute as Me; access Anyone.
 * Set Script Properties: SPREADSHEET_ID and ADMIN_KEY.
 */
const SHEET_NAME = 'DangKy2027';
const HEADERS = ['MaDangKy','ThoiGian','HoVaTen','SoDienThoai','NoiDung','TrinhDo','DongDoi','DonVi','GhiChu','ThanhToan','TrangThai','GhiChuBTC','AnhMinhChung'];

function setup() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Hãy đặt Script Property SPREADSHEET_ID trước khi chạy setup().');
  const ss = SpreadsheetApp.openById(id);
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,HEADERS.length).setFontWeight('bold').setBackground('#BD1010').setFontColor('#FFFFFF');
  }
  return 'Đã sẵn sàng: ' + ss.getUrl();
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const action = p.action || '';
  let result;
  try {
    if (action === 'lookup') result = lookup_(p.code, p.phone);
    else if (action === 'adminList') { requireAdmin_(p.key); result = adminList_(); }
    else result = {ok:false,message:'Yêu cầu không hợp lệ.'};
  } catch(err) { result = {ok:false,message:err.message}; }
  return output_(result, p.callback);
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  let result;
  try {
    if (p.action === 'register') result = register_(p);
    else if (p.action === 'adminUpdate') { requireAdmin_(p.key); result = adminUpdate_(p); }
    else result = {ok:false,message:'Yêu cầu không hợp lệ.'};
  } catch(err) { result = {ok:false,message:err.message}; }
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><script>parent.postMessage('+JSON.stringify({type:'LDNV_RESPONSE',payload:result})+',"*");</script>');
}

function register_(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = sheet_();
    const phone = String(p.So_dien_thoai || '').replace(/[^0-9+]/g,'');
    const name = String(p.Ho_va_ten || '').trim();
    const event = String(p.Noi_dung_thi_dau || '').trim();
    if (!name || phone.length < 9 || !event) throw new Error('Vui lòng kiểm tra họ tên, số điện thoại và nội dung thi đấu.');
    const last = sh.getLastRow();
    const seq = Math.max(1,last);
    const code = 'LDNV27-' + String(seq).padStart(4,'0');
    sh.appendRow([code,new Date(),name,phone,event,p.Trinh_do||'',p.Dong_doi||'',p.Don_vi_cau_lac_bo||'',p.Ghi_chu||'','Chưa thanh toán','Chờ duyệt','','']);
    return {ok:true,code:code,status:'Chờ duyệt',payment:'Chưa thanh toán',name:name};
  } finally { lock.releaseLock(); }
}

function lookup_(code, phone) {
  code = String(code||'').trim().toUpperCase();
  phone = String(phone||'').replace(/[^0-9+]/g,'');
  if (!code || !phone) throw new Error('Cần nhập mã đăng ký và số điện thoại.');
  const rows = sheet_().getDataRange().getValues();
  for (let i=1;i<rows.length;i++) {
    const r=rows[i];
    if (String(r[0]).toUpperCase()===code && String(r[3]).replace(/[^0-9+]/g,'')===phone) {
      return {ok:true,record:{code:r[0],date:r[1] instanceof Date?r[1].toISOString():r[1],name:r[2],event:r[4],level:r[5],partner:r[6],club:r[7],payment:r[9],status:r[10],note:r[11]}};
    }
  }
  return {ok:false,message:'Không tìm thấy hồ sơ phù hợp. Hãy kiểm tra lại mã đăng ký và số điện thoại.'};
}

function adminList_() {
  const rows=sheet_().getDataRange().getDisplayValues();
  return {ok:true,headers:HEADERS,rows:rows.slice(1).map(r=>({code:r[0],date:r[1],name:r[2],phone:r[3],event:r[4],payment:r[9],status:r[10],note:r[11]}))};
}
function adminUpdate_(p) {
  const sh=sheet_(), rows=sh.getDataRange().getValues(), code=String(p.code||'').trim().toUpperCase();
  for(let i=1;i<rows.length;i++) if(String(rows[i][0]).toUpperCase()===code) {
    if(p.payment) sh.getRange(i+1,10).setValue(p.payment);
    if(p.status) sh.getRange(i+1,11).setValue(p.status);
    if(p.note!==undefined) sh.getRange(i+1,12).setValue(p.note);
    return {ok:true,message:'Đã cập nhật hồ sơ '+code};
  }
  throw new Error('Không tìm thấy mã hồ sơ.');
}
function sheet_() {
  const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if(!id) throw new Error('Chưa cấu hình SPREADSHEET_ID.');
  const sh=SpreadsheetApp.openById(id).getSheetByName(SHEET_NAME);
  if(!sh) throw new Error('Chưa có sheet. Hãy chạy setup().');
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