import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  Compass,
  Film,
  Flag,
  Layers,
  Lock,
  Megaphone,
  Play,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { voiceEngine } from '../audio/voiceEngine';
import { CITY_EVENTS } from '../data/cityEvents';
import {
  ACADEMY_LOCATION,
  computeReputationInfo,
  isMissionUnlocked,
  MISSIONS,
  NIGHTCLUB_LOCATION,
  THEATRE_LOCATION,
} from '../data/gameData';
import { MissionId, PlayerProgress } from '../types/game';

type AdminTab = 'briefing' | 'announcements' | 'missions' | 'challenges';

interface AdminAnnouncement {
  id: string;
  title: string;
  category: string;
  summary: string;
  spokenLine: string;
  gpsTarget?: { x: number; z: number; label: string; color: string };
}

const ADMIN_ANNOUNCEMENTS: AdminAnnouncement[] = [
  {
    id: 'ann_city',
    title: 'Living City & Dynamic Weather Grid Active',
    category: 'Metropolis',
    summary:
      'Autonomous traffic, smart signal crossings, and real-time rain, snow, and day-night cycles are live across all districts.',
    spokenLine:
      'Metropolis update: Autonomous traffic, signal crossings, and dynamic weather cycles are operating across every district in Optimum World.',
  },
  {
    id: 'ann_academy',
    title: 'Optimum Academy Certification Open',
    category: 'Academy',
    summary:
      'Visit Prof. Muriel Médard inside Optimum Academy to complete all 6 technology modules and earn your official certificate.',
    spokenLine:
      'Academy notice: Optimum Academy is open. Attend Prof. Muriel Médard’s classes to master RLNC, mump2p, DeRAM, DeROM, and the Memory Layer.',
    gpsTarget: {
      x: ACADEMY_LOCATION.entranceX,
      z: ACADEMY_LOCATION.entranceZ,
      label: ACADEMY_LOCATION.name,
      color: ACADEMY_LOCATION.color,
    },
  },
  {
    id: 'ann_club',
    title: 'Optimum Nightclub · Live Anthem & Public Dance Floor',
    category: 'Nightlife',
    summary:
      'The public dance floor is open to everyone with synchronized moves to Optimum — Beyond the Network.',
    spokenLine:
      'Nightlife dispatch: Optimum Nightclub is open to all citizens. Step onto the public dance floor anytime and sync to Optimum — Beyond the Network.',
    gpsTarget: {
      x: NIGHTCLUB_LOCATION.entranceX,
      z: NIGHTCLUB_LOCATION.entranceZ,
      label: NIGHTCLUB_LOCATION.name,
      color: NIGHTCLUB_LOCATION.color,
    },
  },
  {
    id: 'ann_theatre',
    title: 'OPTIMUM THEATRE Screening Open · Level 03',
    category: 'Presentation',
    summary:
      'Drive Flash in the convertible to OPTIMUM THEATRE and watch the official Optimum presentation together in the VIP auditorium.',
    spokenLine:
      'Special screening notice: Come with me to OPTIMUM THEATRE so we can watch the important Optimum presentation together.',
    gpsTarget: {
      x: THEATRE_LOCATION.dropoffX,
      z: THEATRE_LOCATION.dropoffZ,
      label: THEATRE_LOCATION.name,
      color: THEATRE_LOCATION.color,
    },
  },
  {
    id: 'ann_convergence',
    title: 'Final Convergence Core Ready at HQ Plaza',
    category: 'Operations',
    summary:
      'Complete all six district operations to synchronize the Central Optimum Network Core outside Headquarters.',
    spokenLine:
      'Priority directive: Complete all six Story Operations across the metropolis to restore full synchronization at Headquarters Plaza.',
  },
];

const ADMIN_CHALLENGE_IDS = [
  'evt_hq_plaza_rush',
  'evt_mump2p_sprint',
  'evt_memory_shard_drift',
  'evt_rlnc_packet_storm',
];

const GREETING_LINES = [
  'I am Flash, Admin of Optimum Headquarters. From this command desk I oversee every district, dispatch, and operation across Optimum World.',
  'Speak with me anytime you return. You can review live city announcements, launch available Story Missions, or accept timed Admin Challenges for bonus XP and Coins.',
  'Stay sharp out there, Agent. The stability of the entire Optimum network rests on every node you synchronize.',
];

interface AdminOfficeModalProps {
  progress: PlayerProgress;
  activeMissionId: MissionId | null;
  voiceMuted: boolean;
  onToggleVoiceMuted: () => void;
  onStartMission: (id: MissionId) => void;
  onOpenLevelSelection?: () => void;
  onLaunchChallenge: (eventId: string) => void;
  onSetGps: (x: number, z: number, label: string, color?: string) => void;
  onClose: () => void;
}

export const AdminOfficeModal: React.FC<AdminOfficeModalProps> = ({
  progress,
  activeMissionId,
  voiceMuted,
  onToggleVoiceMuted,
  onStartMission,
  onOpenLevelSelection,
  onLaunchChallenge,
  onSetGps,
  onClose,
}) => {
  const [tab, setTab] = useState<AdminTab>('briefing');
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [subtitleText, setSubtitleText] = useState(GREETING_LINES[0]);

  const repInfo = computeReputationInfo(progress.xp);
  const completedCount = progress.completedMissions.length;
  const adminChallenges = CITY_EVENTS.filter((e) => ADMIN_CHALLENGE_IDS.includes(e.id));
  const nextAvailableMission = MISSIONS.find(
    (m) => !progress.completedMissions.includes(m.id) && isMissionUnlocked(m.id, progress)
  );
  const showLevel3Dispatch =
    progress.completedMissions.includes('m2_mump2p') &&
    !progress.completedMissions.includes('m3_theatre') &&
    activeMissionId !== 'm3_theatre';

  const speakAdminLine = (line: string) => {
    setSubtitleText(line);
    voiceEngine.speak('Flash (Admin)', line, 'admin', '#38bdf8');
  };

  useEffect(() => {
    speakAdminLine(GREETING_LINES[0]);
    return () => {
      voiceEngine.stopSpeaking();
      voiceEngine.clearSubtitle();
    };
  }, []);

  const handleNextGreeting = () => {
    const nextIdx = (greetingIndex + 1) % GREETING_LINES.length;
    setGreetingIndex(nextIdx);
    speakAdminLine(GREETING_LINES[nextIdx]);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 pointer-events-none flex flex-col items-center px-2 sm:px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Responsive bottom-anchored Admin Dialogue Sheet leaving upper 53%+ clear for 3D Flash + Player view */}
      <div className="pointer-events-auto w-full max-w-3xl max-h-[47dvh] sm:max-h-[52vh] flex flex-col rounded-2xl bg-[#070d1b]/97 border border-slate-700/90 shadow-2xl overflow-hidden text-slate-100">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 border-b border-slate-800 bg-[#0b1326] shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 border border-cyan-500/50 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xs sm:text-base font-bold text-white leading-tight truncate">
                Flash (Admin) · Optimum HQ
              </h2>
              <p className="text-[11px] text-slate-400 truncate tabular-nums">
                {repInfo.rank.title} · {completedCount}/{MISSIONS.length} Missions · {progress.coins} Coins
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleVoiceMuted}
              aria-label={voiceMuted ? 'Unmute Flash Voice' : 'Mute Flash Voice'}
              title={voiceMuted ? 'Unmute Flash Voice' : 'Mute Flash Voice'}
              className="min-h-[40px] min-w-[40px] p-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              {voiceMuted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2.5 sm:px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Leave Desk
            </button>
          </div>
        </div>

        {/* Live Subtitle Dialogue Readout */}
        <div className="px-3 sm:px-4 py-2 bg-[#050914] border-b border-slate-800/90 shrink-0">
          <div className="flex items-start gap-2 sm:gap-2.5">
            <span className="font-display text-[10px] sm:text-[11px] font-bold text-cyan-400 uppercase tracking-wider pt-0.5 shrink-0">
              Flash
            </span>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug sm:leading-relaxed flex-1 max-h-14 sm:max-h-20 overflow-y-auto pr-1">
              “{subtitleText}”
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#070d1b] border-b border-slate-800/80 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'briefing', label: 'Briefing', Icon: Shield },
              { id: 'announcements', label: 'Announcements', Icon: Megaphone },
              { id: 'missions', label: 'Missions', Icon: Compass },
              { id: 'challenges', label: 'Challenges', Icon: Flag },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 sm:p-4 space-y-2.5">
          {tab === 'briefing' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  Dialogue {greetingIndex + 1} of {GREETING_LINES.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakAdminLine(GREETING_LINES[greetingIndex])}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                    Replay Line
                  </button>
                  <button
                    type="button"
                    onClick={handleNextGreeting}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    Next Line
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {showLevel3Dispatch && (
                <div className="rounded-xl border border-cyan-400/60 bg-cyan-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
                      <Film className="w-3.5 h-3.5 shrink-0" />
                      Level 03 Dispatch · OPTIMUM THEATRE
                    </div>
                    <p className="text-xs text-slate-100 leading-snug">
                      Flash: &ldquo;We are going together to watch an important Optimum presentation at OPTIMUM THEATRE.&rdquo;
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onStartMission('m3_theatre');
                      onClose();
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Start Level 03: OPTIMUM THEATRE
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setTab('announcements');
                    speakAdminLine(ADMIN_ANNOUNCEMENTS[0].spokenLine);
                  }}
                  className="min-h-[44px] p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left cursor-pointer transition"
                >
                  <div className="font-display text-xs font-bold text-white">
                    City Announcements
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {ADMIN_ANNOUNCEMENTS.length} active metropolis dispatches
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('missions')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left cursor-pointer transition"
                >
                  <div className="font-display text-xs font-bold text-white">
                    Story Operations
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
                    {nextAvailableMission
                      ? `Next: Level 0${nextAvailableMission.number} · ${nextAvailableMission.title}`
                      : `${completedCount} / ${MISSIONS.length} operations completed`}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('challenges')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left cursor-pointer transition"
                >
                  <div className="font-display text-xs font-bold text-white">
                    Admin Challenges
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Timed network trials with rewards
                  </div>
                </button>
              </div>
            </div>
          )}

          {tab === 'announcements' && (
            <div className="space-y-2">
              {ADMIN_ANNOUNCEMENTS.map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-[11px] text-cyan-400 font-medium">
                      {ann.category}
                    </div>
                    <div className="font-display text-xs sm:text-sm font-bold text-white">
                      {ann.title}
                    </div>
                    <p className="text-xs text-slate-300 leading-snug">{ann.summary}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakAdminLine(ann.spokenLine)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                      Listen
                    </button>
                    {ann.gpsTarget && (
                      <button
                        type="button"
                        onClick={() => {
                          onSetGps(
                            ann.gpsTarget!.x,
                            ann.gpsTarget!.z,
                            ann.gpsTarget!.label,
                            ann.gpsTarget!.color
                          );
                          onClose();
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        Set GPS
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-2">
              {MISSIONS.map((m) => {
                const done = progress.completedMissions.includes(m.id);
                const unlocked = isMissionUnlocked(m.id, progress);
                const isActive = activeMissionId === m.id;
                const isNextAvailable = nextAvailableMission?.id === m.id;
                const blockOfficeRestart = m.id === 'm1_rlnc' && done && !isActive;

                return (
                  <div
                    key={m.id}
                    className={`rounded-xl bg-slate-900/90 border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isNextAvailable
                        ? 'border-cyan-500/60'
                        : 'border-slate-800'
                    } ${unlocked ? '' : 'opacity-70'}`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                        <span
                          style={{ color: unlocked ? m.accentColor : '#64748b' }}
                          className="font-semibold"
                        >
                          Level 0{m.number}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{m.districtName}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            done
                              ? 'text-emerald-400 font-medium'
                              : isActive
                              ? 'text-amber-400 font-medium'
                              : isNextAvailable
                              ? 'text-cyan-300 font-medium'
                              : unlocked
                              ? 'text-slate-300'
                              : 'text-slate-500'
                          }
                        >
                          {isActive
                            ? 'Active'
                            : done
                            ? 'Completed'
                            : isNextAvailable
                            ? 'Next Mission'
                            : unlocked
                            ? 'Available'
                            : 'Locked'}
                        </span>
                      </div>
                      <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                        {m.title}
                      </div>
                      <div className="text-[11px] text-slate-300 tabular-nums">
                        {!unlocked
                          ? `Complete Level 0${m.number - 1} to unlock`
                          : blockOfficeRestart
                          ? `Completed · Use Level Selection to replay`
                          : done
                          ? `Completed · ${m.rewards.badgeName} Badge claimed`
                          : `+${m.rewards.xp} XP · +${m.rewards.coins} Coins · ${m.rewards.badgeName}`}
                      </div>
                    </div>

                    {blockOfficeRestart ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="min-h-[40px] px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-display text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Check className="w-3.5 h-3.5" />
                          Completed
                        </span>
                        {onOpenLevelSelection && (
                          <button
                            type="button"
                            onClick={onOpenLevelSelection}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-display text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Layers className="w-3.5 h-3.5 text-amber-300" />
                            Level Select
                          </button>
                        )}
                      </div>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          onStartMission(m.id);
                          onClose();
                        }}
                        className={`min-h-[40px] px-3.5 py-2 rounded-lg font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        {isActive ? 'Resume' : done ? 'Replay' : 'Launch'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="min-h-[40px] px-3.5 py-2 rounded-lg font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 bg-slate-800 text-slate-400 cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Locked
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'challenges' && (
            <div className="space-y-2">
              {adminChallenges.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <span style={{ color: ch.accentColor }} className="font-semibold">
                        {ch.districtName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ch.timeLimitSec}s Limit</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        +{ch.xpReward} XP / +{ch.coinsReward} Coins
                      </span>
                    </div>
                    <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                      {ch.title}
                    </div>
                    <div className="text-xs text-slate-300">{ch.availableText}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      speakAdminLine(`Challenge authorized: ${ch.title}. Move immediately, Agent.`);
                      onLaunchChallenge(ch.id);
                      onClose();
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Accept Challenge
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
