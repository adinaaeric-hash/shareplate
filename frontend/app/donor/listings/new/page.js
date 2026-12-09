'use client';

import { useRouter } from 'next/navigation';
import Guard from '@/components/Guard';
import ListingForm from '@/components/ListingForm';
import { DonorArt, Wave, C } from '@/components/Illustrations';
import { api } from '@/lib/api';

export default function NewListingPage() {
  const router = useRouter();
  async function create(body) {
    await api('/api/listings', { method: 'POST', body });
    router.push('/donor/listings');
  }
  return (
    <Guard roles={['DONOR']}>
      <p className="eyebrow">Share surplus food</p>
      <h1 className="mt-1 text-4xl font-black">Create Food Listing</h1>
      <Wave className="mb-6 mt-3 w-24" />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ListingForm submitLabel="Publish Listing" onSubmit={create} />
        <aside className="hidden overflow-hidden rounded-3xl shadow-soft lg:block" style={{ background: C.moss }}>
          <div className="flex justify-center pt-8"><DonorArt className="h-44 w-44" /></div>
          <div className="bg-paper p-5">
            <p className="eyebrow">Every box counts</p>
            <p className="mt-1 text-sm text-olive/80">
              Add the quantity, the expiry time and a location. NGOs nearby will see your food ranked by how soon it expires.
            </p>
          </div>
        </aside>
      </div>
    </Guard>
  );
}
