// Reviewed public procurement notices. Do not put recipient addresses in campaign fields.
export const briefs=[
  {
    company:'CDCPDA', opportunity:'Seattle community website redesign',
    listing:'https://centraldistrictcpda.org/wp-content/uploads/2026/11/V3DRAFTCDCPDA_Website_RFP_November2026.docx.pdf',
    deadline:'18 Dec 2026 · cutoff time unspecified', expires:'2026-12-19T08:00:00Z',
    contact:'Tatjana Schipper',
    notes:'Questions and single-PDF proposals go to info@cdcpda.org. Check local eligibility, community experience and capacity for May 2027 delivery. Confirm cutoff before submitting.'
  },
  {
    company:'Lund',opportunity:'Website redesign, development, hosting and ongoing support',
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
  return {company:b.company,people:[b.contact],opportunity:b.opportunity,listing:b.listing,
    source:'Public RFP',notes:b.deadline+' · '+b.notes,nextAction:'Check eligibility and submission instructions. Proposal only.'}
}
