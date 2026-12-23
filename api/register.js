// Same-origin registration bridge. No credentials or registration data are logged.
const APPS_SCRIPT = 'https://script.google.com/macros/s/AKfycbxhm2yy024ymCBfmd2e8xB0HU-WYm05deut-kKy03aa7eaHI1hMC-_H2AmCrCD_lYDj/exec';
const registrationFields = ['Ho_va_ten','So_dien_thoai','Noi_dung_thi_dau','Ngay_sinh','Nhom_tuoi','Dong_doi','SDT_dong_doi','Don_vi_cau_lac_bo','Ghi_chu','fileData','Xac_nhan_thong_tin'];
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
    } else if (body.action === 'register') {
      if (body.Xac_nhan_thong_tin !== 'Đồng ý') return res.status(400).json({ok:false,message:'Vui lòng xác nhận thông tin.'});
      if (typeof body.fileData !== 'string' || body.fileData.length > 4200000) return res.status(400).json({ok:false,message:'Ảnh minh chứng quá lớn hoặc không hợp lệ.'});
      const params = new URLSearchParams({action:'register',responseFormat:'json'});
      for (const key of registrationFields) params.set(key,String(body[key]||''));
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
