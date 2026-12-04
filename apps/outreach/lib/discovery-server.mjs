import {discover,markets} from './discovery.mjs';

function read(result){
  if(result.error) throw Error('discovery_storage');
  return result.data;
}

export async function discoveryRun(db,owner,market,enabled){
  if(!Object.hasOwn(markets,market)) throw Error('invalid_search');
  const table='creative_os_discovery';
  if(typeof enabled==='boolean'){
    read(await db.from(table).upsert({owner_id:owner,market,enabled},{onConflict:'owner_id,market',defaultToNull:false}));
    return {enabled};
  }
  read(await db.from(table).upsert({owner_id:owner,market},{onConflict:'owner_id,market',ignoreDuplicates:true}));
  const row=read(await db.from(table).select('*').eq('owner_id',owner).eq('market',market).single());
  let found;
  try {found=await discover(market,row.page);}
  catch {
    read(await db.from(table).update({retry_after:new Date(Date.now()+3600000).toISOString()})
      .eq('owner_id',owner).eq('market',market).eq('page',row.page));
    throw Error('discovery_failed');
  }
  const unique=new Map([...found,...row.results].map(item=>[item.listing,item]));
  const results=[...unique.values()].slice(0,200);
  const saved=read(await db.from(table).update({results,retry_after:'1970-01-01T00:00:00Z',page:row.page+1,checked_at:new Date().toISOString()})
    .eq('owner_id',owner).eq('market',market).eq('page',row.page).select('market'));
  if(!saved.length)throw Error('discovery_conflict');
  return {count:found.length};
}
