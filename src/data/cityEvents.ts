import { CityEventCategory, DistrictId } from '../types/game';
import { CitizenArchetype } from '../three/npcBuilder';

export interface CityEventStep {
  label: string;
  x: number;
  z: number;
  radius: number;
  requiresInteract?: boolean;
  propType?: 'node' | 'checkpoint' | 'shard' | 'parcel';
}

export interface CityEventDefinition {
  id: string;
  title: string;
  category: CityEventCategory;
  district: DistrictId | 'west_park' | 'academy';
  districtName: string;
  accentColor: string;
  startPos: { x: number; z: number };
  triggerRadius: number;
  autoStartOnEnter?: boolean;
  interactPrompt: string;
  availableText: string;
  timeLimitSec: number;
  xpReward: number;
  coinsReward: number;
  npc?: {
    name: string;
    role: string;
    archetype: CitizenArchetype;
    jacketColor: number;
    accentColor: number;
    yaw: number;
  };
  steps: CityEventStep[];
}

export const CITY_EVENTS: CityEventDefinition[] = [
  {
    id: 'evt_rlnc_packet_storm',
    title: 'RLNC Packet Storm',
    category: 'emergency',
    district: 'rlnc',
    districtName: 'RLNC District',
    accentColor: '#22d3ee',
    startPos: { x: -72, z: -72 },
    triggerRadius: 4.5,
    interactPrompt: 'Assist Engineer Maya (RLNC Relay)',
    availableText: 'Network Alert: RLNC relay losing coded packets!',
    timeLimitSec: 60,
    xpReward: 150,
    coinsReward: 95,
    npc: {
      name: 'Maya Lin',
      role: 'RLNC Field Tech',
      archetype: 'engineer',
      jacketColor: 0x0f4c5c,
      accentColor: 0x22d3ee,
      yaw: Math.PI * 0.25,
    },
    steps: [
      {
        label: 'Reboot RLNC North Relay Node',
        x: -96,
        z: -72,
        radius: 3.4,
        requiresInteract: true,
        propType: 'node',
      },
      {
        label: 'Stabilize Secondary Packet Tower',
        x: -72,
        z: -102,
        radius: 3.4,
        requiresInteract: true,
        propType: 'node',
      },
    ],
  },
  {
    id: 'evt_mump2p_sprint',
    title: 'mump2p Highway Relay Run',
    category: 'challenge',
    district: 'mump2p',
    districtName: 'mump2p Highway',
    accentColor: '#f59e0b',
    startPos: { x: 72, z: -72 },
    triggerRadius: 5.0,
    autoStartOnEnter: true,
    interactPrompt: 'Start mump2p Relay Run',
    availableText: 'Timed Challenge: Hit 3 mump2p highway relays!',
    timeLimitSec: 55,
    xpReward: 175,
    coinsReward: 120,
    steps: [
      {
        label: 'Pass Relay Gate Alpha (East Ave)',
        x: 112,
        z: -84,
        radius: 5.5,
        propType: 'checkpoint',
      },
      {
        label: 'Pass Relay Gate Beta (North Loop)',
        x: 168,
        z: -120,
        radius: 5.5,
        propType: 'checkpoint',
      },
      {
        label: 'Cross Finish Beacon (mump2p Hub)',
        x: 84,
        z: -136,
        radius: 5.5,
        propType: 'checkpoint',
      },
    ],
  },
  {
    id: 'evt_deram_thermal',
    title: 'DeRAM Cache Overheat',
    category: 'emergency',
    district: 'deram',
    districtName: 'DeRAM Memory Center',
    accentColor: '#10b981',
    startPos: { x: -72, z: 72 },
    triggerRadius: 4.5,
    interactPrompt: 'Help Tech Rian Cool DeRAM Bank',
    availableText: 'Emergency: DeRAM volatile bank thermal spike!',
    timeLimitSec: 55,
    xpReward: 155,
    coinsReward: 100,
    npc: {
      name: 'Rian Patel',
      role: 'Memory Ops',
      archetype: 'engineer',
      jacketColor: 0x064e3b,
      accentColor: 0x10b981,
      yaw: -Math.PI * 0.75,
    },
    steps: [
      {
        label: 'Vent Coolant Valve at West DeRAM',
        x: -98,
        z: 98,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
      {
        label: 'Balance Cache Mirror Load',
        x: -72,
        z: 108,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
    ],
  },
  {
    id: 'evt_derom_checksum',
    title: 'DeROM Ledger Desync',
    category: 'emergency',
    district: 'derom',
    districtName: 'DeROM Data Archive',
    accentColor: '#a855f7',
    startPos: { x: 72, z: 72 },
    triggerRadius: 4.5,
    interactPrompt: 'Inspect DeROM Desync Alert',
    availableText: 'Network Emergency: DeROM archive shard out of sync!',
    timeLimitSec: 60,
    xpReward: 165,
    coinsReward: 110,
    npc: {
      name: 'Elena Vance',
      role: 'Vault Auditor',
      archetype: 'commuter',
      jacketColor: 0x3b0764,
      accentColor: 0xa855f7,
      yaw: -Math.PI * 0.25,
    },
    steps: [
      {
        label: 'Scan Archive Checksum Beacon',
        x: 98,
        z: 72,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
      {
        label: 'Lock Immutable Snapshot Terminal',
        x: 98,
        z: 102,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
    ],
  },
  {
    id: 'evt_memory_shard_drift',
    title: 'Memory Layer Shard Drift',
    category: 'challenge',
    district: 'memory_layer',
    districtName: 'Memory Layer Central Hub',
    accentColor: '#84cc16',
    startPos: { x: 14, z: -96 },
    triggerRadius: 4.8,
    autoStartOnEnter: true,
    interactPrompt: 'Collect Drifting Memory Shards',
    availableText: 'Timed Surge: Capture 3 unstable Memory Shards!',
    timeLimitSec: 50,
    xpReward: 160,
    coinsReward: 105,
    steps: [
      {
        label: 'Capture North Avenue Shard (1/3)',
        x: 0,
        z: -124,
        radius: 4.0,
        propType: 'shard',
      },
      {
        label: 'Capture West Nexus Shard (2/3)',
        x: -24,
        z: -110,
        radius: 4.0,
        propType: 'shard',
      },
      {
        label: 'Capture East Nexus Shard (3/3)',
        x: 24,
        z: -110,
        radius: 4.0,
        propType: 'shard',
      },
    ],
  },
  {
    id: 'evt_hq_plaza_rush',
    title: 'HQ Plaza Grid Surge',
    category: 'challenge',
    district: 'optimum_hq',
    districtName: 'Optimum Headquarters Plaza',
    accentColor: '#38bdf8',
    startPos: { x: -22, z: 16 },
    triggerRadius: 4.8,
    autoStartOnEnter: true,
    interactPrompt: 'Begin HQ Grid Surge Challenge',
    availableText: 'Timed Challenge: Sync 3 HQ Plaza surge nodes!',
    timeLimitSec: 45,
    xpReward: 140,
    coinsReward: 90,
    steps: [
      {
        label: 'Sync East Plaza Terminal (1/3)',
        x: 22,
        z: 14,
        radius: 3.8,
        propType: 'shard',
      },
      {
        label: 'Sync North Plaza Terminal (2/3)',
        x: 20,
        z: -20,
        radius: 3.8,
        propType: 'shard',
      },
      {
        label: 'Sync West Plaza Terminal (3/3)',
        x: -22,
        z: -18,
        radius: 3.8,
        propType: 'shard',
      },
    ],
  },
  {
    id: 'evt_npc_courier_drive',
    title: 'Stranded Courier’s Lost Drive',
    category: 'help',
    district: 'optimum_hq',
    districtName: 'Central South Avenue',
    accentColor: '#fb923c',
    startPos: { x: 14, z: 58 },
    triggerRadius: 4.2,
    interactPrompt: 'Help Courier Leo Recover Drive',
    availableText: 'Help Needed: Optimum Courier dropped an encrypted drive!',
    timeLimitSec: 55,
    xpReward: 145,
    coinsReward: 95,
    npc: {
      name: 'Leo Diaz',
      role: 'Optimum Express Courier',
      archetype: 'courier',
      jacketColor: 0x7c2d12,
      accentColor: 0xfb923c,
      yaw: Math.PI,
    },
    steps: [
      {
        label: 'Recover Dropped Quantum Drive',
        x: -16,
        z: 70,
        radius: 3.4,
        propType: 'parcel',
      },
      {
        label: 'Return Quantum Drive to Courier Leo',
        x: 14,
        z: 58,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
    ],
  },
  {
    id: 'evt_npc_park_drone',
    title: 'Stalled Drone Rescue',
    category: 'help',
    district: 'west_park',
    districtName: 'West City Park',
    accentColor: '#34d399',
    startPos: { x: -24, z: 98 },
    triggerRadius: 4.2,
    interactPrompt: 'Help Tech Zara Reboot Park Drone',
    availableText: 'Help Needed: Optimum telemetry drone stalled near Park!',
    timeLimitSec: 50,
    xpReward: 135,
    coinsReward: 85,
    npc: {
      name: 'Zara Kim',
      role: 'Drone Technician',
      archetype: 'student',
      jacketColor: 0x1e293b,
      accentColor: 0x34d399,
      yaw: Math.PI * 0.75,
    },
    steps: [
      {
        label: 'Reboot Stalled Drone by Park Fountain',
        x: -42,
        z: 118,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
      {
        label: 'Report Diagnostic Clear to Zara',
        x: -24,
        z: 98,
        radius: 3.5,
        requiresInteract: true,
        propType: 'node',
      },
    ],
  },
  {
    id: 'evt_academy_dispatch',
    title: 'Academy Urgent Dispatch',
    category: 'help',
    district: 'academy',
    districtName: 'Optimum Academy Avenue',
    accentColor: '#38bdf8',
    startPos: { x: 18, z: 72 },
    triggerRadius: 4.4,
    interactPrompt: 'Accept Urgent Academy Lecture Core',
    availableText: 'Help Needed: Deliver priority RLNC module to Academy!',
    timeLimitSec: 60,
    xpReward: 170,
    coinsReward: 115,
    npc: {
      name: 'Prof. Assistant Nina',
      role: 'Academy Coordinator',
      archetype: 'student',
      jacketColor: 0x1e3a5f,
      accentColor: 0x38bdf8,
      yaw: 0,
    },
    steps: [
      {
        label: 'Pick Up Module at East Curb Terminal',
        x: 58,
        z: 72,
        radius: 3.6,
        propType: 'parcel',
      },
      {
        label: 'Deliver Core to Academy Steps',
        x: 42,
        z: 97,
        radius: 3.8,
        requiresInteract: true,
        propType: 'node',
      },
    ],
  },
];
