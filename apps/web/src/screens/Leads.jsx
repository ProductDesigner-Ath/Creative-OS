import { useEffect, useState } from 'react';
import { Dialog } from 'radix-ui';
import { Search, Plus, Clock, X, Check, Upload, Database } from 'lucide-react';
import { Button, Input, Sidebar, GlobalHeader, Segmented, Dropdown, Badge, IconButton } from '@ui';
import { nav, profile } from './Dashboard';
import { key, legacyKey, demo, snapshot, addLeads, previewCSV, money, stages } from '../data/leads.mjs';
import seed from '../data/leads.json';
import './leads.css';

const pages = nav.find((n) => n.id === 'lead-menu').children;
const tabs = {
  discover: ["Today's picks", 'Queue', 'Screened out', 'Dismissed', 'Results'],
  leads: ['All', 'Mine', 'Needs you', 'Won', 'Not now'],
  companies: ['All', 'Prospects', 'Clients', 'Past clients'],
  outreach: ['Needs review', 'Scheduled', 'Sent', 'Replies', 'Blocked', 'Weekly numbers'],
  meetings: ['Upcoming', 'Needs notes', 'Past'],
};
const filters = {
  discover: ['Offer', 'Kind', 'Source'],
  leads: ['Stage', 'Owner'],
  companies: ['Industry', 'Owner'],
  outreach: ['Type'],
  meetings: ['Type', 'Day'],
};
const value = (r, k) =>
  ({
    Industry: r.info?.split(' · ')[0],
    Source: r.info?.split(' via ')[1],
    Type: r.kind || r.name.split(' · ')[0],
  })[k] || r[k.toLowerCase()];
const amount = (r) => Number(String(r.value).replace(/[^0-9.]/g, '')) || 0;
const total = (rows) => money(rows.reduce((s, r) => s + amount(r), 0));
function matches(r, t) {
  switch (t) {
    case 'All':
      return true;
    case 'Mine':
      return ['AK', 'Ath', 'Atharv'].includes(r.owner);
    case 'Needs you':
      return r.needs;
    case 'Won':
    case 'Not now':
      return r.stage === t;
    case 'Clients':
      return /^(Client|Won)/.test(r.status);
    case 'Past clients':
      return r.status === 'Past client';
    case 'Prospects':
      return !matches(r, 'Clients') && !matches(r, 'Past clients');
    case 'Weekly numbers':
      return true;
    default:
      return r.group === t;
  }
}
function initial() {
  try {
    const original = localStorage.getItem(legacyKey);
    if (original !== null) return { data: snapshot(original), locked: true };
    const raw = localStorage.getItem(key);
    const data = raw === null ? demo() : JSON.parse(raw);
    if (!pages.every((p) => Array.isArray(data[p.id]))) throw Error();
    data.discover = data.discover.map((r) =>
      r.until && r.until <= new Date().toISOString().slice(0, 10)
        ? { ...r, until: null, group: "Today's picks", note: r.originalNote }
        : r,
    );
    return { data, raw };
  } catch {
    return { error: 'Could not open saved data. Nothing was changed. Check storage or reload.' };
  }
}
function Panel({ title, action, children }) {
  return (
    <section className="co-card min-w-0 p-[18px]">
      <div className="line justify-between">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Identity({ r }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className="monogram">
        {r.name
          .split(/\s+/)
          .filter((w) => w !== '&')
          .slice(0, 2)
          .map((w) => w[0])
          .join('')
          .toUpperCase()}
      </span>
      <div className="min-w-0">
        <strong>{r.name}</strong>
        <small>{r.info}</small>
      </div>
    </div>
  );
}
function Metrics({ items }) {
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {items.map(([label, num, caption]) => (
        <Panel key={label} title={label}>
          <div className="line mt-2">
            <span className="text-numeric-lg">{num}</span>
            <small>{caption}</small>
          </div>
        </Panel>
      ))}
    </div>
  );
}
function Action(props) {
  return <Button size="sm" variant="secondary" {...props} />;
}
function Table({ rows, open }) {
  return (
    <div className="co-card overflow-x-auto">
      <table>
        <thead>
          <tr>
            {['Company', 'Stage', 'Fit', 'Value', 'Email', 'Next step', 'Owner'].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={() => open('Lead detail', r)}>
              <td>
                <button className="text-left">
                  <Identity r={r} />
                </button>
              </td>
              <td>
                <Badge
                  tone={{ Won: 'success', Proposal: 'brand', Replied: 'info', 'Call booked': 'warning' }[r.stage]}
                >
                  {r.stage}
                </Badge>
              </td>
              <td className="text-success">{r.fit || '—'}</td>
              <td>{r.value}</td>
              <td>{r.email}</td>
              <td>{r.next}</td>
              <td>{r.owner}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function Leads({ route }) {
  const [store, setStore] = useState(initial);
  const [collapsed, toggle] = useState(false);
  const [notice, tell] = useState('');
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => tell(''), 4000);
      return () => clearTimeout(id);
    }
  }, [notice]);
  function save(data, msg) {
    if (store.locked) return;
    try {
      if (localStorage.getItem(key) !== store.raw) throw Error('Changed in another tab. Reload before editing.');
      const raw = JSON.stringify(data);
      localStorage.setItem(key, raw);
      setStore({ data, raw });
      tell(msg);
    } catch (e) {
      throw Error('Not saved. ' + e.message);
    }
  }
  if (store.error)
    return (
      <main role="alert" className="p-8">
        {store.error} <a href="#/dashboard">Dashboard</a>
      </main>
    );
  return (
    <div className="flex h-dvh bg-app py-2.5 pr-2.5">
      <Sidebar
        items={nav}
        activeId={route}
        profile={profile}
        collapsed={collapsed}
        onToggleCollapsed={() => toggle(!collapsed)}
        className="hidden md:flex"
      />
      <main className="desk co-scroll min-w-0 flex-1 overflow-y-auto rounded-card border border-line-default bg-panel px-4 py-7 md:px-6 max-md:ml-2.5">
        <nav className="flex flex-wrap gap-3 mb-5 md:hidden">
          {[{ id: 'dashboard', label: 'Dashboard' }, ...pages].map((p) => (
            <a key={p.id} href={'#/' + p.id} className={route === p.id ? 'text-brand-text' : ''}>
              {p.label}
            </a>
          ))}
        </nav>
        <Workspace key={route + !!store.locked} route={route} {...store} save={save} load={setStore} />
        {notice && (
          <div
            role="status"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-control border border-line-default bg-surface-raised px-5 py-3 shadow-lg"
          >
            {notice}
          </div>
        )}
      </main>
    </div>
  );
}
function Workspace({ route, data, locked, save, load }) {
  const [tab, setTab] = useState(tabs[route][0]),
    [query, search] = useState(''),
    [filter, setFilter] = useState({}),
    [offset, page] = useState(0),
    [expanded, expand] = useState(false),
    [modal, show] = useState(null),
    [error, fail] = useState('');
  const discover = route === 'discover',
    leads = route === 'leads',
    companies = route === 'companies',
    mail = route === 'outreach',
    meet = route === 'meetings';
  const all = data[route].filter((r) => !r.archived);
  const subset = (t) => all.filter((r) => matches(r, t));
  const rows = subset(tab).filter(
    (r) =>
      Object.entries(filter).every(([k, v]) => !v || value(r, k) === v) &&
      JSON.stringify(Object.values(r)).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const [sort, order] = useState('');
  if (sort === 'Value') rows.sort((a, b) => amount(b) - amount(a));
  if (sort === 'Name') rows.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'Needs you first') rows.sort((a, b) => Number(!!b.needs) - Number(!!a.needs));
  const limit = companies ? 9 : 10,
    start = Math.min(offset, Math.floor(Math.max(0, rows.length - 1) / limit) * limit);
  const visible = leads || companies ? rows.slice(start, start + limit) : rows;
  function reset(t) {
    setTab(t);
    search('');
    page(0);
    setFilter({});
    expand(false);
  }
  function open(type, r = {}) {
    fail('');
    show({ type, r });
  }
  function commit(next, msg) {
    try {
      save(next, msg);
      show(null);
      fail('');
    } catch (e) {
      fail(e.message);
    }
  }
  function update(r, patch, msg) {
    commit({ ...data, [route]: data[route].map((x) => (x.id === r.id ? { ...x, ...patch } : x)) }, msg);
  }
  function accept(picks) {
    const accepted = picks.map((p) => ({
      ...p,
      id: crypto.randomUUID(),
      stage: 'New',
      owner: 'AK',
      email: 'Not started',
      next: 'Find contact',
      needs: true,
    }));
    const next = addLeads(data, accepted);
    commit(
      { ...next, discover: data.discover.map((r) => (picks.includes(r) ? { ...r, group: 'Results' } : r)) },
      accepted.length + ' accepted · View in All leads',
    );
  }
  const active = all.filter((r) => !['Won', 'Lost', 'Not now', 'Skipped'].includes(r.stage));
  const summary = {
    discover:
      subset(tabs.discover[0]).length +
      ' picks for you today. ' +
      subset('Queue').length +
      ' companies waiting for review.',
    leads:
      active.length +
      ' open leads worth ' +
      total(active) +
      '. ' +
      subset('Needs you').length +
      ' need you today.',
    companies:
      all.length +
      ' companies · ' +
      subset('Prospects').length +
      ' prospects · ' +
      subset('Clients').length +
      ' clients · ' +
      subset('Past clients').length +
      ' past clients.',
    outreach:
      subset('Needs review').length + ' messages for review · ' + subset('Scheduled').length + ' scheduled.',
    meetings: subset('Upcoming').length + ' upcoming calls · ' + subset('Needs notes').length + ' need notes.',
  };
  const metrics = discover
    ? [
        ['Found this week', all.length, 'Sample sources'],
        ['Picked for you today', subset(tabs.discover[0]).length, 'Ready to review'],
        ['Accepted this week', subset('Results').length, 'In All leads'],
        ['Fit rate', '62%', '+5 pts vs Nov'],
      ]
    : mail
      ? [
          ['Sent this week', 142, '+18 vs last week'],
          ['Reply rate', '11%', '16 replies this week'],
          ['Meetings booked', 5, '3 from replies'],
          ['Waiting on you', subset('Needs review').length, 'Emails and proposals'],
        ]
      : [
          ['This week', all.length, subset('Upcoming').length + ' still to come'],
          ['Show rate', '92%', '+6 pts vs Nov'],
          ['Meeting to proposal', '64%', '7 of 11 since Oct'],
          ['Booked on cal.com', 5, '3 from replies'],
        ];
  const picks = tab === tabs.discover[0];
  const duplicate = companies && !locked && !data.separate && all.some((r) => r.name === 'Kestrel Labs Ltd');
  function list(items) {
    return items.map((r) => (
      <div className="line entry" key={r.id}>
        <div className="flex-1 min-w-36">
          <Identity r={r} />
          <small>{r.note}</small>
        </div>
        <Badge>{r.kind}</Badge>
        {!locked && (
          <Action
            onClick={() =>
              update(
                r,
                {
                  group: tab === 'Queue' ? tabs.discover[0] : 'Queue',
                  until: null,
                  note: r.originalNote || r.note,
                },
                'Moved ' + r.name,
              )
            }
          >
            {tab === 'Queue' ? 'Move to picks' : 'Restore to queue'}
          </Action>
        )}
        {tab === 'Queue' && <Action onClick={() => open('Dismiss', r)}>Remove</Action>}
      </div>
    ));
  }
  return (
    <div className="flex flex-col gap-5">
      <GlobalHeader
        title={pages.find((p) => p.id === route).label}
        subtitle={summary[route]}
        actions={
          <div className="line">
            <Input
              className="!w-[min(280px,65vw)]"
              aria-label="Search"
              leadingIcon={Search}
              placeholder={'Search ' + route}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                page(0);
              }}
            />
            <Action leadingIcon={Database} onClick={() => open('Workspace data')}>
              {locked ? 'Read only' : 'Local demo'}
            </Action>
          </div>
        }
      />
      {locked && (
        <p className="text-warning">
          Read-only snapshot · No changes or sends. Open Workspace data to switch views.
        </p>
      )}
      <div className="line justify-between mt-2">
        <Segmented
          variant="tabs"
          label="Views"
          value={tab}
          onChange={reset}
          options={tabs[route].map((t) => ({
            value: t,
            label: t === 'Weekly numbers' || t === 'Results' ? t : t + ' · ' + subset(t).length,
          }))}
        />
        <div className="line">
          {filters[route].map((k) => (
            <Dropdown
              key={k}
              label={k}
              value={filter[k] || 'All'}
              options={['All', ...new Set(all.map((r) => value(r, k)).filter(Boolean))].map((v) => ({
                value: v,
                label: k + ': ' + v,
              }))}
              onChange={(v) => {
                setFilter({ ...filter, [k]: v === 'All' ? '' : v });
                page(0);
              }}
            />
          ))}
          {(companies || leads) && (
            <Dropdown
              label="Sort"
              value={sort || 'Default'}
              options={['Default', 'Name', 'Value', ...(leads ? ['Needs you first'] : [])].map((v) => ({
                value: v,
                label: 'Sort: ' + v,
              }))}
              onChange={(v) => {
                order(v);
                page(0);
              }}
            />
          )}
          {!locked && (
            <>
              {leads && (
                <Action leadingIcon={Upload} onClick={() => open('Import CSV')}>
                  Import CSV
                </Action>
              )}
              {discover && <Action onClick={() => open('Rules & sources')}>Rules</Action>}
              {meet && <Action onClick={() => open('Booking link')}>Booking link</Action>}
              <Button
                size="sm"
                leadingIcon={discover ? undefined : Plus}
                onClick={() =>
                  open(
                    {
                      discover: 'Scan now',
                      leads: 'Add lead',
                      companies: 'Add company',
                      outreach: 'New sequence',
                      meetings: 'Book meeting',
                    }[route],
                  )
                }
              >
                {
                  {
                    discover: 'Scan now',
                    leads: 'Add lead',
                    companies: 'Add company',
                    outreach: 'New sequence',
                    meetings: 'Book meeting',
                  }[route]
                }
              </Button>
            </>
          )}
        </div>
      </div>
      {error && !modal && <p role="alert">{error}</p>}
      {!locked && !companies && !leads && <Metrics items={metrics} />}
      {leads && (
        <Panel
          title="Pipeline by stage"
          action={
            <small>
              {active.length} open · {total(active)}
            </small>
          }
        >
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mt-4">
            {[...new Set([...stages.slice(0, 6), ...all.map((l) => l.stage)])].map((s, i) => {
              const group = all.filter((l) => l.stage === s);
              return (
                <button
                  key={s}
                  className="text-left hover:bg-hover p-1"
                  onClick={() => {
                    reset('All');
                    setFilter({ Stage: s });
                  }}
                >
                  <div
                    className={
                      'h-1 rounded-full mb-2 ' +
                      ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-success', 'bg-active'][i % 6]
                    }
                  />
                  {s}
                  <div className="line">
                    <b className="text-h4">{group.length}</b>
                    <small>{total(group)}</small>
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>
      )}
      {duplicate && (
        <div className="co-card line p-4">
          <span className="flex-1">Kestrel Labs and Kestrel Labs Ltd look like the same company.</span>
          <Action onClick={() => commit({ ...data, separate: true }, 'Kept separate')}>Not the same</Action>
          <Button size="sm" onClick={() => open('Review merge')}>
            Review merge
          </Button>
        </div>
      )}
      {!rows.length && (
        <Panel title="No results">
          <p className="my-4">
            {locked ? 'This snapshot has no matching records.' : 'No matching records in this view.'}
          </p>
          <Action onClick={() => reset(tabs[route][0])}>Clear filters</Action>
        </Panel>
      )}
      {leads && !!rows.length && <Table rows={visible} open={open} />}
      {companies && (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {visible.map((r) => (
            <button
              key={r.id}
              onClick={() => open('Company detail', r)}
              className="co-card co-card-interactive flex flex-col gap-5 text-left p-[18px] min-h-[180px]"
            >
              <Identity r={r} />
              <div className="line justify-between w-full">
                <div>
                  <small>{r.label || 'Value'}</small>
                  {r.value || '—'}
                </div>
                <div>
                  <small>People</small>
                  {r.people ?? '—'}
                </div>
                <div>
                  <small>Last touch</small>
                  {r.touch || '—'}
                </div>
              </div>
              <div className="line">
                <Badge tone="info">{r.status}</Badge>
                {r.next}
              </div>
            </button>
          ))}
        </div>
      )}
      {(leads || companies) && !!rows.length && (
        <div className="line justify-end">
          <small className="mr-auto">
            Showing {start + 1}–{start + visible.length} of {rows.length}
          </small>
          <Action disabled={!start} onClick={() => page(start - limit)}>
            Previous
          </Action>
          <Action disabled={start + limit >= rows.length} onClick={() => page(start + limit)}>
            Next
          </Action>
        </div>
      )}

      {discover && !locked && (
        <div className="split">
          <Panel
            title={tab}
            action={
              picks &&
              !!rows.length && <Action onClick={() => open('Accept all')}>Accept all {rows.length}</Action>
            }
          >
            {picks ? (
              <>
                <small>Sample scan · 08:00 IST · 9 of 10 sources OK</small>
                {rows.slice(0, expanded ? undefined : 5).map((r) => (
                  <article className="entry line" key={r.id}>
                    <div className="flex-1 min-w-48">
                      <div className="line">
                        <Identity r={{ name: r.name }} />
                        <Badge tone="brand">{r.kind}</Badge>
                        {r.offer && <Badge>{r.offer}</Badge>}
                      </div>
                      <small className="my-1">{r.info}</small>
                      <div className="line">
                        {r.evidence?.map((e) => (
                          <Badge key={e} dot={false}>
                            {e}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-2 text-fg-secondary">{r.note}</p>
                    </div>
                    <div className="text-right">
                      <small>Fit</small>
                      <b className="text-h4 text-success">{r.fit || '—'}</b>
                      <small>{r.rank}</small>
                      <div className="line mt-2">
                        <IconButton label={'Snooze ' + r.name} icon={Clock} onClick={() => open('Snooze', r)} />
                        <IconButton icon={X} label={'Dismiss ' + r.name} onClick={() => open('Dismiss', r)} />
                        <Button size="sm" leadingIcon={Check} onClick={() => accept([r])}>
                          Accept
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
                {rows.length > 5 && (
                  <Action block onClick={() => expand(!expanded)}>
                    {expanded ? 'Show fewer' : 'Show ' + (rows.length - 5) + ' more picks'}
                  </Action>
                )}
              </>
            ) : tab === 'Results' ? (
              rows.map((r) => (
                <a href="#/leads" className="block entry" key={r.id}>
                  {r.name} · Accepted →
                </a>
              ))
            ) : (
              list(rows)
            )}
          </Panel>
          <aside>
            <Panel
              title={'Queue · ' + subset('Queue').length}
              action={<Action onClick={() => reset('Queue')}>See all</Action>}
            >
              {subset('Queue').map((r) => (
                <button
                  className="line entry w-full text-left justify-between"
                  key={r.id}
                  onClick={() => reset('Queue')}
                >
                  <Identity r={r} />
                  <Badge>{r.kind}</Badge>
                </button>
              ))}
            </Panel>
            <Panel
              title={'Screened out · ' + subset('Screened out').length}
              action={<Action onClick={() => reset('Screened out')}>Review</Action>}
            >
              <p>Review companies outside your rules and restore any to the queue.</p>
            </Panel>
          </aside>
        </div>
      )}
      {mail && !!rows.length && (
        <div className="split">
          <aside>
            {(tab === 'Needs review' && !locked ? [tab, 'Scheduled'] : [tab]).map((t) => (
              <Panel
                key={t}
                title={t === 'Needs review' ? 'Waiting for your review' : t === 'Scheduled' ? 'Next to send' : t}
              >
                {t === 'Weekly numbers'
                  ? ['Needs review', 'Scheduled', 'Sent', 'Replies', 'Blocked'].map((k) => (
                      <button key={k} className="line entry w-full justify-between" onClick={() => reset(k)}>
                        {k}
                        <strong>{subset(k).length}</strong>
                      </button>
                    ))
                  : (t === tab ? rows : subset(t)).map((r) => (
                      <article key={r.id} className="entry line">
                        <div className="flex-1 min-w-44">
                          <div className="line">
                            <Identity r={{ name: r.name }} />
                            <Badge tone="info">{r.kind || 'Email'}</Badge>
                          </div>
                          <small className="mt-2">{r.details.slice(0, 2).join(' · ')}</small>
                        </div>
                        <div>{!locked && r.details.slice(2, -1).map((x) => <small key={x}>{x}</small>)}</div>
                        <Action onClick={() => open('Message', r)}>
                          {r.group === 'Needs review'
                            ? 'Review'
                            : r.group === 'Replies'
                              ? r.reply || 'Reply type'
                              : 'Details'}
                        </Action>
                      </article>
                    ))}
              </Panel>
            ))}
          </aside>
          <aside>
            {!locked && (
              <Panel title="Sagorika · 2 mailboxes" action={<Badge>Demo</Badge>}>
                <p>satavuestudio.com</p>
                <small>6 of 15 · bounce 0.7%</small>
                <p>withsatavue.com</p>
                <small>3 of 15 · bounce 0.9%</small>
              </Panel>
            )}
            <Panel title="Review policy">
              <p>First emails and proposals wait for approval. Follow-ups stop on reply.</p>
              <small>Preview only. No emails will be sent.</small>
            </Panel>
          </aside>
        </div>
      )}
      {meet && !!rows.length && (
        <div className="split">
          <Panel title={tab}>
            {rows.map((r, i) => (
              <div key={r.id}>
                {rows[i - 1]?.day !== r.day && <h3 className="mt-4">{r.day}</h3>}
                <div className="line entry">
                  <div>
                    {r.time}
                    <small>{r.end}</small>
                  </div>
                  <div className="flex-1 min-w-40">
                    <strong>{r.name}</strong>
                    <small>{r.info}</small>
                  </div>
                  {!locked && <Badge tone="success">{r.group === 'Upcoming' ? 'Brief ready' : r.group}</Badge>}
                  <Action onClick={() => open('Meeting brief', r)}>
                    {r.group === 'Needs notes' ? 'Add notes' : 'Brief'}
                  </Action>
                </div>
              </div>
            ))}
          </Panel>
          <aside>
            <Panel title="Needs notes">
              {subset('Needs notes').map((r) => (
                <div key={r.id} className="entry">
                  <p>{r.name}</p>
                  <Action onClick={() => open('Meeting brief', r)}>Add notes</Action>
                </div>
              ))}
            </Panel>
            {!locked && (
              <Panel title="Your availability">
                <p>Mon–Thu · 10:00–12:00, 14:00–17:00</p>
                <p>Fri · 10:00–12:00</p>
                <small>15 min between calls · Cal.com</small>
              </Panel>
            )}
          </aside>
        </div>
      )}
      {modal && (
        <Editor
          {...{ ...modal, rows, locked, load, save, commit, update, data, accept, error, fail }}
          close={() => {
            show(null);
            fail('');
          }}
        />
      )}
    </div>
  );
}
function Editor({ type, r, rows, locked, load, commit, update, data, accept, error, fail, close }) {
  const [preview, setPreview] = useState(null),
    [section, select] = useState('Overview');
  const lead = type === 'Lead detail',
    company = type === 'Company detail',
    message = type === 'Message',
    meeting = type === 'Meeting brief';
  const drawer = lead || company || message || meeting;
  const field = (label, name, kind = 'text', required = false, initial = '') => (
    <label>
      {label}
      <Input
        name={name}
        type={kind}
        required={required}
        defaultValue={initial}
        pattern={required && kind === 'text' ? '.*\\S.*' : undefined}
      />
    </label>
  );
  const options = (label, name, list, initial) => (
    <label>
      {label}
      <select name={name} defaultValue={initial}>
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  const submit = (label) => <Button type="submit">{label}</Button>;
  function handle(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const row = {
      ...f,
      id: crypto.randomUUID(),
      name: f.name?.trim(),
      owner: 'AK',
      stage: 'New',
      email: 'Not started',
      next: 'Review lead',
      value: money(f.value),
    };
    switch (type) {
      case 'Add lead':
      case 'Add company':
        if (
          data[type === 'Add lead' ? 'leads' : 'companies'].some(
            (x) =>
              x.name.toLowerCase() === row.name.toLowerCase() &&
              (type === 'Add company' || (x.address || '').toLowerCase() === f.address.toLowerCase()),
          )
        )
          return fail('Already exists. No changes made.');
        return commit(
          type === 'Add lead'
            ? addLeads(data, [row])
            : { ...data, companies: [{ ...row, status: 'Prospect' }, ...data.companies] },
          row.name + ' added',
        );
      case 'Import CSV':
        return commit(addLeads(data, preview.added), 'Imported ' + preview.added.length + ' leads');
      case 'Dismiss':
      case 'Snooze':
        return update(
          r,
          {
            group: 'Dismissed',
            note: f.reason || 'Snoozed until ' + f.date,
            originalNote: r.originalNote || r.note,
            until: f.date,
          },
          type === 'Snooze' ? 'Snoozed' : 'Dismissed',
        );
      case 'Lead detail':
        return update(r, f, 'Lead updated');
      case 'Company detail':
        return update(
          r,
          {
            [section]: [...(r[section] || []), f.entry],
            ...(section === 'People' ? { people: Number(r.people || 0) + 1 } : {}),
          },
          'Saved',
        );
      case 'Meeting brief':
        return update(r, { note: f.note, group: 'Past' }, 'Notes saved');
      case 'Book meeting':
        if (data.meetings.some((x) => x.day === f.day && x.time === f.time))
          return fail('That time is already booked.');
        return commit(
          { ...data, meetings: [{ ...row, group: 'Upcoming' }, ...data.meetings] },
          'Meeting saved locally',
        );
      case 'New sequence':
        return commit(
          {
            ...data,
            outreach: [
              { ...row, group: 'Needs review', kind: 'First email', details: [f.address], draft: f.draft },
              ...data.outreach,
            ],
          },
          'Draft created',
        );
      case 'Message':
        return update(
          r,
          r.group === 'Replies' ? { reply: f.reply } : { draft: f.draft, group: 'Scheduled' },
          'Saved locally',
        );
    }
  }
  async function read(e) {
    const file = e.target.files[0];
    if (!file) return;
    fail('');
    setPreview(null);
    try {
      const raw = await file.text();
      if (type === 'Import CSV') setPreview(previewCSV(raw, data.leads));
      else {
        load({ data: snapshot(raw), locked: true, manual: true });
        close();
      }
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <Dialog.Root open onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          className={
            'desk fixed z-50 bg-panel border border-line-default overflow-auto p-6 shadow-xl ' +
            (drawer
              ? 'right-0 top-0 h-dvh w-full max-w-[560px]'
              : 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94vw] max-w-lg max-h-[90dvh] rounded-card')
          }
        >
          <div className="line justify-between">
            <Dialog.Title className="text-h4">{type}</Dialog.Title>
            <IconButton icon={X} label="Close" onClick={close} />
          </div>
          <Dialog.Description className="my-4 text-fg-muted">
            {locked
              ? 'Read only · Original data unchanged'
              : 'Local demo · Saved in this browser only. No emails or invitations sent.'}
          </Dialog.Description>
          <form onSubmit={handle} className="flex flex-col gap-4">
            {drawer && <Identity r={r} />}
            {type === 'Workspace data' && (
              <>
                <p>
                  Open a Creative OS v1 backup as a read-only snapshot. The file stays in memory and does not
                  replace any records. Reload to return to the default workspace.
                </p>
                <label>
                  Open JSON backup
                  <input type="file" accept=".json" onChange={read} />
                </label>
                {locked && (
                  <Action
                    onClick={() => {
                      load(initial());
                      close();
                    }}
                  >
                    Return to default workspace
                  </Action>
                )}
              </>
            )}
            {type === 'Import CSV' && (
              <>
                <label>
                  Choose CSV with a Company column
                  <input type="file" accept=".csv" onChange={read} />
                </label>
                {preview && (
                  <>
                    <p>
                      {preview.added.length} new · {preview.skipped} duplicates skipped
                    </p>
                    {preview.added.slice(0, 10).map((x) => (
                      <p key={x.id}>
                        {x.name} · {x.address}
                      </p>
                    ))}
                    {!!preview.added.length && submit('Import ' + preview.added.length)}
                  </>
                )}
              </>
            )}
            {['Add lead', 'Add company', 'New sequence'].includes(type) && (
              <>
                {field('Company', 'name', 'text', true)}
                {type === 'New sequence' ? (
                  <>
                    {field('Recipient', 'address', 'email', true)}
                    <label>
                      First email
                      <textarea name="draft" required />
                    </label>
                  </>
                ) : (
                  <>
                    {field('Website', 'website')}
                    {field('Industry', 'info')}
                    {field('Contact', 'contact')}
                    {field('Email', 'address', 'email')}
                    {field('Deal value (USD)', 'value', 'number')}
                  </>
                )}
                {submit(type)}
              </>
            )}
            {type === 'Review merge' && (
              <>
                <p>Keep Kestrel Labs and hide Kestrel Labs Ltd as a duplicate. Both records remain stored.</p>
                <Button
                  onClick={() =>
                    commit(
                      {
                        ...data,
                        companies: data.companies.map((c) =>
                          c.id === 'companies9' ? { ...c, archived: true, mergedInto: 'companies0' } : c,
                        ),
                      },
                      'Duplicate hidden',
                    )
                  }
                >
                  Confirm merge
                </Button>
              </>
            )}
            {type === 'Accept all' && (
              <>
                <p>Add all {rows.length} visible picks to All leads?</p>
                <Button onClick={() => accept(rows)}>Accept all {rows.length}</Button>
              </>
            )}
            {type === 'Dismiss' && (
              <>
                {options('Reason', 'reason', [
                  'Poor fit',
                  'Wrong region',
                  'Too large',
                  'No design budget',
                  'Already contacted',
                ])}
                {submit('Dismiss')}
              </>
            )}
            {type === 'Snooze' && (
              <>
                <label>
                  Return on
                  <input
                    type="date"
                    name="date"
                    required
                    min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                  />
                </label>
                {submit('Snooze')}
              </>
            )}
            {['Rules & sources', 'Scan now'].includes(type) && (
              <>
                <p>Funding news · LinkedIn · Job boards</p>
                <p>
                  Review funding, launch, hiring and project signals. Live scanning is unavailable in the demo.
                </p>
                <a href="#/leads" className="text-brand-text">
                  Open All leads to import CSV →
                </a>
              </>
            )}
            {lead && (
              <>
                <p>
                  {r.contact} {r.address} · {r.email} · {r.value}
                </p>
                <p>{r.note}</p>
                <p className="whitespace-pre-wrap">{r.draft}</p>
                {locked ? (
                  <p>
                    {r.stage} · {r.next}
                  </p>
                ) : (
                  <>
                    {options('Stage', 'stage', [...new Set([...stages, r.stage])], r.stage)}
                    {field('Next step', 'next', 'text', false, r.next)}
                    {submit('Save changes')}
                    <Action onClick={() => update(r, { archived: true }, 'Lead archived')}>Archive</Action>
                  </>
                )}
              </>
            )}
            {company && (
              <>
                <Segmented
                  variant="tabs"
                  label="Company"
                  options={['Overview', 'People', 'Deals', 'Emails', 'Meetings', 'Files']}
                  value={section}
                  onChange={select}
                />
                {section === 'Overview' && (
                  <p>
                    {r.status} · {r.value} · {r.next} {r.website}
                  </p>
                )}
                {section === 'Files' && <p>File storage is unavailable in this preview.</p>}
                {(
                  { People: data.leads, Deals: data.leads, Emails: data.outreach, Meetings: data.meetings }[
                    section
                  ] || []
                )
                  .filter((x) => x.name.includes(r.name))
                  .map((x) => (
                    <p key={x.id}>
                      {section === 'People'
                        ? [x.contact, x.address].filter(Boolean).join(' · ') || 'No contact details'
                        : section === 'Deals'
                          ? x.stage + ' · ' + x.value
                          : x.name + ' · ' + x.group}
                    </p>
                  ))}
                {r[section]?.map((a, i) => (
                  <p key={i}>{a}</p>
                ))}
                {!locked && ['People', 'Overview'].includes(section) && (
                  <div key={section}>
                    {field(section === 'People' ? 'Person' : 'Activity', 'entry', 'text', true)}
                    {submit(section === 'People' ? 'Add person' : 'Log activity')}
                  </div>
                )}
              </>
            )}
            {type === 'Booking link' && (
              <>
                <p>cal.com/satavue/15min</p>
                <Action
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText('https://cal.com/satavue/15min');
                      close();
                    } catch {
                      fail('Copy the link above manually.');
                    }
                  }}
                >
                  Copy link
                </Action>
              </>
            )}
            {type === 'Book meeting' && (
              <>
                {field('Meeting title', 'name', 'text', true)}
                {field('Guest', 'info', 'text', true)}
                {field('Date', 'day', 'date', true)}
                {field('Start', 'time', 'time', true)}
                {submit('Save meeting locally')}
              </>
            )}
            {meeting && (
              <>
                <p>
                  {r.day} · {r.time}
                </p>
                {data.leads
                  .filter((x) => r.name.includes(x.name))
                  .map((x) => (
                    <p key={x.id}>
                      {x.stage} · {x.value} · {x.next}
                    </p>
                  ))}
                {locked ? (
                  <p>{r.note}</p>
                ) : (
                  <>
                    <label>
                      Meeting notes
                      <textarea name="note" defaultValue={r.note} required />
                    </label>
                    {submit('Save notes')}
                    <Action onClick={() => update(r, { group: 'Past', note: 'No show' }, 'Marked as no-show')}>
                      Mark no-show
                    </Action>
                  </>
                )}
              </>
            )}
            {message && (
              <>
                <p>{r.kind}</p>
                {r.details.map((line, i) => (
                  <p className="whitespace-pre-wrap" key={i}>
                    {line}
                  </p>
                ))}
                {!locked && (
                  <>
                    {r.group === 'Needs review' && (
                      <>
                        <label>
                          Message
                          <textarea
                            rows={12}
                            name="draft"
                            required
                            defaultValue={r.draft || (r.name === 'Harbor & Pine' ? seed.draft.join('\n\n') : '')}
                          />
                        </label>
                        {submit('Approve and schedule')}
                      </>
                    )}
                    {r.group === 'Replies' && (
                      <>
                        {options(
                          'Reply type',
                          'reply',
                          ['Interested', 'Not now', 'Declined', 'Do not contact'],
                          r.reply,
                        )}
                        {submit('Save reply type')}
                      </>
                    )}
                    {r.group === 'Scheduled' && (
                      <>
                        <p>{r.draft}</p>
                        <Action onClick={() => update(r, { group: 'Needs review' }, 'Returned to review')}>
                          Cancel schedule
                        </Action>
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="text-error">
                {error}
              </p>
            )}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
