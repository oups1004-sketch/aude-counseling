import {createHmac,randomUUID} from 'node:crypto'
export async function relay(path:string,body?:unknown,cursor=""){
 const e=process.env,key=e.AUDE_RELAY_SOLAPI_API_KEY?.trim(),secret=e.AUDE_RELAY_SOLAPI_API_SECRET?.trim(),token=e.AUDE_RELAY_TOKEN?.trim()
 if(!key||!secret||!token)throw Error()
 const date=new Date().toISOString(),salt=randomUUID(),sig=createHmac('sha256',secret).update(date+salt).digest('hex')
 return fetch('https://relay.audecounseling.com/v1/office/'+path,{method:body?'POST':'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),headers:{...(cursor?{'X-Aude-Cursor':cursor}:{}),'Content-Type':'application/json','X-Aude-Relay-Token':token,Authorization:'HMAC-SHA256 apiKey='+key+', date='+date+', salt='+salt+', signature='+sig},body:body?JSON.stringify(body):undefined})
}
