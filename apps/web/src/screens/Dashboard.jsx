import {useState} from 'react';
import {
  BookOpen,
  Calendar,
  CheckCheck,
  ChevronRight,
  FileText,
  FolderKanban,
  House,
  Inbox,
  Info,
  LogOut,
  Bell,
  Plus,
  Repeat,
  Settings,
  Sparkles,
  Target,
  User,
  Wallet,
} from 'lucide-react';
import {
  Avatar,
  AvatarStack,
  Badge,
  BarChart,
  Button,
  Card,
  CardHeader,
  CardLink,
  DotMatrix,
  Dropdown,
  GlobalHeader,
  IconButton,
  MiniBar,
  PriorityTag,
  ProgressBar,
  Reveal,
  RowHighlight,
  SearchField,
  Segmented,
  Sidebar,
  SparkBars,
  SplitBar,
  Stat,
  CountUp,
} from '@ui';
import avatar from '@ui-assets/avatar-ath.png';
import {attention, clients, coldEmails, leads, newLeads, projects, revenue, tasks} from '../data/dashboard.js';
import {go} from '../router.js';

export const nav = [
  {id: 'dashboard', label: 'Dashboard', icon: House},
  {id: 'approvals', label: 'Approvals', icon: CheckCheck, count: 6},
  {id: 'inbox', label: 'Inbox', icon: Inbox, count: 3},
  {id: 'lead-menu', label: 'Leads', icon: Target, children: [{id: 'discover', label: 'Discover'}, {id: 'leads', label: 'All leads'}, {id: 'companies', label: 'Companies'}, {id: 'outreach', label: 'Outreach'}, {id: 'meetings', label: 'Meetings'}]},
  {id: 'proposals', label: 'Proposals', icon: FileText},
  {id: 'projects', label: 'Projects', icon: FolderKanban, children: [{id: 'active-projects', label: 'Active'}, {id: 'deliverables', label: 'Deliverables'}]},
  {id: 'finance', label: 'Finance', icon: Wallet, children: [{id: 'invoices', label: 'Invoices'}, {id: 'payments', label: 'Payments'}]},
  'divider',
  {id: 'assistant', label: 'Assistant', icon: Sparkles},
  {id: 'knowledge', label: 'Knowledge', icon: BookOpen},
  {id: 'settings', label: 'Settings', icon: Settings},
];

export const profile = {
  name: 'Ath',
  role: 'Satavue · Owner',
  avatar,
  menu: [
    {label: 'Your profile', icon: User},
    {label: 'Workspace settings', icon: Settings},
    {label: 'Switch workspace', icon: Repeat},
    {label: 'Help & support', icon: Info},
    'divider',
    {label: 'Log out', icon: LogOut, danger: true, onSelect: () => go('login')},
  ],
};

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

// Figma: Build - Sign up & login / Dashboard v2.
export function Dashboard({route}) {
  const [collapsed, setCollapsed] = useState(false);
  const [period, setPeriod] = useState('Month');
  const [month, setMonth] = useState('Dec 2026');
  const [clientRange, setClientRange] = useState('This month');
  const [leadRange, setLeadRange] = useState('Last 30 days');

  return (
    <div className="flex h-dvh gap-0 bg-app p-2.5 pl-0">
      <Sidebar
        items={nav}
        activeId={route === 'dashboard' ? 'dashboard' : route}
        profile={profile}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        className="hidden md:flex"
      />
      <main className="co-scroll flex min-w-0 flex-1 flex-col gap-[30px] overflow-y-auto rounded-card border border-[var(--co-alpha-white-6)] bg-panel pb-[35px] pl-6 pr-5 pt-7 max-md:ml-2.5">
        <a className="md:hidden text-fg-secondary" href="#/discover">Leads →</a>
        <GlobalHeader
          title={`${greeting()}, Ath`}
          subtitle="14 tasks are waiting on you. AI handled 23 overnight."
          actions={
            <>
              <SearchField className="w-[300px] max-lg:hidden" />
              <Button leadingIcon={Plus}>New</Button>
              <IconButton icon={Bell} label="Notifications, 2 unread" dot />
            </>
          }
        />

        <Reveal className="flex flex-col gap-5" stagger={0.06}>
          {/* Row 1 */}
          <div className="grid gap-5 xl:grid-cols-[545fr_285fr_260fr] md:grid-cols-2">
            <Card className="gap-2.5 md:col-span-2 xl:col-span-1">
              <CardHeader
                title="Revenue"
                action={
                  <>
                    <Segmented label="Revenue period" options={['Month', 'Quarter', 'Custom']} value={period} onChange={setPeriod} />
                    <Dropdown label="Month" value={month} onChange={setMonth} options={['Dec 2026', 'Nov 2026', 'Oct 2026', 'Sep 2026']} />
                  </>
                }
              />
              <Stat
                value={revenue.total}
                format={money}
                caption={revenue.delta}
                captionTone="success"
                extra={
                  <a href="#/invoices" className="co-press group inline-flex h-[26px] items-center gap-1.5 rounded-full border border-success-border bg-success-subtle pl-2.5 pr-2 text-caption text-success hover:brightness-125">
                    {revenue.unpaid}
                    <ChevronRight aria-hidden className="size-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </a>
                }
              />
              <BarChart data={revenue.months} current="Dec" format={(v) => `$${(v / 1000).toFixed(1)}k`} className="mt-auto pt-6" />
            </Card>

            <Card className="gap-[9px]">
              <CardHeader title="Leads right now" action={<CardLink href="#/leads">View</CardLink>} />
              <Stat value={leads.open} caption="open leads" />
              <SplitBar segments={leads.segments} className="mb-1.5" />
              <ul className="-mx-2 flex flex-col">
                {leads.segments.map((s) => (
                  <RowHighlight as="li" key={s.label} className="flex h-7 items-center gap-2 px-2">
                    <span aria-hidden className="size-2 rounded-full" style={{background: s.color}} />
                    <span className="flex-1 text-body-sm text-fg-secondary">{s.label}</span>
                    <span className="text-label-md tabular-nums text-fg-primary">{s.value}</span>
                  </RowHighlight>
                ))}
              </ul>
            </Card>

            <Card className="gap-3">
              <CardHeader title="Clients acquired" action={<Dropdown label="Range" value={clientRange} onChange={setClientRange} options={['This month', 'Last month', 'This quarter']} />} />
              <Stat value={clients.count} caption={clients.delta} captionTone="success" />
              <ul className="-mx-2 flex flex-col">
                {clients.list.map((c) => (
                  <RowHighlight as="li" key={c.name} className="flex h-7 items-center gap-2.5 px-2">
                    <Avatar size="xs" initials={c.initials} />
                    <span className="flex-1 truncate text-body-sm text-fg-primary">{c.name}</span>
                    <span className="text-body-sm tabular-nums text-fg-tertiary">{c.value}</span>
                  </RowHighlight>
                ))}
              </ul>
            </Card>
          </div>

          {/* Row 2 */}
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-[285fr_445fr_360fr]">
            <Card className="gap-3">
              <CardHeader title="Pending tasks" action={<CardLink href="#/approvals">View all tasks</CardLink>} />
              <Stat value={tasks.pending} caption="waiting on you" />
              <ul className="-mx-2 flex flex-col">
                {tasks.rows.map((t, i) => (
                  <RowHighlight as="li" key={t.label} className="flex h-7 items-center gap-2 px-2">
                    <span className="flex-1 text-body-sm text-fg-secondary">{t.label}</span>
                    <MiniBar value={t.value} max={6} delay={i * 0.08} />
                    <span className="w-3 text-right text-label-md tabular-nums text-fg-primary">{t.value}</span>
                  </RowHighlight>
                ))}
              </ul>
            </Card>

            <Card className="gap-2.5">
              <CardHeader title="New leads per day" action={<Dropdown label="Range" value={leadRange} onChange={setLeadRange} options={['Last 7 days', 'Last 30 days', 'Last 90 days']} />} />
              <Stat value={newLeads.today} caption="today · updated daily at 6:00" />
              <SparkBars values={newLeads.perDay} className="mt-auto" />
              <div className="flex justify-between text-caption text-fg-tertiary">
                <span>13 Nov</span>
                <span>27 Nov</span>
                <span className="text-fg-primary">Today</span>
              </div>
            </Card>

            <Card className="gap-3 md:col-span-2 xl:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <CountUp value={coldEmails.today} className="text-h2 font-bold tabular-nums text-fg-primary" />
                  <span className="text-body-md text-[var(--co-neutral-400)]">Cold emails sent today</span>
                </div>
                <CardLink href="#/sequences">Detail View</CardLink>
              </div>
              <DotMatrix columns={coldEmails.columns} className="mt-auto h-[132px]" />
            </Card>
          </div>

          {/* Row 3 */}
          <div className="grid gap-5 xl:grid-cols-[640fr_470fr]">
            <Card padded={false} className="pb-2">
              <div className="flex items-center gap-2 px-[22px] pb-2.5 pt-5">
                <h2 className="flex-1 text-body-sm text-fg-secondary">Project updates</h2>
                <Badge dot={false}>{projects.length} active</Badge>
                <CardLink href="#/projects">Detail View</CardLink>
              </div>
              <ul className="flex flex-col px-2">
                {projects.map((p, i) => (
                  <RowHighlight as="li" key={p.client} className={i ? 'border-t border-line-default' : ''}>
                    <a href="#/projects" className="flex flex-col gap-1.5 rounded-md px-3.5 py-2.5 outline-none focus-visible:shadow-focus">
                      <div className="flex items-center gap-2.5">
                        <span className="flex min-w-0 flex-1 items-baseline gap-2">
                          <span className="truncate text-label-md text-fg-primary">{p.client}</span>
                          <span className="truncate text-body-sm text-fg-tertiary">{p.name}</span>
                        </span>
                        <Badge tone={p.status.tone}>{p.status.label}</Badge>
                      </div>
                      <ProgressBar value={p.progress} tone={p.danger ? 'danger' : 'brand'} />
                      <div className="flex items-center gap-2 text-body-sm">
                        <span className="flex-1 truncate text-fg-secondary">{p.note}</span>
                        <Calendar aria-hidden className="size-3.5 text-icon-tertiary" />
                        <span className="text-fg-tertiary">{p.due}</span>
                      </div>
                    </a>
                  </RowHighlight>
                ))}
              </ul>
            </Card>

            <Card padded={false} className="overflow-hidden">
              <div className="flex items-center justify-between px-6 pt-6">
                <h2 className="text-body-md text-[#d5dbe7]">Needs attention</h2>
                <CardLink href="#/approvals">Detail View</CardLink>
              </div>
              <ul className="co-scroll mt-4 flex max-h-[372px] flex-col overflow-y-auto px-6 pb-4">
                {attention.map((a, i) => (
                  <li key={a.title} className={i ? 'border-t border-line-default' : ''}>
                    <RowHighlight as="a" href="#/approvals" className="group my-2 flex flex-col gap-3 p-3.5 pr-10 outline-none focus-visible:shadow-focus">
                      <div className="flex items-center gap-3">
                        <span className="text-body-md text-fg-tertiary">{a.company}</span>
                        <PriorityTag level={a.priority} />
                      </div>
                      <p className="text-h3 text-fg-primary transition-colors group-hover:text-white">{a.title}</p>
                      <p className="text-body-md text-[var(--co-neutral-400)]">{a.body}</p>
                      <div className="flex items-center gap-3">
                        <AvatarStack people={a.people} />
                        <span className="text-body-md text-[var(--co-neutral-400)]">{a.due}</span>
                      </div>
                    </RowHighlight>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </Reveal>
      </main>
    </div>
  );
}
