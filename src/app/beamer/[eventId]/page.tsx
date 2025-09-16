'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { AnyFromServer, EventState } from '@/lib/shared-types';
import { msToMmSs } from '@/lib/time';

export default function BeamerPage() {
    const params = useParams<{ eventId: string }>();
    const eventId = params.eventId;

    const [state, setState] = useState<EventState | null>(null);
    const [showHighscore, setShowHighscore] = useState(false);
    const [wsConnected, setWsConnected] = useState(false);

    useEffect(() => {
        const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${process.env.NEXT_PUBLIC_WS_PORT ?? 4001}`;
        const ws = new WebSocket(wsUrl);

        ws.addEventListener('open', () => {
            console.log('Beamer WebSocket connected');
            setWsConnected(true);
            ws.send(JSON.stringify({ type: 'hello', role: 'beamer', eventId }));
        });

        ws.addEventListener('close', () => {
            console.log('Beamer WebSocket disconnected');
            setWsConnected(false);
        });

        ws.addEventListener('error', (error) => {
            console.error('Beamer WebSocket error:', error);
            setWsConnected(false);
        });

        ws.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data as string) as AnyFromServer;
                console.log('Beamer received:', data.type);
                if (data.type === 'state') {
                    const newState = data.payload as EventState;
                    console.log('Beamer state update - remaining:', Math.floor(newState.countdown.remainingMs / 1000) + 's, running:', newState.countdown.isRunning);
                    setState(newState);
                }
            } catch (error) {
                console.error('Beamer error parsing message:', error);
            }
        });

        return () => ws.close();
    }, [eventId]);

    useEffect(() => {
        if (!state) return;
        const remaining = state.countdown.remainingMs;
        if (remaining <= 0) {
            setShowHighscore(true);
        } else {
            setShowHighscore(false);
        }
    }, [state?.countdown.remainingMs]);

    const teamsSorted = useMemo(() => {
        if (!state) return [] as EventState['teams'];
        return [...state.teams].sort((a, b) => {
            const aDone = a.finished ? 1 : 0;
            const bDone = b.finished ? 1 : 0;
            if (aDone !== bDone) return bDone - aDone; // finished first
            if (a.solvedCount !== b.solvedCount) return b.solvedCount - a.solvedCount; // more solved first
            return a.elapsedMs - b.elapsedMs; // faster first
        });
    }, [state?.teams, state?.event?.levels?.length]);

    if (!state) {
        return (
            <div className="min-h-screen bg-neutral-950 text-neutral-100 grid place-items-center">
                <div className="text-neutral-400">Verbinde …</div>
            </div>
        );
    }

    if (showHighscore) {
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

    const remainingMs = state.countdown.remainingMs;
    const danger = remainingMs <= 60000;

    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100 p-8">
            <div className="flex items-center justify-between mb-4">
                <Header name={state.event.name} logoUrl={state.event.logoUrl} />
                <div className={`px-3 py-1 rounded text-sm ${wsConnected ? 'bg-green-500 text-black' : 'bg-red-500 text-white'}`}>
                    {wsConnected ? 'Connected' : 'Disconnected'}
                </div>
            </div>
            <div className="mt-8 flex items-center justify-center">
                <div
                    aria-label="Globaler Countdown"
                    className={`text-[18vw] leading-none font-bold tracking-tight select-none ${danger ? 'text-red-400' : 'text-neutral-100'} ${danger ? 'animate-pulse' : ''}`}
                >
                    {msToMmSs(remainingMs)}
                </div>
            </div>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teamsSorted.map((t) => (
                    <div key={t.id} className="bg-neutral-900/70 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-3">
                            <div className="text-lg font-medium truncate">{t.name}</div>
                            {t.finished && <div className="text-sm text-emerald-400">Fertig · {msToMmSs(t.elapsedMs)}</div>}
                        </div>
                        <LevelBar total={state.event.levels.length} solved={t.solvedCount} finished={t.finished} />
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

function LevelBar({ total, solved, finished }: { total: number; solved: number; finished: boolean }) {
    const segments = Array.from({ length: total }, (_, i) => i < solved);
    return (
        <div aria-label="Team Fortschritt" className="grid grid-cols-12 gap-1">
            {segments.map((filled, i) => (
                <div
                    key={i}
                    className={`h-3 rounded ${filled ? 'bg-emerald-500' : 'bg-neutral-700'}`}
                />
            ))}
            {finished && <div className="sr-only">Fertig</div>}
        </div>
    );
}
