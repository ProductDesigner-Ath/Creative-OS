export async function queueRequest(client,action,body,base='queue'){
  const auth=await client.auth.getSession();if(auth.error||!auth.data.session)throw Error('Sign in again.');
  const r=await fetch('/api/'+base+'/'+action,{method:['status','history','drafting-status'].includes(action)?'GET':'POST',headers:{Authorization:'Bearer '+auth.data.session.access_token,...(['status','history','drafting-status'].includes(action)?{}:{'Content-Type':'application/json'})},...(['status','history','drafting-status'].includes(action)?{}:{body:JSON.stringify(body)})});
  let value;try{value=await r.json();}catch{throw Error('This service is unavailable. Check deployment setup.');}if(!r.ok)throw Error(value.error||'The action failed.');return value;
 }
