import { AreaChart, Donut, Ring } from '@/components/charts/Charts';
import { Empty, FoodRow, Panel, Pill, QuickLink, StatTile, ViewAll, expiresIn, timeAgo } from '@/components/dashboard/ui';

export default function NgoDashboard({ role }) {
  const received = role.trend?.series?.find((s) => s.name === 'Received')?.values || [];
  const requests = Object.entries(role.requests_by_status || {}).map(([label, value]) => ({ label: label[0] + label.slice(1).toLowerCase(), value }));
  const used = role.storage_capacity ? Math.round((role.storage_used / role.storage_capacity) * 100) : null;

  return (
    <div className="min-w-0 space-y-8">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile icon="box" value={role.boxes_received ?? 0} label="Boxes received" tone="pink" spark={received} />
        <StatTile icon="utensils" value={role.meals_received ?? 0} label="Meals provided" tone="peach" />
        <StatTile icon="truck" value={role.distributions ?? 0} label="Distributions" tone="lavender" />
        <StatTile icon="leaf" value={role.success_rate == null ? '-' : `${role.success_rate}%`} label="Request success rate" tone="sage" />
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_20rem]">
        <Panel title="Food received vs requested" icon="chart" action={<span className="text-xs font-semibold text-olive/60">Last 6 months</span>}>
          <AreaChart labels={role.trend.labels} series={role.trend.series} unit="boxes" caption="Boxes requested and received per month" />
        </Panel>
        <div className="flex min-w-0 flex-col gap-8">
          <Panel title="Quick actions">
            <div className="space-y-2.5">
              <QuickLink href="/ngo/recommendations" icon="heart" label="Recommended food" />
              <QuickLink href="/ngo/browse" icon="search" label="Browse all food" />
              <QuickLink href="/ngo/requests" icon="clipboard" label="Track my requests" />
            </div>
          </Panel>
          <Panel title="Storage" icon="box">
            <div className="flex flex-col items-center gap-3 text-center">
              <Ring value={used} label="used" color="#55592A" />
              <p className="text-sm text-olive/80"><span className="font-semibold">{role.free_capacity}</span> of {role.storage_capacity || 0} boxes free.</p>
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <Panel title="Food available now" icon="box" action={<ViewAll href="/ngo/browse" />}>
            {(role.available_now || []).length === 0 ? <Empty>No food is listed right now. New donations appear here.</Empty> : (
              <ul className="space-y-4">
                {role.available_now.map((l) => (
                  <FoodRow key={l.listing_id} category={l.category} image={l.image_url} title={`${l.food_name} (${l.available_quantity} boxes)`}
                           subtitle={`from ${l.donor_name}`} right={`${timeAgo(l.created_at)} · ${expiresIn(l.expires_at)}`}
                           badge={<Pill>Available</Pill>} />
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Recently received" icon="truck" action={<ViewAll href="/history" />}>
            {(role.recent_donations || []).length === 0 ? <Empty>Completed pickups will be listed here.</Empty> : (
              <ul className="space-y-4">
                {role.recent_donations.map((d, i) => (
                  <FoodRow key={i} category={d.category} title={`${d.food_name} (${d.quantity} boxes)`} subtitle={`from ${d.donor_name}`}
                           right={timeAgo(d.date)} badge={<Pill tone="plum">Completed</Pill>} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Requests" icon="clipboard" action={<ViewAll href="/ngo/requests" />} className="self-start">
          <Donut data={requests} centerLabel="Requests" />
        </Panel>
      </div>
    </div>
  );
}
