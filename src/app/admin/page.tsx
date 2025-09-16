'use client';

import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { AnyFromServer, CreateEventMsg, EventConfig, EventState, ServerEventIdMsg, ServerStateMsg, TeamLevelConfig } from '@/lib/shared-types';

export default function AdminPage() {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [wsOpen, setWsOpen] = useState(false);
  const [eventId, setEventId] = useState<string | null>(null);
  const [state, setState] = useState<EventState | null>(null);

  // form
  const [name, setName] = useState('Team Challenge');
  const [logoUrl, setLogoUrl] = useState('');
  const [countdownSec, setCountdownSec] = useState(600);
  const [caseInsensitive, setCaseInsensitive] = useState(true);
  const [mode, setMode] = useState<'shared' | 'individual'>('shared');
  const [levels, setLevels] = useState<{ prompt: string; code: string }[]>([
    { prompt: 'Frage 1 …', code: 'LION' },
    { prompt: 'Frage 2 …', code: 'RIVER' },
  ]);
  const [finalCode, setFinalCode] = useState('VICTORY');
  const [finishMediaUrl, setFinishMediaUrl] = useState('');

  // Individual mode
  const [teamLevels, setTeamLevels] = useState<TeamLevelConfig[]>([
    {
      teamId: 'team-1',
      teamName: 'Team 1',
      levels: [
        { index: 1, prompt: 'Team 1 - Frage 1 …', code: 'TEAM1A' },
        { index: 2, prompt: 'Team 1 - Frage 2 …', code: 'TEAM1B' },
      ],
      finalCode: 'TEAM1FINAL'
    },
    {
      teamId: 'team-2',
      teamName: 'Team 2',
      levels: [
        { index: 1, prompt: 'Team 2 - Frage 1 …', code: 'TEAM2A' },
        { index: 2, prompt: 'Team 2 - Frage 2 …', code: 'TEAM2B' },
      ],
      finalCode: 'TEAM2FINAL'
    }
  ]);

  const joinUrl = useMemo(() => {
    if (!eventId) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/join/${eventId}`;
  }, [eventId]);

  useEffect(() => {
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${process.env.NEXT_PUBLIC_WS_PORT ?? 4001}`;
    const socket = new WebSocket(wsUrl);

    socket.addEventListener('open', () => {
      console.log('WebSocket connected');
      setWsOpen(true);
      socket.send(JSON.stringify({ type: 'hello', role: 'admin' }));
    });

    socket.addEventListener('close', () => {
      console.log('WebSocket disconnected');
      setWsOpen(false);
    });

    socket.addEventListener('error', (error) => {
      console.error('WebSocket error:', error);
      setWsOpen(false);
    });

    socket.addEventListener('message', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data as string) as AnyFromServer;
        console.log('Received message:', data.type);
        if (data.type === 'event_created') {
          setEventId((data as ServerEventIdMsg).eventId);
        } else if (data.type === 'state') {
          setState((data as ServerStateMsg).payload);
          if (!eventId) setEventId((data as ServerStateMsg).payload.event.id);
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    });

    setWs(socket);
    return () => socket.close();
  }, []);

  function createEvent() {
    console.log('createEvent called, ws:', !!ws, 'wsOpen:', wsOpen);
    if (!ws || !wsOpen) {
      console.log('Cannot create event: WebSocket not ready');
      return;
    }
    const payload: Omit<EventConfig, 'id' | 'createdAt'> = {
      name,
      logoUrl: logoUrl || undefined,
      countdownSec,
      mode,
      levels: mode === 'shared' ? levels.map((l, i) => ({ index: i + 1, prompt: l.prompt, code: l.code })) : [],
      teamLevels: mode === 'individual' ? teamLevels : [],
      finalCode: mode === 'shared' ? finalCode : '',
      finishMediaUrl: finishMediaUrl || undefined,
      caseInsensitive,
    };
    const msg: CreateEventMsg = { type: 'create_event', payload };
    console.log('Sending create_event:', msg);
    ws.send(JSON.stringify(msg));
  }

  function sendCountdown(action: 'start' | 'pause' | 'resume' | 'reset') {
    console.log('sendCountdown called:', action, 'ws:', !!ws, 'eventId:', eventId, 'wsOpen:', wsOpen);
    if (!ws || !eventId || !wsOpen) {
      console.log('Cannot send countdown: missing requirements');
      return;
    }
    const msg = { type: 'countdown_control', action };
    console.log('Sending countdown_control:', msg);
    ws.send(JSON.stringify(msg));
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-semibold">Admin Setup</h1>
          <div className={`px-3 py-1 rounded text-sm ${wsOpen ? 'bg-green-500 text-black' : 'bg-red-500 text-white'}`}>
            {wsOpen ? 'WebSocket Connected' : 'WebSocket Disconnected'}
          </div>
        </div>

        <div className="bg-neutral-900/60 rounded-xl p-4 grid md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="block text-sm">Event-Name</label>
            <input
              className="w-full bg-neutral-800 rounded px-3 py-2"
              value={name}
              onChange={e => setName(e.target.value)}
            />

            <label className="block text-sm mt-2">Logo URL</label>
            <input
              className="w-full bg-neutral-800 rounded px-3 py-2"
              value={logoUrl}
              onChange={e => setLogoUrl(e.target.value)}
            />

            <label className="block text-sm mt-2">Countdown (Sekunden)</label>
            <input
              type="number"
              className="w-full bg-neutral-800 rounded px-3 py-2"
              value={countdownSec}
              onChange={e => setCountdownSec(parseInt(e.target.value || '0'))}
            />

            <label className="block text-sm mt-2">Case-insensitive</label>
            <input
              type="checkbox"
              checked={caseInsensitive}
              onChange={e => setCaseInsensitive(e.target.checked)}
            />

            <label className="block text-sm mt-2">Modus</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  value="shared"
                  checked={mode === 'shared'}
                  onChange={e => setMode(e.target.value as 'shared' | 'individual')}
                />
                <span className="text-sm">Gemeinsam (alle Teams gleiche Fragen)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  value="individual"
                  checked={mode === 'individual'}
                  onChange={e => setMode(e.target.value as 'shared' | 'individual')}
                />
                <span className="text-sm">Individuell (jedes Team eigene Fragen)</span>
              </label>
            </div>

            {mode === 'shared' && (
              <>
                <label className="block text-sm mt-2">Finaler Code</label>
                <input
                  className="w-full bg-neutral-800 rounded px-3 py-2"
                  value={finalCode}
                  onChange={e => setFinalCode(e.target.value)}
                />
              </>
            )}

            <label className="block text-sm mt-2">Abschluss-Bild/GIF URL</label>
            <input
              className="w-full bg-neutral-800 rounded px-3 py-2"
              value={finishMediaUrl}
              onChange={e => setFinishMediaUrl(e.target.value)}
            />

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={createEvent}
                disabled={!wsOpen}
                className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-black font-medium px-4 py-2 rounded"
              >
                Event erstellen
              </button>
              <button
                onClick={() => sendCountdown('start')}
                disabled={!wsOpen || !eventId}
                className="bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-black font-medium px-4 py-2 rounded"
              >
                Start
              </button>
              <button
                onClick={() => sendCountdown('pause')}
                disabled={!wsOpen || !eventId}
                className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-black font-medium px-4 py-2 rounded"
              >
                Pause
              </button>
              <button
                onClick={() => sendCountdown('resume')}
                disabled={!wsOpen || !eventId}
                className="bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-black font-medium px-4 py-2 rounded"
              >
                Resume
              </button>
              <button
                onClick={() => sendCountdown('reset')}
                disabled={!wsOpen || !eventId}
                className="bg-neutral-500 hover:bg-neutral-600 disabled:opacity-50 text-black font-medium px-4 py-2 rounded"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {mode === 'shared' ? (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-medium">Gemeinsame Level</h2>
                  <button
                    className="text-sm underline"
                    onClick={() => setLevels(l => [...l, { prompt: '', code: '' }])}
                  >
                    Level hinzufügen
                  </button>
                </div>
                {levels.map((l, idx) => (
                  <div key={idx} className="bg-neutral-800/60 rounded p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Level {idx + 1}</span>
                      <button
                        className="text-xs text-red-300"
                        onClick={() => setLevels(arr => arr.filter((_, i) => i !== idx))}
                      >
                        Entfernen
                      </button>
                    </div>
                    <input
                      className="w-full bg-neutral-800 rounded px-3 py-2"
                      placeholder="Frage/Prompt"
                      value={l.prompt}
                      onChange={e => {
                        const v = e.target.value;
                        setLevels(arr => arr.map((x, i) => i === idx ? { ...x, prompt: v } : x));
                      }}
                    />
                    <input
                      className="w-full bg-neutral-800 rounded px-3 py-2"
                      placeholder="Lösungs-Code"
                      value={l.code}
                      onChange={e => {
                        const v = e.target.value;
                        setLevels(arr => arr.map((x, i) => i === idx ? { ...x, code: v } : x));
                      }}
                    />
                  </div>
                ))}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-medium">Team-spezifische Level</h2>
                  <button
                    className="text-sm underline"
                    onClick={() => setTeamLevels(tl => [...tl, {
                      teamId: `team-${Date.now()}`,
                      teamName: `Team ${tl.length + 1}`,
                      levels: [{ index: 1, prompt: '', code: '' }],
                      finalCode: ''
                    }])}
                  >
                    Team hinzufügen
                  </button>
                </div>
                {teamLevels.map((team, teamIdx) => (
                  <div key={team.teamId} className="bg-neutral-800/60 rounded p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-medium">{team.teamName}</h3>
                      <button
                        className="text-xs text-red-300"
                        onClick={() => setTeamLevels(arr => arr.filter((_, i) => i !== teamIdx))}
                      >
                        Team entfernen
                      </button>
                    </div>

                    <div className="space-y-2">
                      <input
                        className="w-full bg-neutral-800 rounded px-3 py-2"
                        placeholder="Team-Name"
                        value={team.teamName || ''}
                        onChange={e => {
                          const v = e.target.value;
                          setTeamLevels(arr => arr.map((x, i) => i === teamIdx ? { ...x, teamName: v } : x));
                        }}
                      />

                      <div className="space-y-2">
                        {team.levels.map((level, levelIdx) => (
                          <div key={levelIdx} className="bg-neutral-700/60 rounded p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Level {levelIdx + 1}</span>
                              <button
                                className="text-xs text-red-300"
                                onClick={() => {
                                  const newLevels = team.levels.filter((_, i) => i !== levelIdx);
                                  setTeamLevels(arr => arr.map((x, i) => i === teamIdx ? { ...x, levels: newLevels } : x));
                                }}
                              >
                                Entfernen
                              </button>
                            </div>
                            <input
                              className="w-full bg-neutral-800 rounded px-3 py-2"
                              placeholder="Frage/Prompt"
                              value={level.prompt}
                              onChange={e => {
                                const v = e.target.value;
                                const newLevels = team.levels.map((l, i) => i === levelIdx ? { ...l, prompt: v } : l);
                                setTeamLevels(arr => arr.map((x, i) => i === teamIdx ? { ...x, levels: newLevels } : x));
                              }}
                            />
                            <input
                              className="w-full bg-neutral-800 rounded px-3 py-2"
                              placeholder="Lösungs-Code"
                              value={level.code}
                              onChange={e => {
                                const v = e.target.value;
                                const newLevels = team.levels.map((l, i) => i === levelIdx ? { ...l, code: v } : l);
                                setTeamLevels(arr => arr.map((x, i) => i === teamIdx ? { ...x, levels: newLevels } : x));
                              }}
                            />
                          </div>
                        ))}

                        <button
                          className="text-sm text-blue-300"
                          onClick={() => {
                            const newLevels = [...team.levels, { index: team.levels.length + 1, prompt: '', code: '' }];
                            setTeamLevels(arr => arr.map((x, i) => i === teamIdx ? { ...x, levels: newLevels } : x));
                          }}
                        >
                          + Level hinzufügen
                        </button>
                      </div>

                      <input
                        className="w-full bg-neutral-800 rounded px-3 py-2"
                        placeholder="Finaler Code"
                        value={team.finalCode}
                        onChange={e => {
                          const v = e.target.value;
                          setTeamLevels(arr => arr.map((x, i) => i === teamIdx ? { ...x, finalCode: v } : x));
                        }}
                      />
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {eventId && (
          <div className="bg-neutral-900/60 rounded-xl p-4">
            <div className="flex items-center gap-6 mb-4">
              <div>
                <QRCodeSVG
                  value={joinUrl}
                  width={160}
                  height={160}
                  bgColor="#0a0a0a"
                  fgColor="#e5e5e5"
                />
              </div>
              <div className="space-y-1">
                <div className="text-sm text-neutral-400">Event-ID</div>
                <div className="text-xl font-mono">{eventId}</div>
                <div className="text-sm text-neutral-400">Join-URL</div>
                <div className="font-mono break-all">
                  <a className="underline" href={joinUrl} target="_blank" rel="noreferrer">
                    {joinUrl}
                  </a>
                </div>
              </div>
            </div>

            <div className="border-t border-neutral-700 pt-4">
              <h3 className="text-lg font-medium mb-3">Beamer-Ansichten</h3>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`/beamer/${eventId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-blue-500 hover:bg-blue-600 text-black font-medium px-4 py-2 rounded inline-flex items-center gap-2"
                >
                  📺 Countdown-Ansicht
                </a>
                <a
                  href={`/arena/${eventId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-purple-500 hover:bg-purple-600 text-black font-medium px-4 py-2 rounded inline-flex items-center gap-2"
                >
                  🏟️ Arena-Ansicht
                </a>
                <a
                  href={`/highscore/${eventId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-yellow-500 hover:bg-yellow-600 text-black font-medium px-4 py-2 rounded inline-flex items-center gap-2"
                >
                  🏆 Highscore-Ansicht
                </a>
              </div>
            </div>
          </div>
        )}

        {state?.teams?.length ? (
          <div className="bg-neutral-900/60 rounded-xl p-4">
            <h3 className="text-lg mb-3">Teams</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {state.teams.map((t) => (
                <div key={t.id} className="bg-neutral-800/60 rounded p-3">
                  <div className="font-medium">{t.name}</div>
                  <div className="text-sm text-neutral-400">
                    Level {t.currentLevel} · Gelöst {t.solvedCount}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}