'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

export default function JoinPage() {
    const params = useParams<{ eventId: string }>();
    const router = useRouter();
    const [teamName, setTeamName] = useState('');
    const eventId = params.eventId;

    function handleStart() {
        const q = new URLSearchParams({ name: teamName }).toString();
        router.push(`/team/${eventId}?${q}`);
    }

    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100 p-6">
            <div className="max-w-md mx-auto space-y-4">
                <h1 className="text-3xl font-semibold">Join Event</h1>
                <div className="text-neutral-400">Event: {eventId}</div>
                <input
                    className="w-full bg-neutral-800 rounded px-3 py-2"
                    placeholder="Teamname"
                    value={teamName}
                    onChange={e => setTeamName(e.target.value)}
                />
                <button
                    disabled={!teamName}
                    onClick={handleStart}
                    className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-black font-medium px-4 py-2 rounded"
                >
                    Start
                </button>
            </div>
        </div>
    );
}
