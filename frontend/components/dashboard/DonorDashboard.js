import Link from 'next/link';
import Icon from '@/components/Icons';
import Photo from '@/components/Photo';
import StatusBadge from '@/components/StatusBadge';
import { AreaChart, Donut, Ring } from '@/components/charts/Charts';
import { coverUrl } from '@/lib/images';
import { Banner, Empty, FoodRow, Panel, Pill, QuickLink, StatTile, ViewAll, expiresIn, timeAgo } from '@/components/dashboard/ui';

export default function DonorDashboard({ user, role }) {
  const collected = role.trend?.series?.find((s) => s.name === 'Collected')?.values || [];
  const status = Object.entries(role.listings_by_status || {}).map(([label, value]) => ({ label: label.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), value }));

  return (
    <div className="min-w-0 space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon="utensils" value={role.boxes_donated ?? 0} label="Boxes donated" tone="peach" spark={collected} />
        <StatTile icon="leaf" value={role.active_listings ?? 0} label="Active listings" tone="sage" />
        <StatTile icon="check" value={role.completed_donations ?? 0} label="Completed donations" tone="pink" />
        <StatTile icon="heart" value={role.ngos_helped ?? 0} label="NGOs helped" tone="lavender" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Your restaurant profile" icon="store" action={<Link href="/profile" className="btn-secondary !px-3 !py-1.5 !text-xs">Edit profile</Link>}>
            <div className="flex flex-col gap-4 sm:flex-row">
              <Photo src={user.image_url || coverUrl('restaurant')} alt="Restaurant" className="h-40 w-full rounded-2xl sm:w-60" width={600} />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-2xl font-black">{user.name}</h3>
                <p className="text-sm text-olive/70">{user.donor_type || 'Restaurant'} · Donor partner</p>
                {user.bio && <p className="mt-2 text-sm">{user.bio}</p>}
                <ul className="mt-3 space-y-1.5 text-sm text-olive/80">
                  {user.address && <li className="flex gap-2"><Icon name="pin" className="h-4 w-4 shrink-0 text-terracotta" />{user.address}</li>}
                  {user.phone && <li className="flex gap-2"><Icon name="phone" className="h-4 w-4 shrink-0 text-terracotta" />{user.phone}</li>}
                  {user.opening_hours && <li className="flex gap-2"><Icon name="clock" className="h-4 w-4 shrink-0 text-terracotta" />{user.opening_hours}</li>}
                  {!user.address && !user.phone && !user.opening_hours && <li className="text-olive/60">Add your address and opening hours so NGOs know when to collect.</li>}
                </ul>
              </div>
            </div>
          </Panel>

          <Panel title="Donations over time" icon="chart" action={<span className="text-xs font-semibold text-olive/60">Last 6 months</span>}>
            <AreaChart labels={role.trend.labels} series={role.trend.series} unit="boxes" caption="Boxes listed and collected per month" />
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel title="Quick actions">
            <div className="space-y-2.5">
              <QuickLink href="/donor/listings/new" icon="plus" label="Add surplus food" />
              <QuickLink href="/donor/listings" icon="list" label="View my listings" />
              <QuickLink href="/donor/requests" icon="clipboard" label={`Donation requests${role.pending_requests ? ` (${role.pending_requests})` : ''}`} />
              <QuickLink href="/donor/pickups" icon="truck" label="Track pickups" />
            </div>
          </Panel>
          <Panel title="Collection rate" icon="leaf">
            <div className="flex items-center gap-4">
              <Ring value={role.collection_rate} label="collected" />
              <p className="text-sm text-olive/80">Share of the food you listed that NGOs actually collected.</p>
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Panel title="Recent donations" icon="truck" action={<ViewAll href="/history" />} className="lg:col-span-2">
          {(role.recent_donations || []).length === 0 ? <Empty>Once an NGO collects your food, it shows up here.</Empty> : (
            <ul className="space-y-4">
              {role.recent_donations.map((d, i) => (
                <FoodRow key={i} category={d.category} title={`${d.food_name} (${d.quantity} boxes)`} subtitle={`donated to ${d.ngo_name}`}
                         right={timeAgo(d.date)} badge={<Pill tone="plum">Completed</Pill>} />
              ))}
            </ul>
          )}
        </Panel>
        <div className="min-w-0 space-y-6">
          <Panel title="Listings by status" icon="list"><Donut data={status} centerLabel="Listings" /></Panel>
          <Panel title="Food you shared" icon="leaf"><Donut data={role.categories || []} centerLabel="Boxes" /></Panel>
        </div>
      </div>

      <Panel title="Your latest listings" icon="list" action={<ViewAll href="/donor/listings" />}>
        {(role.recent_listings || []).length === 0 ? <Empty>You have not listed any food yet.</Empty> : (
          <ul className="grid gap-4 md:grid-cols-2">
            {role.recent_listings.map((l) => (
              <FoodRow key={l.listing_id} category={l.category} title={l.food_name}
                       subtitle={`${l.available_quantity} of ${l.quantity} boxes left`}
                       right={l.status === 'AVAILABLE' ? expiresIn(l.expires_at) : ''} badge={<span className="mt-1 inline-block"><StatusBadge status={l.status} /></span>} />
            ))}
          </ul>
        )}
      </Panel>
      <Banner>Thank you for reducing food waste!</Banner>
    </div>
  );
}
