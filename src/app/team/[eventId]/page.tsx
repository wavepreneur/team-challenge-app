'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { AnyFromServer, EventState } from '@/lib/shared-types';
import { msToMmSs } from '@/lib/time';

export default function TeamPage() {
    const params = useParams<{ eventId: string }>();
    const search = useSearchParams();
    const router = useRouter();
    const eventId = params.eventId;
    const [state, setState] = useState<EventState | null>(null);
    const [tab, setTab] = useState<'arena' | 'level'>('level');
    const [input, setInput] = useState('');
    const [teamName, setTeamName] = useState('');

    useEffect(() => {
        const n = search.get('name') || localStorage.getItem('teamName') || '';
        setTeamName(n);
        if (n) localStorage.setItem('teamName', n);
    }, [search]);

    useEffect(() => {
        if (!teamName) return;
        const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${process.env.NEXT_PUBLIC_WS_PORT ?? 4001}`;
        const ws = new WebSocket(wsUrl);
        ws.addEventListener('open', () => {
            ws.send(JSON.stringify({ type: 'hello', role: 'team', eventId, teamName }));
        });
        ws.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse((ev as MessageEvent).data as string) as AnyFromServer;
                if (data.type === 'state') setState(data.payload as EventState);
            } catch { }
        });
        return () => ws.close();
    }, [eventId, teamName]);

    const remainingMs = state?.countdown.remainingMs ?? 0;
    const danger = remainingMs <= 60000;

    const currentLevelIndex = (state?.teams.find(t => t.name === teamName)?.currentLevel ?? 1) - 1;
    // const solvedCount = state?.teams.find(t => t.name === teamName)?.solvedCount ?? 0;
    const finished = state?.teams.find(t => t.name === teamName)?.finished ?? false;

    function submit(code: string) {
        if (!teamName) return;
        const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${process.env.NEXT_PUBLIC_WS_PORT ?? 4001}`;
        const ws = new WebSocket(wsUrl);
        ws.addEventListener('open', () => {
            ws.send(JSON.stringify({ type: 'hello', role: 'team', eventId, teamName }));
            setTimeout(() => {
                ws.send(JSON.stringify({ type: 'submit_answer', payload: { code } }));
                setInput('');
            }, 50);
        });
        ws.addEventListener('close', () => { });
        setTimeout(() => ws.close(), 500);
    }

    if (!teamName) {
        return (
            <div className="min-h-screen bg-neutral-950 text-neutral-100 p-6 grid place-items-center">
                <div className="space-y-4 text-center">
                    <div className="text-neutral-400">Kein Teamname gefunden.</div>
                    <button
                        onClick={() => router.push(`/join/${eventId}`)}
                        className="bg-emerald-500 hover:bg-emerald-600 text-black font-medium px-4 py-2 rounded"
                    >
                        Zum Beitritt
                    </button>
                </div>
            </div>
        );
    }

    if (!state) {
        return (
            <div className="min-h-screen bg-neutral-950 text-neutral-100 grid place-items-center">
                <div className="text-neutral-400">Verbinde …</div>
            </div>
        );
    }

    if (finished) {
        const t = state.teams.find(t => t.name === teamName)!;
        return (
            <div className="min-h-screen bg-neutral-950 text-neutral-100 p-6 grid place-items-center">
                <div className="max-w-md text-center space-y-3">
                    <h1 className="text-3xl font-semibold">Game Over</h1>
                    <div className="text-neutral-400">Zeit: {msToMmSs(t.elapsedMs)}</div>
                    {state.event.finishMediaUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={state.event.finishMediaUrl} alt="Finish" className="mx-auto max-h-80 object-contain rounded" />
                    ) : null}
                    <button
                        onClick={() => router.push(`/beamer/${eventId}`)}
                        className="bg-emerald-500 hover:bg-emerald-600 text-black font-medium px-4 py-2 rounded"
                    >
                        Zur Highscore
                    </button>
                </div>
            </div>
        );
    }

    const team = state.teams.find(t => t.name === teamName);
    let totalLevels: number;
    let prompt: string;
    let atFinal: boolean;

    if (state.event.mode === 'shared') {
        totalLevels = state.event.levels.length;
        atFinal = currentLevelIndex >= totalLevels;
        prompt = atFinal ? 'Finaler Code' : state.event.levels[currentLevelIndex]?.prompt ?? '';
    } else {
        // Individual mode
        const teamLevels = state.event.teamLevels.find(tl => tl.teamId === team?.id);
        if (teamLevels) {
            totalLevels = teamLevels.levels.length;
            atFinal = currentLevelIndex >= totalLevels;
            prompt = atFinal ? 'Finaler Code' : teamLevels.levels[currentLevelIndex]?.prompt ?? '';
        } else {
            totalLevels = 0;
            atFinal = true;
            prompt = 'Keine Level verfügbar';
        }
    }

    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100 p-6">
            <div className="max-w-3xl mx-auto">
                <div className="flex items-center justify-between">
                    <div className="text-xl font-medium">{teamName}</div>
                    <div className={`font-mono ${danger ? 'text-red-400' : 'text-neutral-300'}`}>
                        {msToMmSs(remainingMs)}
                    </div>
                </div>

                <div className="mt-6 flex gap-2">
                    <button
                        onClick={() => setTab('level')}
                        className={`px-3 py-2 rounded ${tab === 'level' ? 'bg-neutral-800' : 'bg-neutral-900'}`}
                    >
                        Level
                    </button>
                    <button
                        onClick={() => setTab('arena')}
                        className={`px-3 py-2 rounded ${tab === 'arena' ? 'bg-neutral-800' : 'bg-neutral-900'}`}
                    >
                        Arena
                    </button>
                </div>

                {tab === 'arena' ? (
                    <div className="mt-6">
                        <ArenaView state={state} />
                    </div>
                ) : (
                    <div className="mt-6 space-y-3">
                        <div className="text-sm text-neutral-400">
                            Level {Math.min(currentLevelIndex + 1, totalLevels)} / {totalLevels}
                        </div>
                        <div className="text-2xl font-semibold">{prompt}</div>
                        <input
                            aria-label="Antwort"
                            className="w-full bg-neutral-800 rounded px-3 py-2"
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') { submit(input); } }}
                        />
                        <button
                            onClick={() => submit(input)}
                            className="bg-emerald-500 hover:bg-emerald-600 text-black font-medium px-4 py-2 rounded"
                        >
                            Absenden
                        </button>
                        <div className="text-sm text-neutral-500">
                            Tipp: Leerzeichen werden normalisiert{state.event.caseInsensitive ? ', Groß/Kleinschreibung ignoriert' : ''}.
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function ArenaView({ state }: { state: EventState }) {
    const remainingMs = state.countdown.remainingMs;
    const danger = remainingMs <= 60000;
    const teamsSorted = [...state.teams].sort((a, b) => {
        const aDone = a.finished ? 1 : 0;
        const bDone = b.finished ? 1 : 0;
        if (aDone !== bDone) return bDone - aDone;
        if (a.solvedCount !== b.solvedCount) return b.solvedCount - a.solvedCount;
        return a.elapsedMs - b.elapsedMs;
    });
    return (
        <div>
            <div className="mt-2 flex items-center justify-center">
                <div
                    aria-label="Globaler Countdown"
                    className={`text-6xl md:text-8xl font-bold ${danger ? 'text-red-400' : 'text-neutral-100'} ${danger ? 'animate-pulse' : ''}`}
                >
                    {msToMmSs(remainingMs)}
                </div>
            </div>
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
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

function LevelBar({ total, solved, finished }: { total: number; solved: number; finished: boolean }) {
    const segments = Array.from({ length: total }, (_, i) => i < solved);
    return (
        <div aria-label="Team Fortschritt" className="grid grid-cols-12 gap-1">
            {segments.map((filled, i) => (
                <div key={i} className={`h-2 rounded ${filled ? 'bg-emerald-500' : 'bg-neutral-700'}`} />
            ))}
            {finished && <div className="sr-only">Fertig</div>}
        </div>
    );
}
