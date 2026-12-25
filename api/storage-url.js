import {S3Client,PutObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import {createClient} from '@supabase/supabase-js';
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const token=(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!token)return res.status(401).json({error:'Login required'});
 const admin=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
 const {data:{user},error}=await admin.auth.getUser(token);
 if(error||!user)return res.status(401).json({error:'Invalid session'});
 const {data:profile}=await admin.from('profiles').select('role').eq('id',user.id).single();
 if(profile?.role!=='admin')return res.status(403).json({error:'Admin only'});
 const {action,key,contentType}=req.body||{};
 if(!['upload','download'].includes(action)||typeof key!=='string'||!/^documents\/[a-zA-Z0-9/_-]{1,180}\.(pdf|png|jpg|jpeg|webp)$/.test(key))return res.status(400).json({error:'Invalid key'});
 if(action==='upload'&&!['application/pdf','image/png','image/jpeg','image/webp'].includes(contentType))return res.status(400).json({error:'Invalid type'});
 const s3=new S3Client({region:'auto',endpoint:`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY}});
 const cmd=action==='upload'?new PutObjectCommand({Bucket:process.env.R2_BUCKET,Key:key,ContentType:contentType}):new GetObjectCommand({Bucket:process.env.R2_BUCKET,Key:key});
 try{return res.status(200).json({url:await getSignedUrl(s3,cmd,{expiresIn:120})})}catch{return res.status(500).json({error:'Storage unavailable'})}
}
