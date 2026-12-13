// Development reference for Node only. Not bundled into Zotero.
import http from 'node:http';
import {TextDecoder} from 'node:util';
const lang = v => typeof v === 'string' && /^[a-z]{2,3}(-[A-Za-z]{2,4})?(?![\s\S])/.test(v);
export function createLocalReference({port=5000, timeoutMs=1500, responseLimit=65536, allowSyntheticText=false}={}) {
  if (!Number.isInteger(port)||port<1||port>65535||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000||!Number.isInteger(responseLimit)||responseLimit<1||responseLimit>1048576||typeof allowSyntheticText!=='boolean') throw Error('invalid options');
  function request(path,body) {
    return new Promise((resolve,reject)=>{
      let done=false, timer, req;
      const fail=()=>{if(done)return;done=true;clearTimeout(timer);req?.destroy();reject(Error('local request failed'));};
      const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(value);};
      try {
        req=http.request({hostname:'127.0.0.1',port,path,method:body===null?'GET':'POST',agent:false,headers:body===null?{Accept:'application/json'}:{Accept:'application/json','Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{
          if(res.statusCode!==200||!/^application\/json(?:\s*;|$)/i.test(res.headers['content-type']||'')||res.headers['content-encoding']&&res.headers['content-encoding']!=='identity'){res.destroy();fail();return;}
          const parts=[];let size=0;
          res.on('data',chunk=>{if(done)return;size+=chunk.length;if(size>responseLimit){res.destroy();fail();return;}parts.push(chunk);});
          res.on('error',fail);res.on('aborted',fail);
          res.on('end',()=>{if(done)return;try{finish(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))));}catch{fail();}});
        });
        req.on('error',fail);timer=setTimeout(fail,timeoutMs);req.end(body??undefined);
      }catch{fail();}
    });
  }
  return Object.freeze({
    async languages(){const rows=await request('/languages',null);if(!Array.isArray(rows)||rows.length>128)throw Error('invalid languages');const seen=new Set();return rows.map(r=>{if(!r||!lang(r.code)||seen.has(r.code)||!Array.isArray(r.targets)||r.targets.length>128||r.targets.some(t=>!lang(t))||new Set(r.targets).size!==r.targets.length)throw Error('invalid languages');seen.add(r.code);return {code:r.code,targets:[...r.targets]};});},
    async translateSynthetic(text,source,target){if(!allowSyntheticText)throw Error('synthetic requests disabled');if(!lang(source)||!lang(target)||source===target||typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>16384||/[\uD800-\uDFFF]/u.test(text))throw Error('invalid input');const result=await request('/translate',JSON.stringify({q:text,source,target,format:'text'}));if(!result||typeof result.translatedText!=='string'||!result.translatedText.trim()||/[\uD800-\uDFFF]/u.test(result.translatedText))throw Error('invalid translation');return result.translatedText;}
  });
}
