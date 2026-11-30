const JSON_TYPE="application/json";
export function validateRequestBody(request:Request,{maxBytes,contentType=JSON_TYPE}:{maxBytes:number;contentType?:string}){const length=Number(request.headers.get("content-length")??0);if(Number.isFinite(length)&&length>maxBytes)return Response.json({error:"Request body is too large"},{status:413});const actual=request.headers.get("content-type")?.split(";",1)[0]?.trim().toLowerCase();if(actual!==contentType)return Response.json({error:`Content-Type must be ${contentType}`},{status:415});return null}

/** Read and enforce the actual streamed byte count; Content-Length is advisory only. */
export async function readBoundedRequestBody(request:Request,{maxBytes,contentType=JSON_TYPE}:{maxBytes:number;contentType?:string}):Promise<{body:string;response:null}|{body:null;response:Response}>{
  const invalid=validateRequestBody(request,{maxBytes,contentType});if(invalid)return{body:null,response:invalid};
  if(!request.body)return{body:"",response:null};
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{while(true){const{done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel().catch(()=>undefined);return{body:null,response:Response.json({error:"Request body is too large"},{status:413})};}chunks.push(value)}}catch{return{body:null,response:Response.json({error:"Unable to read request body"},{status:400})};}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return{body:new TextDecoder("utf-8",{fatal:true}).decode(bytes),response:null}}catch{return{body:null,response:Response.json({error:"Request body must be valid UTF-8"},{status:400})}}
}