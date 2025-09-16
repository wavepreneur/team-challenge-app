'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { AnyFromServer, EventState } from '@/lib/shared-types';
import { msToMmSs } from '@/lib/time';

export default function ArenaPage() {
    const params = useParams<{ eventId: string }>();
    const eventId = params.eventId;

    const [state, setState] = useState<EventState | null>(null);
    const [wsConnected, setWsConnected] = useState(false);

    useEffect(() => {
        const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${process.env.NEXT_PUBLIC_WS_PORT ?? 4001}`;
        const ws = new WebSocket(wsUrl);

        ws.addEventListener('open', () => {
            console.log('Arena WebSocket connected');
            setWsConnected(true);
            ws.send(JSON.stringify({ type: 'hello', role: 'beamer', eventId }));
        });

        ws.addEventListener('close', () => {
            console.log('Arena WebSocket disconnected');
            setWsConnected(false);
        });

        ws.addEventListener('error', (error) => {
            console.error('Arena WebSocket error:', error);
            setWsConnected(false);
        });

        ws.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data as string) as AnyFromServer;
                console.log('Arena received:', data.type);
                if (data.type === 'state') {
                    const newState = data.payload as EventState;
                    console.log('Arena state update - teams:', newState.teams.length);
                    setState(newState);
                }
            } catch (error) {
                console.error('Arena error parsing message:', error);
            }
        });

        return () => ws.close();
    }, [eventId]);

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
                <div className="text-neutral-400">Verbinde zur Arena …</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100 p-8">
            <div className="flex items-center justify-between mb-8">
                <Header name={state.event.name} logoUrl={state.event.logoUrl} />
                <div className={`px-3 py-1 rounded text-sm ${wsConnected ? 'bg-green-500 text-black' : 'bg-red-500 text-white'}`}>
                    {wsConnected ? 'Connected' : 'Disconnected'}
                </div>
            </div>

            <div className="mb-8">
                <h2 className="text-4xl font-bold mb-6 text-center">Arena</h2>
                <div className="text-center text-2xl text-neutral-300 mb-8">
                    {state.teams.length} Teams im Rennen
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {teamsSorted.map((team, index) => (
                    <div key={team.id} className="bg-neutral-900/70 rounded-xl p-6 border-2 border-neutral-800 hover:border-neutral-600 transition-colors">
                        <div className="flex items-center justify-between mb-4">
                            <div className="text-2xl font-bold text-neutral-400">#{index + 1}</div>
                            {team.finished && (
                                <div className="text-sm text-emerald-400 font-medium">
                                    ✓ Fertig
                                </div>
                            )}
                        </div>

                        <div className="text-xl font-semibold mb-3 truncate">
                            {team.name}
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-neutral-400">Level:</span>
                                <span className="font-medium">
                                    {team.currentLevel > state.event.levels.length ? 'Final' : team.currentLevel}
                                </span>
                            </div>

                            <div className="flex justify-between text-sm">
                                <span className="text-neutral-400">Gelöst:</span>
                                <span className="font-medium">
                                    {team.solvedCount}/{state.event.levels.length}
                                </span>
                            </div>

                            {team.finished && (
                                <div className="flex justify-between text-sm">
                                    <span className="text-neutral-400">Zeit:</span>
                                    <span className="font-medium text-emerald-400">
                                        {msToMmSs(team.elapsedMs)}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="mt-4">
                            <LevelBar
                                total={state.event.levels.length}
                                solved={team.solvedCount}
                                finished={team.finished}
                            />
                        </div>
                    </div>
                ))}
            </div>

            {state.teams.length === 0 && (
                <div className="text-center text-neutral-400 text-xl mt-16">
                    Noch keine Teams beigetreten
                </div>
            )}
        </div>
    );
}

function Header({ name, logoUrl }: { name: string; logoUrl?: string }) {
    return (
        <div className="flex items-center gap-4">
            {logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Event Logo" className="h-16 w-16 object-contain" />
            )}
            <h1 className="text-5xl font-bold">{name}</h1>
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
                    className={`h-4 rounded ${filled ? 'bg-emerald-500' : 'bg-neutral-700'}`}
                />
            ))}
            {finished && <div className="sr-only">Fertig</div>}
        </div>
    );
}
