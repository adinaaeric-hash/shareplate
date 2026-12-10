import Icon from '@/components/Icons';
import { AreaChart, BarChart, Donut, HBars } from '@/components/charts/Charts';
import { Banner, Empty, Panel, QuickLink, StatTile, ViewAll, timeAgo } from '@/components/dashboard/ui';

const KIND_ICON = { user: 'user', request: 'clipboard', donation: 'check', listing: 'box' };
const nice = (map) => Object.entries(map || {}).map(([k, v]) => ({ label: k.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), value: v }));

export default function AdminDashboard({ role }) {
  return (
    <div className="min-w-0 space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatTile icon="users" value={role.total_users} label="Total users" tone="pink" />
        <StatTile icon="store" value={role.restaurants ?? role.donors} label="Restaurants" tone="peach" />
        <StatTile icon="heart" value={role.verified_ngos ?? 0} label={`Verified NGOs (of ${role.ngos})`} tone="lavender" />
        <StatTile icon="box" value={role.boxes_distributed ?? 0} label="Boxes distributed" tone="peach" />
        <StatTile icon="utensils" value={role.meals_provided ?? 0} label="Meals provided" tone="sage" />
        <StatTile icon="shield" value={role.pending_ngo_verifications} label="NGOs awaiting review" tone="pink" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <Panel title="Platform overview" icon="chart" action={<span className="text-xs font-semibold text-olive/60">Last 6 months</span>}>
          <AreaChart labels={role.trend.labels} series={role.trend.series} unit="boxes" caption="Boxes listed and distributed per month" />
        </Panel>
        <Panel title="Quick management">
          <div className="space-y-2.5">
            <QuickLink href="/admin?tab=NGO verification" icon="shield" label={`Verify NGOs${role.pending_ngo_verifications ? ` (${role.pending_ngo_verifications})` : ''}`} />
            <QuickLink href="/admin?tab=Users" icon="users" label="Manage users" />
            <QuickLink href="/admin?tab=Reports" icon="flag" label={`Review reports${role.open_reports ? ` (${role.open_reports})` : ''}`} />
            <QuickLink href="/admin?tab=Activity" icon="activity" label="View all activity" />
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="New sign-ups" icon="users" action={<span className="text-xs font-semibold text-olive/60">Last 6 months</span>}>
          <BarChart labels={role.growth.labels} series={role.growth.series} unit="new" caption="New restaurants and NGOs per month" />
        </Panel>
        <div className="grid gap-6 sm:grid-cols-2">
          <Panel title="Listings" icon="list"><Donut data={nice(role.listings_by_status)} centerLabel="Listings" /></Panel>
          <Panel title="Requests" icon="clipboard"><Donut data={nice(role.requests_by_status)} centerLabel="Requests" /></Panel>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Top restaurants" icon="store"><HBars rows={role.top_restaurants || []} unit=" boxes" empty="No completed donations yet." /></Panel>
        <Panel title="Top NGOs" icon="heart"><HBars rows={role.top_ngos || []} unit=" boxes" empty="No completed donations yet." /></Panel>
        <Panel title="Food categories" icon="leaf"><Donut data={role.categories || []} centerLabel="Boxes" /></Panel>
      </div>

      <Panel title="Recent activities" icon="activity" action={<ViewAll href="/admin?tab=Activity" />}>
        {(role.recent_activities || []).length === 0 ? <Empty>Nothing has happened yet.</Empty> : (
          <ul className="divide-y divide-olive/15">
            {role.recent_activities.map((a, i) => (
              <li key={i} className="flex items-center gap-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-moss/15 text-moss"><Icon name={KIND_ICON[a.kind] || 'check'} className="h-5 w-5" /></span>
                <p className="min-w-0 flex-1 text-sm font-medium">{a.text}</p>
                <span className="shrink-0 text-xs text-olive/60">{timeAgo(a.when)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Banner>Together for a hunger-free world!</Banner>
    </div>
  );
}
