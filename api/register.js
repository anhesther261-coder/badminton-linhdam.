// Same-origin registration bridge. No credentials or registration data are logged.
const APPS_SCRIPT = 'https://script.google.com/macros/s/AKfycbxhm2yy024ymCBfmd2e8xB0HU-WYm05deut-kKy03aa7eaHI1hMC-_H2AmCrCD_lYDj/exec';
const EVENTS_BY_AGE = {"U14":["Đơn nam","Đôi nam"],"U16":["Đơn nam","Đơn nữ","Đôi nam","Đôi nam nữ"],"U19":["Đơn nam","Đôi nam","Đôi nam nữ"]};
const registrationFields = ['Ho_va_ten','So_dien_thoai','Noi_dung_thi_dau','Ngay_sinh','Ngay_sinh_dong_doi','Nhom_tuoi','Vuot_tuoi','Thanh_tich_vuot_tuoi','Dong_doi','SDT_dong_doi','Don_vi_cau_lac_bo','Ghi_chu','fileData','Xac_nhan_thong_tin'];
// Accept a four-digit year; older cached forms may still pass an ISO date.
function normalizeBirthYear(value) {
  const match=String(value||'').trim().match(/^([0-9]{4})(?:-[0-9]{2}-[0-9]{2})?$/);
  return match ? match[1] : '';
}
function validBirthYear(value,age) {
  const year=Number(value);
  return !!value && year<=2027 && ({U14:year>=2013,U16:year>=2011&&year<=2014,U19:year>=2008&&year<=2011})[age]===true;
}
function validPromoYear(value,age,from) {
  const year=Number(value);
  return !!value&&year<=2027&&((from==='U14'&&age==='U16'&&year>=2011)||(from==='U16'&&age==='U19'&&year>=2008));
}
async function ageUpEnabled() {
  try{
    const response=await fetch(APPS_SCRIPT+'?action=ageUpStatus',{method:'GET',redirect:'follow',signal:AbortSignal.timeout(10000)});
    if(!response.ok)return false;
    const data=await response.json();
    return data.ok===true&&data.enabled===true;
  }catch(_){return false;}
}
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') { res.setHeader('Allow','POST'); return res.status(405).json({ok:false,message:'Chỉ hỗ trợ POST.'}); }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || typeof body !== 'object') return res.status(400).json({ok:false,message:'Thiếu dữ liệu.'});
    let url = APPS_SCRIPT, options;
    if (body.action === 'verify') {
      const q = new URLSearchParams({action:'verifyRegistration'});
      for (const key of ['phone','name','event','partner','since']) q.set(key,String(body[key]||''));
      url += '?' + q.toString();
      options = {method:'GET',redirect:'follow'};
     } else if (body.action === 'partnerBoard') {
      url += '?action=partnerBoard';
      options = {method:'GET',redirect:'follow'};
    } else if (body.action === 'partnerRequest') {
      if (!['find','withdraw'].includes(body.kind) || !['Đôi nam','Đôi nữ','Đôi nam nữ'].includes(body.event) || body.consent !== 'yes' || !Number.isInteger(Number(body.row))) return res.status(400).json({ok:false,message:'Yêu cầu ghép cặp chưa hợp lệ.'});
      const params = new URLSearchParams({action:'partnerRequest',responseFormat:'json'});
      for (const key of ['row','phone','name','date','kind','event','consent']) params.set(key,String(body[key]||'').slice(0,300));
      options = {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:params,redirect:'follow'};
    } else if (['avatarSave','avatarDownload','avatarUnpublish'].includes(body.action)) {
       if (!Number.isInteger(Number(body.row)) || !['1','2'].includes(String(body.slot))) return res.status(400).json({ok:false,message:'Hồ sơ hoặc VĐV không hợp lệ.'});
       const params = new URLSearchParams({action:body.action,responseFormat:'json'});
       for (const key of ['row','phone','name','date','slot']) params.set(key,String(body[key]||'').slice(0,300));
       if (body.action==='avatarSave') {
         if (body.consent!=='yes'||!(/^[a-f0-9]{64}$/i.test(String(body.token||'')))||typeof body.fileData!=='string'||body.fileData.length>4194350) return res.status(400).json({ok:false,message:'Kiểm tra mã, đồng ý sử dụng ảnh và dung lượng ảnh tối đa 3 MB.'});
         params.set('consent','yes');params.set('token',body.token);params.set('fileData',body.fileData);
         if(body.publicConsent==='yes'){
           if(typeof body.publicThumbnail!=='string'||body.publicThumbnail.length>11000)return res.status(400).json({ok:false,message:'Ảnh đại diện công khai chưa hợp lệ.'});
           params.set('publicConsent','yes');params.set('publicThumbnail',body.publicThumbnail);
         }
       } else {
         if (!body.key) return res.status(403).json({ok:false,message:'Cần đăng nhập quản trị.'});
         params.set('key',String(body.key));
       }
       options={method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:params,redirect:'follow'};
     } else if (body.action === 'ageUpStatus') {
      return res.status(200).json({ok:true,enabled:await ageUpEnabled()});
    } else if (body.action === 'register') {
      if (body.Xac_nhan_thong_tin !== 'Đồng ý') return res.status(400).json({ok:false,message:'Vui lòng xác nhận thông tin.'});
      if (typeof body.fileData !== 'string' || body.fileData.length > 4200000) return res.status(400).json({ok:false,message:'Ảnh minh chứng quá lớn hoặc không hợp lệ.'});
      const birthYear=normalizeBirthYear(body.Ngay_sinh);
      const partnerYear=normalizeBirthYear(body.Ngay_sinh_dong_doi);
      const age=String(body.Nhom_tuoi||'');
      const from=String(body.Vuot_tuoi||'');
      const events=String(body.Noi_dung_thi_dau||'').split(' + ').map(item=>item.trim()).filter(Boolean);
      const allowed=EVENTS_BY_AGE[age]||[];
      if (!events.length||events.some(item=>!allowed.includes(item))||new Set(events).size!==events.length||events.filter(item=>item.startsWith('Đơn')).length>1||events.filter(item=>item.startsWith('Đôi')).length>1) return res.status(400).json({ok:false,message:'Nội dung thi đấu không phù hợp nhóm tuổi hoặc vượt số lượng cho phép.'});
      const doubles=events.some(item=>item.startsWith('Đôi'));
      const eligible=year=>from?validPromoYear(year,age,from):validBirthYear(year,age);
      if (!eligible(birthYear)) return res.status(400).json({ok:false,message:'Năm sinh chưa phù hợp với nhóm tuổi thi đấu.'});
      if (doubles && !eligible(partnerYear)) return res.status(400).json({ok:false,message:'Năm sinh đồng đội chưa phù hợp với nhóm tuổi thi đấu.'});
      if (from&&!String(body.Thanh_tich_vuot_tuoi||'').trim()) return res.status(400).json({ok:false,message:'Vui lòng ghi rõ giải đấu, nhóm tuổi và thành tích để BTC xác nhận.'});
      const needsAgeUp=from&&(!validBirthYear(birthYear,age)||(doubles&&!validBirthYear(partnerYear,age)));
      if (needsAgeUp&&!await ageUpEnabled()) return res.status(400).json({ok:false,message:'Hồ sơ vượt tuổi này cần liên hệ BTC 0944 069 936 trước khi thanh toán.'});
      const params = new URLSearchParams({action:'register',responseFormat:'json'});
      for (const key of registrationFields) params.set(key,String(body[key]||''));
      params.set('Ngay_sinh',birthYear);
      params.set('Ngay_sinh_dong_doi',doubles?partnerYear:'');
      if(from){
        const marker='Đánh vượt tuổi: '+from+' → '+age;
        const note=String(body.Ghi_chu||'');
        if(!note.includes(marker))params.set('Ghi_chu',marker+'; Thành tích: '+String(body.Thanh_tich_vuot_tuoi).trim()+'; '+note);
      }
      options = {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:params,redirect:'follow'};
    } else return res.status(400).json({ok:false,message:'Yêu cầu không hợp lệ.'});
    const response = await fetch(url,{...options,signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error('upstream');
    const data = await response.json();
    if (!data || typeof data.ok !== 'boolean') throw new Error('invalid response');
    return res.status(200).json(data);
  } catch (_) {
    return res.status(502).json({ok:false,uncertain:true,message:'Chưa nhận được phản hồi từ hệ thống.'});
  }
};
