import {readFileSync} from 'node:fs';

function install(file,table){
  const sql=readFileSync(new URL('../migrations/'+file+'.sql',import.meta.url),'utf8')
    .replace(/^begin;\n/m,'').replace(/^commit;$/m,'').replace(/^notify pgrst,'reload schema';$/m,'');
  return `if to_regclass('public.creative_os_${table}') is null then
execute $migration$
${sql}$migration$;
end if;`;
}

export const setupSQL=`-- One-time assistant + API connection setup; safe to rerun.
-- Requires the existing creative_os_workspaces table. Does not replace workspace data.
-- Generated from migrations 202611160002 and 202611160003; maintain those source migrations first.
begin;
do $setup$
begin
${install('202611160002_assistant_memory','assistant_conversations')}
${install('202611160003_ai_connections','ai_connections')}
end;
$setup$;
commit;
notify pgrst,'reload schema';
`;
