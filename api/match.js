// Same-origin partner directory. No contact data or access codes are logged.
const URL='https://script.google.com/macros/s/AKfycbxhm2yy024ymCBfmd2e8xB0HU-WYm05deut-kKy03aa7eaHI1hMC-_H2AmCrCD_lYDj/exec';
const ACTIONS={
 matchList:[],matchSession:['token'],matchLogin:['phone','pin'],matchSave:['token','alias','age','gender','events','level','strengths','goal','avatar','phone','pin','edit','shareMode','adultConsent','shareConsent'],matchInvite:['token','target','event'],matchRespond:['token','invite','response'],matchHide:['token'],matchStatus:['token','status']
};
module.exports=async (req,res)=>{
 res.setHeader('Cache-Control','no-store, private');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({ok:false,message:'Chỉ hỗ trợ POST.'});}
 try{
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!body||!Object.prototype.hasOwnProperty.call(ACTIONS,body.action))return res.status(400).json({ok:false,message:'Yêu cầu không hợp lệ.'});
  const params=new URLSearchParams({action:body.action,responseFormat:'json'});
  for(const f of ACTIONS[body.action]){let value=body[f];if(f==='avatar'&&value===undefined)continue;if(Array.isArray(value))value=value.join('|');if(f==='avatar'&&String(value||'').length>3000)return res.status(400).json({ok:false,message:'Ảnh đại diện quá lớn.'});params.set(f,String(value||'').slice(0,f==='avatar'?3000:300));}
  const response=await fetch(URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:params,redirect:'follow',signal:AbortSignal.timeout(24000)});
  if(!response.ok)throw Error('upstream');
  const data=await response.json();if(typeof data.ok!=='boolean')throw Error('invalid response');
  return res.status(200).json(data);
 }catch(_){return res.status(502).json({ok:false,message:'Chưa nhận được phản hồi từ hệ thống. Vui lòng thử lại.'});}
};