'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { AnyFromServer, EventState } from '@/lib/shared-types';
import { msToMmSs } from '@/lib/time';

export default function HighscorePage() {
    const params = useParams<{ eventId: string }>();
    const eventId = params.eventId;

    const [state, setState] = useState<EventState | null>(null);

    useEffect(() => {
        const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${process.env.NEXT_PUBLIC_WS_PORT ?? 4001}`;
        const ws = new WebSocket(wsUrl);
        ws.addEventListener('open', () => {
            ws.send(JSON.stringify({ type: 'hello', role: 'beamer', eventId }));
        });
        ws.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data as string) as AnyFromServer;
                if (data.type === 'state') {
                    setState(data.payload as EventState);
                }
            } catch { }
        });
        return () => ws.close();
    }, [eventId]);

    const teamsSorted = useMemo(() => {
        if (!state) return [] as EventState['teams'];
        return [...state.teams].sort((a, b) => {
            const aDone = a.finished ? 1 : 0;
            const bDone = b.finished ? 1 : 0;
            if (aDone !== bDone) return bDone - aDone;
            if (a.solvedCount !== b.solvedCount) return b.solvedCount - a.solvedCount;
            return a.elapsedMs - b.elapsedMs;
        });
    }, [state?.teams, state?.event?.levels?.length]);

    if (!state) {
        return (
            <div className="min-h-screen bg-neutral-950 text-neutral-100 grid place-items-center">
                <div className="text-neutral-400">Verbinde …</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100 p-8">
            <Header name={state.event.name} logoUrl={state.event.logoUrl} />
            <h2 className="text-3xl mt-6 mb-4">Highscore</h2>
            <div className="grid gap-2">
                {teamsSorted.map((t, i) => (
                    <div key={t.id} className="bg-neutral-900/70 rounded-lg p-4 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="text-xl w-10 text-neutral-400">#{i + 1}</div>
                            <div className="text-xl font-medium">{t.name}</div>
                        </div>
                        <div className="flex items-center gap-6">
                            <div className="text-neutral-300">{t.solvedCount}/{state.event.levels.length}</div>
                            <div className="font-mono text-neutral-400">{t.finished ? msToMmSs(t.elapsedMs) : '—'}</div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function Header({ name, logoUrl }: { name: string; logoUrl?: string }) {
    return (
        <div className="flex items-center gap-4">
            {logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Event Logo" className="h-12 w-12 object-contain" />
            )}
            <h1 className="text-4xl font-semibold">{name}</h1>
        </div>
    );
}
