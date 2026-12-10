// Reviewed public procurement notices. Do not put recipient addresses in campaign fields.
export const briefs=[
  {
    company:'CDCPDA',due:'2026-12-18', opportunity:'Seattle community website redesign',
    listing:'https://centraldistrictcpda.org/wp-content/uploads/2026/11/V3DRAFTCDCPDA_Website_RFP_November2026.docx.pdf',
    deadline:'18 Dec 2026 · cutoff time unspecified', expires:'2026-12-19T08:00:00Z',
    contact:'Tatjana Schipper',
    notes:'Questions and single-PDF proposals go to info@cdcpda.org. Check local eligibility, community experience and capacity for May 2027 delivery. Confirm cutoff before submitting.'
  },
  {
    company:'Lund',due:'2027-01-04',exact:true,opportunity:'Website redesign, development, hosting and ongoing support',
    listing:'https://lundvt.org/wordpress/wp-content/uploads/2026/11/Lund-Website-Redesign-RFP.pdf',
    deadline:'4 Jan 2027 · 10 am Eastern',expires:'2027-01-04T15:00:00Z',
    contact:'Eric Bronson',
    notes:'Send one PDF to both Eric Bronson (IT, ericb@lundvt.org) and Yvonne Lockerby (operations, yvonnel@lundvt.org). Questions closed Dec 7. Review Dec 14 answers, hosting and support requirements before bidding.'
  }
]
export function currentBriefs(now=Date.now()){
  return briefs.filter(b=>Date.parse(b.expires)>now)
}
export function researchRecord(b){
  return {due:b.due,company:b.company,people:[b.contact],opportunity:b.opportunity,listing:b.listing,
    source:'Public RFP',notes:b.deadline+' · '+b.notes,nextAction:'Check eligibility and submission instructions. Proposal only.'}
}

export function countdown(b,now=Date.now()){
  const ms=Date.parse(b.expires)-now
  if(ms<=0)return {label:'Closed',level:'closed'}
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(now)
  const days=Math.round((Date.parse(b.due)-Date.parse(today))/86400000)
  if(b.exact && ms<86400000){
    const minutes=Math.ceil(ms/60000)
    return {label:minutes<60?minutes+' min left':Math.floor(minutes/60)+'h '+minutes%60+'m left',level:'urgent'}
  }
  return {label:days<0?'Confirm cutoff':days===0?'Due today':days===1?'Due tomorrow':days+' days left',
    level:days<=3?'urgent':days<=10?'soon':'normal'}
}
