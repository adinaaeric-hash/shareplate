import Link from 'next/link';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import StatusBadge from '@/components/StatusBadge';
import { AreaChart, Donut, Ring } from '@/components/charts/Charts';
import Photo from '@/components/Photo';
import { coverUrl } from '@/lib/images';
import { Banner, Empty, FoodRow, Panel, Pill, QuickLink, StatTile, ViewAll, expiresIn, timeAgo } from '@/components/dashboard/ui';

export default function NgoDashboard({ user, role }) {
  const received = role.trend?.series?.find((s) => s.name === 'Received')?.values || [];
  const requests = Object.entries(role.requests_by_status || {}).map(([label, value]) => ({ label: label[0] + label.slice(1).toLowerCase(), value }));
  const used = role.storage_capacity ? Math.round((role.storage_used / role.storage_capacity) * 100) : null;

  return (
    <div className="min-w-0 space-y-6">
      <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        {/* profile card */}
        <section className="card overflow-hidden p-0">
          <Photo src={user.image_url || coverUrl('volunteers')} alt="Volunteers sorting donated food" className="h-32 w-full" width={800} />
          <div className="-mt-10 px-5 pb-5">
            <Avatar user={user} size="h-20 w-20" text="text-2xl" />
            <h2 className="mt-2 flex items-center gap-2 font-display text-2xl font-black">{role.org_name || user.name}
              {role.verification_status === 'VERIFIED' && <Icon name="shield" className="h-5 w-5 text-moss" />}</h2>
            <p className="text-sm text-olive/70">NGO Partner</p>
            {user.bio && <p className="mt-2 text-sm">{user.bio}</p>}
            <ul className="mt-3 space-y-1.5 text-sm text-olive/80">
              {role.address && <li className="flex gap-2"><Icon name="pin" className="h-4 w-4 shrink-0 text-terracotta" />{role.address}</li>}
              {user.phone && <li className="flex gap-2"><Icon name="phone" className="h-4 w-4 shrink-0 text-terracotta" />{user.phone}</li>}
              <li className="flex gap-2"><Icon name="mail" className="h-4 w-4 shrink-0 text-terracotta" />{user.email}</li>
            </ul>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-lavender/50 px-4 py-2.5">
              <span className="text-sm font-semibold">Organization status</span><StatusBadge status={role.verification_status} />
            </div>
            <Link href="/profile" className="btn-secondary mt-3 w-full">Edit profile</Link>
          </div>
        </section>

        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile icon="box" value={role.boxes_received ?? 0} label="Boxes received" tone="pink" spark={received} />
            <StatTile icon="utensils" value={role.meals_received ?? 0} label="Meals provided" tone="peach" />
            <StatTile icon="truck" value={role.distributions ?? 0} label="Distributions" tone="lavender" />
            <StatTile icon="leaf" value={role.success_rate == null ? '-' : `${role.success_rate}%`} label="Request success rate" tone="sage" />
          </div>
          <Panel title="Food received vs requested" icon="chart" action={<span className="text-xs font-semibold text-olive/60">Last 6 months</span>}>
            <AreaChart labels={role.trend.labels} series={role.trend.series} unit="boxes" caption="Boxes requested and received per month" />
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Food available now" icon="box" action={<ViewAll href="/ngo/browse" />} className="lg:col-span-2">
          {(role.available_now || []).length === 0 ? <Empty>No food is listed right now. New donations appear here.</Empty> : (
            <ul className="space-y-4">
              {role.available_now.map((l) => (
                <FoodRow key={l.listing_id} category={l.category} title={`${l.food_name} (${l.available_quantity} boxes)`}
                         subtitle={`from ${l.donor_name}`} right={`${timeAgo(l.created_at)} · ${expiresIn(l.expires_at)}`}
                         badge={<Pill>Available</Pill>} />
              ))}
            </ul>
          )}
        </Panel>
        <div className="min-w-0 space-y-6">
          <Panel title="Storage" icon="box">
            <div className="flex items-center gap-4">
              <Ring value={used} label="used" color="#55592A" />
              <p className="text-sm text-olive/80"><span className="font-semibold">{role.free_capacity}</span> of {role.storage_capacity || 0} boxes free for new donations.</p>
            </div>
          </Panel>
          <Panel title="Requests" icon="clipboard" action={<ViewAll href="/ngo/requests" />}>
            <Donut data={requests} centerLabel="Requests" />
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="What you received" icon="leaf" className="lg:col-span-1">
          <Donut data={role.categories || []} centerLabel="Boxes" />
        </Panel>
        <Panel title="Recently received" icon="truck" action={<ViewAll href="/history" />} className="lg:col-span-2">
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

      <div className="grid gap-3 sm:grid-cols-3">
        <QuickLink href="/ngo/recommendations" icon="heart" label="See recommended food" />
        <QuickLink href="/ngo/browse" icon="search" label="Browse all food" />
        <QuickLink href="/ngo/requests" icon="clipboard" label="Track my requests" />
      </div>
      <Banner>Fighting hunger. One meal at a time.</Banner>
    </div>
  );
}
