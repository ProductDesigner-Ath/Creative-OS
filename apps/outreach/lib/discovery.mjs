export const markets={
  USA:['Q30'],UK:['Q145'],UAE:['Q878'],
  EU:['Q40','Q31','Q219','Q224','Q229','Q213','Q35','Q191','Q33','Q142','Q183','Q41','Q28','Q27','Q38','Q211','Q37','Q32','Q233','Q55','Q36','Q45','Q218','Q214','Q215','Q29','Q34']
};

export async function discover(market,page,fetcher=fetch){
  if(!Object.hasOwn(markets,market)||!Number.isSafeInteger(page)||page<0||page>10000) throw Error('invalid_search');
  const country=markets[market][page%markets[market].length];
  const offset=Math.floor(page/markets[market].length)*10;
  const query=`SELECT ?company ?companyLabel ?website ?countryLabel ?cityLabel ?industryLabel ?personLabel WHERE {
    { SELECT DISTINCT ?company WHERE {
      hint:Query hint:optimizer "None".
      ?company wdt:P17 wd:${country}; wdt:P856 ?site.
      VALUES ?type { wd:Q4830453 wd:Q783794 wd:Q891723 wd:Q6881511 }
      ?company wdt:P31 ?type.
      ?company wdt:P159 ?hq.
      ?hq wdt:P17 wd:${country}.
      FILTER NOT EXISTS { ?company wdt:P576 ?end }
    } LIMIT 10 OFFSET ${offset} }
    BIND(wd:${country} AS ?country)
    ?company wdt:P856 ?website.
    ?company wdt:P159 ?city. ?city wdt:P17 wd:${country}.
    OPTIONAL { ?company wdt:P452 ?industry }
    OPTIONAL {
      ?company p:P169 ?position.
      ?position ps:P169 ?person.
      FILTER NOT EXISTS { ?position pq:P582 ?ended }
      FILTER NOT EXISTS { ?person wdt:P570 ?death }
      FILTER NOT EXISTS { ?position wikibase:rank wikibase:DeprecatedRank }
    }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  } LIMIT 200`;
  const response=await fetcher('https://query.wikidata.org/sparql?'+new URLSearchParams({query,format:'json'}),{
    headers:{Accept:'application/sparql-results+json','User-Agent':'CreativeOS/1.0 (https://github.com/ProductDesigner-Ath/Creative-OS)'},
    signal:AbortSignal.timeout(24000),redirect:'error'
  });
  if(!response.ok) throw Error('discovery_failed');
  const results=new Map();
  for(const row of (await response.json()).results.bindings){
    const id=row.company.value.split('/').pop();
    const company=row.companyLabel.value;
    if(!/^Q\d+$/.test(id)||company===id||!/^https?:\/\//i.test(row.website.value))continue;
    if(!results.has(id)) results.set(id,{company,website:row.website.value,country:row.countryLabel.value,
      city:row.cityLabel?.value||'',industry:row.industryLabel?.value||'',source:'Wikidata',listing:'https://www.wikidata.org/wiki/'+id,market,people:[]});
    const name=row.personLabel?.value;
    const people=results.get(id).people;
    if(name && !/^Q\d+$/.test(name) && !people.includes(name) && people.length<3)people.push(name);
  }
  return [...results.values()];
}
