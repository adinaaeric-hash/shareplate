import StatusBadge from '@/components/StatusBadge';
import { AreaChart, Donut, Ring } from '@/components/charts/Charts';
import { Empty, FoodRow, Panel, Pill, QuickLink, StatTile, ViewAll, expiresIn, timeAgo } from '@/components/dashboard/ui';

export default function DonorDashboard({ role }) {
  const collected = role.trend?.series?.find((s) => s.name === 'Collected')?.values || [];
  const status = Object.entries(role.listings_by_status || {}).map(([label, value]) => ({ label: label.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), value }));

  return (
    <div className="min-w-0 space-y-8">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile icon="utensils" value={role.boxes_donated ?? 0} label="Boxes donated" tone="peach" spark={collected} />
        <StatTile icon="leaf" value={role.active_listings ?? 0} label="Active listings" tone="sage" />
        <StatTile icon="check" value={role.completed_donations ?? 0} label="Completed donations" tone="pink" />
        <StatTile icon="heart" value={role.ngos_helped ?? 0} label="NGOs helped" tone="lavender" />
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_20rem]">
        <Panel title="Donations over time" icon="chart" action={<span className="text-xs font-semibold text-olive/60">Last 6 months</span>}>
          <AreaChart labels={role.trend.labels} series={role.trend.series} unit="boxes" caption="Boxes listed and collected per month" />
        </Panel>
        <div className="flex min-w-0 flex-col gap-8">
          <Panel title="Quick actions">
            <div className="space-y-2.5">
              <QuickLink href="/donor/listings/new" icon="plus" label="Add surplus food" />
              <QuickLink href="/donor/listings" icon="list" label="View my listings" />
              <QuickLink href="/donor/requests" icon="clipboard" label={`Donation requests${role.pending_requests ? ` (${role.pending_requests})` : ''}`} />
              <QuickLink href="/donor/pickups" icon="truck" label="Track pickups" />
            </div>
          </Panel>
          <Panel title="Collection rate" icon="leaf">
            <div className="flex flex-col items-center gap-3 text-center">
              <Ring value={role.collection_rate} label="collected" />
              <p className="text-sm text-olive/80">Share of the food you listed that NGOs collected.</p>
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <Panel title="Your latest listings" icon="list" action={<ViewAll href="/donor/listings" />}>
            {(role.recent_listings || []).length === 0 ? <Empty>You have not listed any food yet.</Empty> : (
              <ul className="space-y-4">
                {role.recent_listings.map((l) => (
                  <FoodRow key={l.listing_id} category={l.category} image={l.image_url} title={l.food_name}
                           subtitle={`${l.available_quantity} of ${l.quantity} boxes left`}
                           right={l.status === 'AVAILABLE' ? expiresIn(l.expires_at) : ''} badge={<span className="mt-1 inline-block"><StatusBadge status={l.status} /></span>} />
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Recent donations" icon="truck" action={<ViewAll href="/history" />}>
            {(role.recent_donations || []).length === 0 ? <Empty>Once an NGO collects your food, it shows up here.</Empty> : (
              <ul className="space-y-4">
                {role.recent_donations.map((d, i) => (
                  <FoodRow key={i} category={d.category} title={`${d.food_name} (${d.quantity} boxes)`} subtitle={`donated to ${d.ngo_name}`}
                           right={timeAgo(d.date)} badge={<Pill tone="plum">Completed</Pill>} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Listings by status" icon="list" className="self-start"><Donut data={status} centerLabel="Listings" /></Panel>
      </div>
    </div>
  );
}
