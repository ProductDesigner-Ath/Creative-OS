import {createHmac} from 'node:crypto';
import {emailAddress} from './outreach-server.mjs';
import {normalizeLead} from '../model.mjs';

function sign(env,owner,values){
  return createHmac('sha256',env.GMAIL_TOKEN_ENCRYPTION_KEY)
    .update(JSON.stringify(['warmup-v1',owner,...values])).digest('hex');
}

export function isTestContact(env,owner,lead){
  return Boolean(lead.testSignature && lead.testSignature===sign(env,owner,[lead.id,lead.email]));
}

export function hasEdit(env,owner,lead){
  return Boolean(lead.testSlot && lead.testApproval===sign(env,owner,
    [lead.id,lead.email,lead.subject,lead.body,lead.testSlot,lead.mailbox]));
}

export function buildReview(env,owner,input,slot){
  const email=emailAddress(slot?.recipient || input.email);
  const subject=input.subject?.trim();
  const body=input.body?.trim();
  if(!subject || !body || subject.length>180 || body.length>4000 || /[\r\n\x00-\x1f]/.test(subject) || body.includes('\0'))
    throw Error('invalid_message');
  const fingerprint=slot?.fingerprint || 'contact';
  const id='test-'+sign(env,owner,[email,fingerprint]).slice(0,28);
  const company='Internal test · '+ email;
  const lead=normalizeLead({company,email,subject,body,market:'Internal',source:'Mailbox warm-up',emailStage:'Approved to send'},id);
  if(slot){
    lead.mailbox=slot.mailbox;
    lead.testSlot=fingerprint;
    lead.testApproval=sign(env,owner,[id,email,subject,body,fingerprint,slot.mailbox]);
  }else{
    lead.testSignature=sign(env,owner,[id,email]);
  }
  return lead;
}

export const redactFooter = text => (text||'').replace(/(\/api\/outreach\/unsubscribe\?token=)[a-f0-9]{64}/gi,'$1[private]');
