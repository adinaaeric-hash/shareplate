'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import ListingForm from '@/components/ListingForm';
import { api } from '@/lib/api';

export default function EditListingPage() {
  const { id } = useParams();
  const router = useRouter();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/listings/${id}`).then(setListing).catch((e) => setError(e.message));
  }, [id]);

  async function save(body) {
    await api(`/api/listings/${id}`, { method: 'PUT', body });
    router.push('/donor/listings');
  }

  return (
    <Guard roles={['DONOR']}>
      <h1 className="mb-4 text-4xl font-black">Edit Listing</h1>
      <Message>{error}</Message>
      {listing && <ListingForm initial={listing} submitLabel="Save changes" onSubmit={save} />}
    </Guard>
  );
}
