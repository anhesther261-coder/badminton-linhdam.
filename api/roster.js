// Public projection only; administrator credentials and private source records stay server-side.
const {publicRoster}=require('../tournament-roster.js');
const APPS_SCRIPT='https://script.google.com/macros/s/AKfycbxhm2yy024ymCBfmd2e8xB0HU-WYm05deut-kKy03aa7eaHI1hMC-_H2AmCrCD_lYDj/exec';
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({ok:false});}
  try{
    const key=process.env.TOURNAMENT_ROSTER_ADMIN_KEY;
    if(!key)throw Error('configuration');
    const q=new URLSearchParams({action:'adminList',key});
    const response=await fetch(APPS_SCRIPT+'?'+q.toString(),{redirect:'follow',signal:AbortSignal.timeout(18000)});
    if(!response.ok)throw Error('upstream');
    const data=await response.json();
    if(!data?.ok||!Array.isArray(data.rows))throw Error('invalid');
    return res.status(200).json(publicRoster(data.rows));
  }catch(_){return res.status(503).json({ok:false,message:'Chưa tải được danh sách đã duyệt. Vui lòng thử lại sau.'});}
};
