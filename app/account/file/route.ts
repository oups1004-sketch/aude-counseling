import { access, items } from "../desk-data";
import { validId } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";
export async function GET(req:Request) {
  const q=new URL(req.url).searchParams;
  const id=q.get("member")||"";
  const file=q.get("file")||"";
  const missing=()=>new Response(null,{status:404});
  if (!validId(file)||!await access(id,q.has("office"))) return missing();
  const response=await supabaseAdminRequest(items+"?kind=eq.file&select=body,attachment&client_id=eq."+id+"&id=eq."+file);
  const [row]=await response.json();
  if (!row?.attachment) return missing();
  return new Response(new Uint8Array(Buffer.from(row.attachment,"base64")),{headers:{
    "Cache-Control":"private, no-store","Content-Type":"application/octet-stream",
    "Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(row.body),
    "X-Content-Type-Options":"nosniff"
  }});
}
