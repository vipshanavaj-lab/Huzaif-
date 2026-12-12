import {
  DistrictId,
  MissionDefinition,
  MissionId,
  OutfitSpec,
  PlayerProgress,
  RimStyle,
  VehicleSpec,
} from '../types/game';

export const OPTIMUM_MASCOT_URL =
  '/assets/aistudio/Screenshot_2026_1201_162147_e48ccb24.png';
export const OPTIMUM_LOGO_URL =
  '/assets/aistudio/Screenshot_2026_1201_162628_a1774569.png';

export const PROMO_PHOTO_URLS = {
  kentLin: '/assets/aistudio/Screenshot_2026_1201_180925_b12c8fe0.png',
  murielMedard: '/assets/aistudio/Screenshot_2026_1201_181014_20809abc.png',
  flash: '/assets/aistudio/Screenshot_2026_1201_180636_3be334ef.png',
  cryptosundayz: '/assets/aistudio/Screenshot_2026_1201_180728_165be235.png',
  theBlackBoy: '/assets/aistudio/Screenshot_2026_1201_181045_5e2bfe21.png',
  shariaronchain: '/assets/aistudio/Screenshot_2026_1201_181157_2268ea24.png',
  aqccapital: '/assets/aistudio/Screenshot_2026_1201_181256_3dfe3f60.png',
  tgogayi: '/assets/aistudio/Screenshot_2026_1201_181332_724ccab1.png',
  pixelPortrait: '/assets/aistudio/Screenshot_2026_1201_181130_f9e6e885.png',
  navySuitPortrait: '/assets/aistudio/Screenshot_2026_1201_172548_ded41584.png',
  sriramViswanath: '/assets/aistudio/Screenshot_2026_1203_225115_2b1914f0.png',
  kishoriKonwar: '/assets/aistudio/Screenshot_2026_1203_225224_417f1573.png',
  nancyLynch: '/assets/aistudio/Screenshot_2026_1203_225006_e5a86a04.png',
} as const;

export type PromoPhotoKey = keyof typeof PROMO_PHOTO_URLS;

export const CITY_HALF_EXTENT = 210;

export const ACADEMY_LOCATION = {
  name: 'OPTIMUM ACADEMY',
  centerX: 42,
  centerZ: 126,
  entranceX: 42,
  entranceZ: 102,
  color: '#38bdf8',
} as const;

export const NIGHTCLUB_LOCATION = {
  name: 'OPTIMUM NIGHTCLUB',
  centerX: -126,
  centerZ: 42,
  entranceX: -126,
  entranceZ: 17.5,
  color: '#c084fc',
} as const;

export const AIRPORT_LOCATION = {
  name: 'OPTIMUM INTL AIRPORT',
  centerX: 280,
  centerZ: 0,
  dropoffX: 224,
  dropoffZ: 0,
  terminalDoorX: 234,
  terminalDoorZ: 0,
  runwayX: 306,
  color: '#38bdf8',
} as const;

export const CAMPAIGN_LOCATION = {
  name: 'OPTIMUM CAMPAIGN PLAZA',
  centerX: -42,
  centerZ: 126,
  dropoffX: -42,
  dropoffZ: 91,
  stageX: -42,
  stageZ: 139.2,
  stageY: 1.35,
  color: '#38bdf8',
} as const;

export const THEATRE_VIDEO_URL =
  '/assets/aistudio/vidssave.com_Discover_Optimum_-_Turbocharged_Data_Propagation_for_Any_Blockchain_360P_f8285e62.mp4';

export const THEATRE_LOCATION = {
  name: 'OPTIMUM THEATRE',
  centerX: 126,
  centerZ: -45,
  entranceX: 126,
  entranceZ: -20,
  dropoffX: 126,
  dropoffZ: -13.5,
  lobbyZ: -27,
  screenZ: -67.4,
  color: '#38bdf8',
} as const;

export const CAMPAIGN_SPEECH_LINES: readonly string[] = [
  'Welcome to Optimum',
  'Optimum is a Universal Data Acceleration Network designed to make blockchain data move faster and more efficiently',
  'It uses a technology called RLNC — Random Linear Network Coding',
  'RLNC breaks data into coded pieces that can travel through the network and be reconstructed when enough pieces arrive',
  "Optimum's networking protocol, mump2p, uses this technology to improve peer-to-peer data propagation",
  'Optimum also provides two services',
  'Signal helps validators receive blocks sooner',
  'Accelerate helps propagate the blocks they propose faster and gives recommendations for MEV bid timing',
  'The goal is simple — reduce delays, improve data delivery and help blockchain networks perform more efficiently',
  "That's the power of Optimum",
] as const;

export interface DistrictZone {
  id: DistrictId;
  name: string;
  shortName: string;
  centerX: number;
  centerZ: number;
  radius: number;
  color: string;
  hex: number;
  description: string;
}

export const DISTRICTS: DistrictZone[] = [
  {
    id: 'optimum_hq',
    name: 'Optimum Headquarters Plaza',
    shortName: 'Optimum HQ',
    centerX: 0,
    centerZ: 0,
    radius: 52,
    color: '#38bdf8',
    hex: 0x38bdf8,
    description: 'Central command skyscraper & core convergence spire.',
  },
  {
    id: 'rlnc',
    name: 'RLNC District',
    shortName: 'RLNC',
    centerX: -115,
    centerZ: -105,
    radius: 75,
    color: '#22d3ee',
    hex: 0x22d3ee,
    description: 'Random Linear Network Coding research towers & packet labs.',
  },
  {
    id: 'mump2p',
    name: 'mump2p Highway',
    shortName: 'mump2p',
    centerX: 115,
    centerZ: -105,
    radius: 75,
    color: '#f59e0b',
    hex: 0xf59e0b,
    description: 'High-speed peer-to-peer expressway gantries & relay loops.',
  },
  {
    id: 'deram',
    name: 'DeRAM Memory Center',
    shortName: 'DeRAM',
    centerX: -115,
    centerZ: 105,
    radius: 75,
    color: '#10b981',
    hex: 0x10b981,
    description: 'Decentralized high-bandwidth volatile memory banks.',
  },
  {
    id: 'derom',
    name: 'DeROM Data Archive',
    shortName: 'DeROM',
    centerX: 115,
    centerZ: 105,
    radius: 75,
    color: '#a855f7',
    hex: 0xa855f7,
    description: 'Immutable read-only vault complex & subterranean data store.',
  },
  {
    id: 'memory_layer',
    name: 'Memory Layer Central Hub',
    shortName: 'Memory Layer',
    centerX: 0,
    centerZ: -130,
    radius: 65,
    color: '#84cc16',
    hex: 0x84cc16,
    description: 'Distributed node nexus bridging every Optimum subsystem.',
  },
];

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'convertible',
    name: 'Optimum Apex Spyder',
    category: 'Car',
    primaryColor: 0x0b1324,
    accentColor: 0x38bdf8,
    maxSpeed: 44,
    accel: 30,
    turnSpeed: 2.55,
    unlockCostCoins: 0,
    description:
      'Signature luxury 2-door convertible sports car with motorized folding roof and quilted leather cockpit for Flash VIP transport.',
  },
  {
    id: 'coupe',
    name: 'Optimum Interceptor GT',
    category: 'Car',
    primaryColor: 0x0f172a,
    accentColor: 0x22d3ee,
    maxSpeed: 40,
    accel: 26,
    turnSpeed: 2.4,
    unlockCostCoins: 0,
    description: 'Standard-issue Optimum electric sports coupe with balanced grip.',
  },
  {
    id: 'bike',
    name: 'mump2p Aero-Bike',
    category: 'Bike',
    primaryColor: 0x18181b,
    accentColor: 0xf59e0b,
    maxSpeed: 46,
    accel: 32,
    turnSpeed: 2.9,
    unlockCostCoins: 0,
    description: 'Agile street superbike engineered for mump2p highway chases.',
  },
  {
    id: 'superbike',
    name: 'RLNC Apex Superbike',
    category: 'Bike',
    primaryColor: 0x0e172a,
    accentColor: 0x22d3ee,
    maxSpeed: 50,
    accel: 36,
    turnSpeed: 3.05,
    unlockCostCoins: 180,
    unlockMission: 'm1_rlnc',
    description: 'Full-fairing aero track motorcycle with twin winglets and rapid acceleration.',
  },
  {
    id: 'streetfighter',
    name: 'DeROM Pulse Streetfighter',
    category: 'Bike',
    primaryColor: 0x241738,
    accentColor: 0xc084fc,
    maxSpeed: 44,
    accel: 34,
    turnSpeed: 3.2,
    unlockCostCoins: 140,
    description: 'Exposed trellis-frame naked bike built for razor-sharp city cornering.',
  },
  {
    id: 'suv',
    name: 'DeRAM Sentinel SUV',
    category: 'Car',
    primaryColor: 0x111827,
    accentColor: 0x10b981,
    maxSpeed: 36,
    accel: 22,
    turnSpeed: 2.15,
    unlockCostCoins: 250,
    unlockMission: 'm3_deram',
    description: 'Armored memory-carrier utility vehicle with heavy stability.',
  },
  {
    id: 'hyper',
    name: 'Optimum Apex Hyper-GT',
    category: 'Car',
    primaryColor: 0xe2e8f0,
    accentColor: 0x84cc16,
    maxSpeed: 52,
    accel: 35,
    turnSpeed: 2.6,
    unlockCostCoins: 500,
    unlockMission: 'm5_memory_layer',
    description: 'Flagship twin-motor hypercar unlocked by Memory Layer mastery.',
  },
];

export const OUTFITS: OutfitSpec[] = [
  {
    id: 'classic',
    name: 'Original Optimum Jacket',
    jacketColor: 0x141b2d,
    trimPrimary: 0x22d3ee,
    trimSecondary: 0x84cc16,
    unlockCostCoins: 0,
    description: 'Iconic dark tech jacket with cyan collar & neon lime pockets.',
  },
  {
    id: 'rlnc_cyber',
    name: 'RLNC Shard Shell',
    jacketColor: 0x0f2537,
    trimPrimary: 0x38bdf8,
    trimSecondary: 0x22d3ee,
    unlockCostCoins: 150,
    unlockMission: 'm1_rlnc',
    description: 'Packet-weave cyber shell with luminous ice-blue piping.',
  },
  {
    id: 'derom_gold',
    name: 'DeROM Vault Edition',
    jacketColor: 0x1e1633,
    trimPrimary: 0xc084fc,
    trimSecondary: 0xfbbf24,
    unlockCostCoins: 250,
    unlockMission: 'm4_derom',
    description: 'Reinforced archive coat with ultraviolet & amber detailing.',
  },
  {
    id: 'memory_apex',
    name: 'Optimum Apex Suit',
    jacketColor: 0x1e293b,
    trimPrimary: 0xf8fafc,
    trimSecondary: 0x84cc16,
    unlockCostCoins: 400,
    unlockMission: 'm5_memory_layer',
    description: 'Silver-trimmed flagship jacket celebrating full network sync.',
  },
  {
    id: 'club_neon',
    name: 'VIP Pulse Club Jacket',
    jacketColor: 0x1b1035,
    trimPrimary: 0xc084fc,
    trimSecondary: 0x22d3ee,
    unlockCostCoins: 220,
    description: 'Optimum Nightclub signature iridescent coat (unlocked free at Rank 3 or purchased).',
  },
];

export interface PaintSwatch {
  id: string;
  label: string;
  hex: number;
  css: string;
}

export const VEHICLE_PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'stock', label: 'Factory', hex: -1, css: '#64748b' },
  { id: 'obsidian', label: 'Obsidian', hex: 0x0b1020, css: '#0f172a' },
  { id: 'cyan', label: 'Optimum Cyan', hex: 0x06b6d4, css: '#06b6d4' },
  { id: 'violet', label: 'Club Violet', hex: 0x9333ea, css: '#9333ea' },
  { id: 'crimson', label: 'Inferno Red', hex: 0xdc2626, css: '#dc2626' },
  { id: 'emerald', label: 'DeRAM Lime', hex: 0x16a34a, css: '#16a34a' },
  { id: 'gold', label: 'Solar Amber', hex: 0xeab308, css: '#eab308' },
  { id: 'pearl', label: 'Apex Pearl', hex: 0xe2e8f0, css: '#e2e8f0' },
];

export const RIM_STYLES: Array<{
  id: RimStyle;
  label: string;
  swatch: string;
  costCoins: number;
}> = [
  { id: 'stock', label: 'Alloy Stock', swatch: '#cbd5e1', costCoins: 0 },
  { id: 'carbon', label: 'Stealth Carbon', swatch: '#1e293b', costCoins: 60 },
  { id: 'cyan', label: 'Neon Cyan', swatch: '#22d3ee', costCoins: 90 },
  { id: 'gold', label: 'Championship Gold', swatch: '#fbbf24', costCoins: 140 },
];

export const VEHICLE_UPGRADE_COSTS = [120, 240] as const;

export const MISSIONS: MissionDefinition[] = [
  {
    id: 'm1_rlnc',
    number: 1,
    title: 'PICK UP FLASH FROM AIRPORT',
    subtitle: 'Airport VIP Pickup & Admin HQ Escort',
    district: 'rlnc',
    districtName: 'Optimum Intl Airport → Admin HQ',
    accentColor: '#38bdf8',
    npcName: 'Flash',
    npcRole: 'Optimum Admin',
    npcPos: { x: -86, z: -86, yaw: 0.78 },
    startPos: { x: 6, z: 24 },
    description:
      'Get into a car, drive to Optimum International Airport, witness Flight 01 land with Flash outside Terminal 1, pick him up in your passenger seat, drive him to Admin Headquarters along the GPS route, and escort him inside to his desk.',
    mechanicHint:
      'Drive a car to the airport, park near Flash, pick him up, drive to Admin HQ, and escort him inside!',
    introCutscene: {
      id: 'm1_intro',
      title: 'PICK UP FLASH FROM AIRPORT',
      subtitle: 'Level 1 · Priority VIP Dispatch',
      camPos: { x: 14, y: 8, z: 38 },
      camLook: { x: 4, y: 2.5, z: 20 },
      orbitSpeed: 0.1,
      lines: [
        {
          speaker: 'Optimum Dispatch',
          role: 'Admin Headquarters',
          accent: '#38bdf8',
          text: 'Agent! Flash is landing at Optimum International Airport. Get into a car and drive east to pick him up from Terminal 1.',
        },
        {
          speaker: 'Optimum Dispatch',
          role: 'Admin Headquarters',
          accent: '#38bdf8',
          text: 'Once Flash boards your passenger seat, follow the GPS route back to Admin Headquarters and escort him to his executive desk!',
        },
      ],
    },
    outroCutscene: {
      id: 'm1_outro',
      title: 'FLASH AT ADMIN HEADQUARTERS',
      subtitle: 'Level 1 Complete',
      camPos: { x: 0.6, y: 2.0, z: -1.4 },
      camLook: { x: 0, y: 1.5, z: -4.6 },
      orbitSpeed: 0.08,
      lines: [],
    },
    rewards: {
      xp: 500,
      coins: 220,
      badgeName: 'VIP Escort',
      memoryKeys: 1,
      unlockOutfit: 'rlnc_cyber',
    },
    steps: [
      {
        id: 'fa_drive_airport',
        label: 'Drive to the airport',
        hint: 'Get into the Optimum Apex Spyder convertible parked outside HQ and drive east to Optimum International Airport.',
        x: 223.5,
        y: 0,
        z: 0,
        radius: 24,
        requiresVehicle: true,
      },
      {
        id: 'fa_arrival_scene',
        label: 'Airport Arrival — Flash waiting outside Terminal 1',
        hint: 'Optimum Flight 01 is landing—Flash is stepping outside Terminal 1.',
        x: 228.8,
        y: 0.2,
        z: 0,
        radius: 14,
      },
      {
        id: 'fa_park_exit',
        label: 'Park near Flash and get out of the car',
        hint: 'Drive close to Flash outside Terminal 1, stop your car, and press Exit (E / F).',
        x: 223.5,
        y: 0,
        z: 0,
        radius: 14,
      },
      {
        id: 'fa_flash_boards',
        label: 'Flash is walking to your passenger seat',
        hint: 'Stand beside your car while Flash walks over and gets into the passenger seat.',
        x: 223.5,
        y: 0,
        z: 0,
        radius: 14,
      },
      {
        id: 'fa_reenter_car',
        label: "Get back into the driver's seat",
        hint: 'Walk to the driver door of your car and press Drive (E / F).',
        x: 223.5,
        y: 0,
        z: 0,
        radius: 10,
      },
      {
        id: 'fa_drive_hq',
        label: 'Take Flash to Admin Headquarters',
        hint: 'Personally drive along the GPS route to the Admin Headquarters destination marker.',
        x: 0,
        y: 0.4,
        z: 14.5,
        radius: 12.5,
        requiresVehicle: true,
      },
      {
        id: 'fa_escort_inside',
        label: 'Escort Flash inside Admin Headquarters',
        hint: 'Step out of the car and walk through the sliding glass doors into Admin Headquarters.',
        x: 0,
        y: 0.41,
        z: 2.5,
        radius: 6,
      },
      {
        id: 'fa_flash_to_desk',
        label: 'Flash is walking to his Admin desk',
        hint: 'Wait inside Headquarters while Flash walks to his desk and takes his seat.',
        x: 0,
        y: 0.41,
        z: -4.78,
        radius: 6,
      },
    ],
  },
  {
    id: 'm2_mump2p',
    number: 2,
    title: 'OPTIMUM CAMPAIGN',
    subtitle: 'Drive Admin Flash to Campaign & Live Keynote',
    district: 'mump2p',
    districtName: 'Admin HQ → Campaign Plaza',
    accentColor: '#38bdf8',
    npcName: 'Flash',
    npcRole: 'Optimum Admin',
    npcPos: { x: 0, z: -4.78, yaw: 0 },
    startPos: { x: -6.5, z: 21.5 },
    description:
      'Pick up Admin Flash from Admin Headquarters in your car, personally drive him to the Optimum Campaign Plaza along the GPS route, watch his live keynote speech and the crowd applause, then drive Flash safely back to Admin Headquarters.',
    mechanicHint:
      'Pick up Flash at Admin HQ, drive him to Optimum Campaign, watch his keynote with free 360° camera, and drive Flash back to HQ!',
    introCutscene: {
      id: 'm2_intro',
      title: 'OPTIMUM CAMPAIGN',
      subtitle: 'Level 2 · Public Address & VIP Drive',
      camPos: { x: 10, y: 6.5, z: 34 },
      camLook: { x: 0, y: 2.2, z: 12 },
      orbitSpeed: 0.1,
      lines: [
        {
          speaker: 'Flash',
          role: 'Optimum Admin',
          accent: '#38bdf8',
          text: 'A huge crowd has gathered at Optimum Campaign Plaza to hear how our network accelerates blockchain data.',
        },
        {
          speaker: 'Flash',
          role: 'Optimum Admin',
          accent: '#38bdf8',
          text: 'Get into a car outside Admin Headquarters and pull up to the front entrance. I will walk out, board your passenger seat, and ride with you to the Campaign!',
        },
      ],
    },
    outroCutscene: {
      id: 'm2_outro',
      title: 'OPTIMUM CAMPAIGN COMPLETE',
      subtitle: 'Power of Optimum Broadcast',
      camPos: { x: -42, y: 5.5, z: 124 },
      camLook: { x: -42, y: 2.5, z: 141 },
      orbitSpeed: 0.15,
      lines: [],
    },
    rewards: {
      xp: 550,
      coins: 240,
      badgeName: 'Optimum Orator',
      memoryKeys: 1,
    },
    steps: [
      {
        id: 'camp_enter_car',
        label: 'Get into the convertible outside Admin Headquarters',
        hint: 'Walk to the Optimum Apex Spyder convertible outside Admin Headquarters and press Drive (E / F).',
        x: 18,
        y: 0.2,
        z: 28,
        radius: 10.0,
        requiresVehicle: true,
      },
      {
        id: 'camp_pickup_hq',
        label: 'Stop outside Admin HQ entrance to pick up Flash',
        hint: 'Drive to the glowing pickup bay outside Admin Headquarters (0, 14.5) and stop your car.',
        x: 0,
        y: 0.4,
        z: 14.5,
        radius: 11.5,
        requiresVehicle: true,
      },
      {
        id: 'camp_flash_boards',
        label: 'Flash is walking out of Admin HQ to board your car',
        hint: 'Hold position outside Admin Headquarters while Admin Flash boards the passenger seat.',
        x: 0,
        y: 0.4,
        z: 14.5,
        radius: 12.0,
      },
      {
        id: 'camp_drive_venue',
        label: 'Drive Flash to the Optimum Campaign',
        hint: 'Personally drive Flash along the GPS route to Optimum Campaign Plaza (-42, 91).',
        x: -42,
        y: 0.05,
        z: 91,
        radius: 13.5,
        requiresVehicle: true,
      },
      {
        id: 'camp_park_stop',
        label: 'Stop and park your car at the Optimum Campaign',
        hint: 'Pull into the Optimum Campaign drop-off bay and bring the car to a full stop.',
        x: -42,
        y: 0.05,
        z: 91,
        radius: 11.5,
        requiresVehicle: true,
      },
      {
        id: 'camp_flash_stage',
        label: 'Flash is taking the Optimum Campaign Stage',
        hint: 'Admin Flash is walking down the VIP aisle to greet the crowd on stage.',
        x: -42,
        y: 1.35,
        z: 139.2,
        radius: 14.0,
      },
      {
        id: 'camp_speech',
        label: 'Flash is addressing the public at Optimum Campaign',
        hint: 'Drag the screen to rotate 360°, look up/down, and pinch or scroll to zoom while listening to Flash.',
        x: -42,
        y: 1.35,
        z: 139.2,
        radius: 18.0,
      },
      {
        id: 'camp_return_car',
        label: 'Take Flash back to Admin Headquarters',
        hint: 'Walk back to your parked car so Flash can board the passenger seat, then enter the driver seat.',
        x: -42,
        y: 0.05,
        z: 91,
        radius: 10.0,
      },
      {
        id: 'camp_return_drive',
        label: 'Take Flash back to Admin Headquarters',
        hint: 'Personally drive Flash along the GPS route back to Admin Headquarters (0, 14.5).',
        x: 0,
        y: 0.4,
        z: 14.5,
        radius: 12.5,
        requiresVehicle: true,
      },
      {
        id: 'camp_return_hq_enter',
        label: 'Flash is walking inside Admin Headquarters',
        hint: 'Flash has stepped out of the car and is heading back through the sliding glass doors.',
        x: 0,
        y: 0.41,
        z: 2.5,
        radius: 10.0,
      },
      {
        id: 'camp_return_desk',
        label: 'Flash is returning to his Admin desk',
        hint: 'Watch as Flash walks behind his executive desk and sits back down to complete Level 2.',
        x: 0,
        y: 0.41,
        z: -4.78,
        radius: 8.0,
      },
    ],
  },
  {
    id: 'm3_theatre',
    number: 3,
    title: 'OPTIMUM THEATRE',
    subtitle: 'Visit OPTIMUM THEATRE with FLASH',
    district: 'mump2p',
    districtName: 'Admin HQ → Optimum Theatre',
    accentColor: '#38bdf8',
    npcName: 'Flash',
    npcRole: 'Optimum Admin',
    npcPos: { x: 0, z: -4.78, yaw: 0 },
    startPos: { x: -6.5, z: 21.5 },
    description:
      'Visit Flash at Admin Headquarters, drive him in your convertible sports car to the futuristic OPTIMUM THEATRE, walk inside through the grand lobby together, sit side-by-side in the auditorium, and watch the official Optimum presentation on the giant cinema screen.',
    mechanicHint:
      'Drive Flash to OPTIMUM THEATRE, enter the auditorium together, take your VIP seats, and watch the full Optimum presentation!',
    introCutscene: {
      id: 'm3_theatre_intro',
      title: 'OPTIMUM THEATRE',
      subtitle: 'Level 3 · Feature Presentation with Flash',
      camPos: { x: 8, y: 5.5, z: 28 },
      camLook: { x: 0, y: 2.0, z: 12 },
      orbitSpeed: 0.08,
      lines: [
        {
          speaker: 'Flash',
          role: 'Optimum Admin',
          accent: '#38bdf8',
          text: 'We are going together to watch an important Optimum presentation at OPTIMUM THEATRE!',
        },
        {
          speaker: 'Flash',
          role: 'Optimum Admin',
          accent: '#38bdf8',
          text: 'Hop into our convertible car outside Admin Headquarters, pick me up at the entrance, and drive us both to OPTIMUM THEATRE.',
        },
      ],
    },
    outroCutscene: {
      id: 'm3_theatre_outro',
      title: 'OPTIMUM THEATRE – MISSION COMPLETE',
      subtitle: 'Feature Presentation Watched Together',
      camPos: { x: 126, y: 3.4, z: -40.5 },
      camLook: { x: 126, y: 5.4, z: -67.4 },
      orbitSpeed: 0.06,
      lines: [],
    },
    rewards: {
      xp: 600,
      coins: 260,
      badgeName: 'Theatre VIP',
      memoryKeys: 1,
    },
    steps: [
      {
        id: 'th_enter_car',
        label: 'Visit OPTIMUM THEATRE with FLASH',
        hint: 'Get into the Optimum Apex Spyder convertible outside Admin Headquarters.',
        x: 18,
        y: 0.2,
        z: 28,
        radius: 10.0,
        requiresVehicle: true,
      },
      {
        id: 'th_pickup_hq',
        label: 'Visit OPTIMUM THEATRE with FLASH',
        hint: 'Pull up outside Admin Headquarters (0, 14.5) to pick up Flash.',
        x: 0,
        y: 0.4,
        z: 14.5,
        radius: 11.5,
        requiresVehicle: true,
      },
      {
        id: 'th_flash_boards',
        label: 'Visit OPTIMUM THEATRE with FLASH',
        hint: 'Wait while Flash walks out of Admin HQ and boards the passenger seat.',
        x: 0,
        y: 0.4,
        z: 14.5,
        radius: 12.0,
      },
      {
        id: 'th_drive_theatre',
        label: 'Visit OPTIMUM THEATRE with FLASH',
        hint: 'Personally drive Flash along the GPS route to OPTIMUM THEATRE (126, -13.5).',
        x: 126,
        y: 0.3,
        z: -13.5,
        radius: 13.0,
        requiresVehicle: true,
      },
      {
        id: 'th_park_exit',
        label: 'Visit OPTIMUM THEATRE with FLASH',
        hint: 'Park outside OPTIMUM THEATRE and step out of the convertible with Flash.',
        x: 126,
        y: 0.3,
        z: -13.5,
        radius: 11.5,
      },
      {
        id: 'th_walk_inside',
        label: 'Visit OPTIMUM THEATRE with FLASH',
        hint: 'Walk inside OPTIMUM THEATRE through the grand lobby into the Auditorium and sit beside Flash.',
        x: 126,
        y: 0.7,
        z: -46.5,
        radius: 4.0,
      },
      {
        id: 'th_watch_movie',
        label: 'Watch Movie with Flash',
        hint: 'Tap Watch Movie (or press Interact) to play the Optimum presentation on the giant screen.',
        x: 126,
        y: 0.7,
        z: -46.5,
        radius: 10.0,
      },
      {
        id: 'th_reaction',
        label: 'OPTIMUM THEATRE – MISSION COMPLETE',
        hint: 'Flash is sharing his closing thoughts after the presentation.',
        x: 126,
        y: 0.7,
        z: -46.5,
        radius: 10.0,
      },
    ],
  },
  {
    id: 'm3_deram',
    number: 4,
    title: 'DeRAM: Memory Crisis',
    subtitle: 'Overload Investigation & Allocation',
    district: 'deram',
    districtName: 'DeRAM Memory Center',
    accentColor: '#10b981',
    npcName: 'SysOp Mercer',
    npcRole: 'DeRAM Thermal Director',
    npcPos: { x: -86, z: 86, yaw: 2.3 },
    startPos: { x: -84, z: 84 },
    description:
      'The DeRAM Server Facility is experiencing a critical memory overload! Inspect the overheating mainframe, solve the interactive memory allocation puzzle across 4 banks, and vent the thermal cooling valves.',
    mechanicHint: 'Inspect the overloaded core, balance all 4 RAM stations to 40–65%, and vent the valves.',
    introCutscene: {
      id: 'm3_intro',
      title: 'DeRAM Memory Center',
      subtitle: 'Critical Thermal Overload',
      camPos: { x: -92, y: 12, z: 92 },
      camLook: { x: -114, y: 4, z: 114 },
      orbitSpeed: 0.16,
      lines: [
        {
          speaker: 'SysOp Mercer',
          role: 'DeRAM Thermal Director',
          accent: '#10b981',
          text: 'Two of our DeRAM memory banks just spiked past 90% utilization! If we don’t redistribute the buffer pages, the whole wing melts down.',
        },
        {
          speaker: 'SysOp Mercer',
          role: 'DeRAM Thermal Director',
          accent: '#10b981',
          text: 'Head inside the facility, inspect the Central Mainframe to rebalance memory resources, then manually trip our cooling valves!',
        },
      ],
    },
    outroCutscene: {
      id: 'm3_outro',
      title: 'DeRAM Thermal Equilibrium',
      subtitle: 'All Memory Stations Balanced',
      camPos: { x: -100, y: 13, z: 100 },
      camLook: { x: -114, y: 4, z: 114 },
      orbitSpeed: 0.26,
      lines: [
        {
          speaker: 'SysOp Mercer',
          role: 'DeRAM Thermal Director',
          accent: '#10b981',
          text: 'Temperatures are dropping fast and every memory pool is balanced. I’m unlocking the DeRAM Sentinel SUV in your garage!',
        },
      ],
    },
    rewards: {
      xp: 600,
      coins: 260,
      badgeName: 'DeRAM Architect',
      memoryKeys: 1,
      unlockVehicle: 'suv',
    },
    steps: [
      {
        id: 'dr_inspect',
        label: 'Inspect Overheating DeRAM Mainframe',
        hint: 'Approach the Central DeRAM Core and press Activate to open resource allocation.',
        x: -114,
        y: 1.2,
        z: 114,
        radius: 4.8,
        requiresInteract: true,
        triggersPuzzle: 'deram_allocation',
        triggersCutscene: {
          id: 'm3_mid',
          title: 'Memory Balanced — Thermal Surge!',
          subtitle: 'Residual heat must be vented immediately!',
          camPos: { x: -124, y: 10, z: 124 },
          camLook: { x: -114, y: 3, z: 114 },
          lines: [
            {
              speaker: 'SysOp Mercer',
              role: 'DeRAM Thermal Director',
              accent: '#10b981',
              text: 'Great reallocation! Now run to the North-West and South-West capacitor valves and vent them before the 50-second thermal alarm trips!',
            },
          ],
        },
      },
      {
        id: 'dr_v1',
        label: 'Vent Cooling Valve Alpha (North-West)',
        hint: 'Reach Bank 01 and press Activate to vent thermal pressure.',
        x: -144,
        y: 1.2,
        z: 84,
        radius: 4.0,
        requiresInteract: true,
        timerResetSec: 50,
      },
      {
        id: 'dr_v2',
        label: 'Vent Cooling Valve Beta (South-West)',
        hint: 'Reach Bank 02 and press Activate to stabilize coolant flow.',
        x: -144,
        y: 1.2,
        z: 144,
        radius: 4.0,
        requiresInteract: true,
      },
      {
        id: 'dr_restore',
        label: 'Restore Server System at Bank 03',
        hint: 'Press Activate at the East Control Rack to bring DeRAM back online.',
        x: -84,
        y: 1.2,
        z: 144,
        radius: 4.2,
        requiresInteract: true,
      },
    ],
  },
  {
    id: 'm4_derom',
    number: 5,
    title: 'DeROM: The Lost Archive',
    subtitle: 'Vault Breach, Integrity & Escape',
    district: 'derom',
    districtName: 'DeROM Data Archive',
    accentColor: '#a855f7',
    npcName: 'Archivist Lyra',
    npcRole: 'Chief Vault Keeper',
    npcPos: { x: 86, z: 86, yaw: -2.4 },
    startPos: { x: 84, z: 84 },
    description:
      'Break the cryptographic gate lock into the DeROM Vault, dodge sweeping laser scanners, inspect stored archive files to verify genuine immutable records, and escape before the lockdown seals!',
    mechanicHint: 'Crack the vault key, dodge purple lasers, verify authentic files, and escape!',
    introCutscene: {
      id: 'm4_intro',
      title: 'DeROM Immutable Archive',
      subtitle: 'Vault Security Lockdown',
      camPos: { x: 96, y: 12, z: 96 },
      camLook: { x: 122, y: 3, z: 126 },
      orbitSpeed: 0.16,
      lines: [
        {
          speaker: 'Archivist Lyra',
          role: 'Chief Vault Keeper',
          accent: '#a855f7',
          text: 'Tampered decoy files were injected into our read-only vault! Worse, the optical laser grid locked down the entire courtyard.',
        },
        {
          speaker: 'Archivist Lyra',
          role: 'Chief Vault Keeper',
          accent: '#a855f7',
          text: 'Crack the Vault Gate access code, dodge the lasers to reach the inner console, verify the 3 authentic files, and sprint out before the lockdown blast doors shut!',
        },
      ],
    },
    outroCutscene: {
      id: 'm4_outro',
      title: 'Archive Verified & Sealed',
      subtitle: 'Zero Tampered Records Remaining',
      camPos: { x: 88, y: 10, z: 88 },
      camLook: { x: 115, y: 4, z: 115 },
      orbitSpeed: 0.25,
      lines: [
        {
          speaker: 'Archivist Lyra',
          role: 'Chief Vault Keeper',
          accent: '#a855f7',
          text: 'You cleared the vault with seconds to spare! The original read-only archives are safe, and the Vault Edition jacket is yours.',
        },
      ],
    },
    rewards: {
      xp: 700,
      coins: 300,
      badgeName: 'DeROM Guardian',
      memoryKeys: 2,
      unlockOutfit: 'derom_gold',
    },
    steps: [
      {
        id: 'do_gate',
        label: 'Hack DeROM Vault Security Gate',
        hint: 'Approach the Vault Gate Console and press Activate to solve the cryptographic lock.',
        x: 92,
        y: 1.2,
        z: 96,
        radius: 4.2,
        requiresInteract: true,
        triggersPuzzle: 'derom_lock',
      },
      {
        id: 'do_files',
        label: 'Verify Authentic Files in Inner Vault',
        hint: 'Dodge the sweeping purple lasers, reach the Inner Vault Console, and verify file integrity.',
        x: 120,
        y: 1.2,
        z: 116,
        radius: 4.0,
        requiresInteract: true,
        triggersPuzzle: 'derom_files',
        triggersCutscene: {
          id: 'm4_escape_cut',
          title: 'VAULT LOCKDOWN TRIGGERED',
          subtitle: '40 Seconds to Evacuation Perimeter!',
          camPos: { x: 132, y: 12, z: 136 },
          camLook: { x: 94, y: 3, z: 96 },
          lines: [
            {
              speaker: 'Archivist Lyra',
              role: 'Chief Vault Keeper',
              accent: '#a855f7',
              text: 'Extraction verified! The tamper sensors just triggered full vault lockdown—get back to my extraction point outside the courtyard NOW!',
            },
          ],
        },
      },
      {
        id: 'do_escape',
        label: 'Escape DeROM Courtyard to Extraction Point!',
        hint: 'Sprint past the security beams back to Archivist Lyra before the 40s lockdown!',
        x: 84,
        y: 1.2,
        z: 84,
        radius: 4.5,
        timerResetSec: 40,
      },
    ],
  },
  {
    id: 'm5_memory_layer',
    number: 6,
    title: 'Memory Layer: Final Restoration',
    subtitle: 'Citywide Node Sync & Core Finale',
    district: 'memory_layer',
    districtName: 'Memory Layer Central Hub',
    accentColor: '#84cc16',
    npcName: 'Commander Aria',
    npcRole: 'Optimum Network Architect',
    npcPos: { x: 4, z: -86, yaw: 0 },
    startPos: { x: 0, z: -86 },
    description:
      'Uncover the root cause of the citywide split-brain partition, synchronize disconnected relay pylons, solve the multi-stage Memory Layer Matrix, and ignite the Central Optimum Network Core at Optimum HQ!',
    mechanicHint: 'Sync the perimeter relays, solve the 2-stage Core Matrix, and activate Optimum HQ!',
    introCutscene: {
      id: 'm5_intro',
      title: 'Memory Layer Nexus',
      subtitle: 'Citywide Split-Brain Cascade',
      camPos: { x: 18, y: 15, z: -106 },
      camLook: { x: 0, y: 6, z: -130 },
      orbitSpeed: 0.16,
      lines: [
        {
          speaker: 'Commander Aria',
          role: 'Optimum Network Architect',
          accent: '#84cc16',
          text: 'Agent, we finally traced the citywide anomaly: an unsynchronized split-brain partition severed the Memory Layer from Optimum Headquarters!',
        },
        {
          speaker: 'Commander Aria',
          role: 'Optimum Network Architect',
          accent: '#84cc16',
          text: 'Synchronize our West and East Memory Layer Relay Stations, solve the Central Nexus Matrix, then race to Optimum HQ to restore the entire metropolis!',
        },
      ],
    },
    outroCutscene: {
      id: 'm5_outro',
      title: 'Optimum Network Restored',
      subtitle: 'Full City Convergence Complete',
      camPos: { x: 48, y: 42, z: 48 },
      camLook: { x: 0, y: 48, z: 0 },
      orbitSpeed: 0.35,
      lines: [
        {
          speaker: 'Commander Aria',
          role: 'Optimum Network Architect',
          accent: '#38bdf8',
          text: 'Every subsystem—RLNC, mump2p, DeRAM, DeROM, and the Memory Layer—is operating in perfect harmony. Optimum City is fully alive!',
        },
      ],
    },
    rewards: {
      xp: 1500,
      coins: 750,
      badgeName: 'Optimum Prime',
      memoryKeys: 5,
      unlockVehicle: 'hyper',
      unlockOutfit: 'memory_apex',
    },
    steps: [
      {
        id: 'ml_west',
        label: 'Synchronize West Memory Relay Station',
        hint: 'Activate the West Pylon to re-establish RLNC/DeRAM bridging.',
        x: -34,
        y: 1.2,
        z: -130,
        radius: 4.2,
        requiresInteract: true,
      },
      {
        id: 'ml_east',
        label: 'Synchronize East Memory Relay Station',
        hint: 'Activate the East Pylon to re-establish mump2p/DeROM bridging.',
        x: 34,
        y: 1.2,
        z: -130,
        radius: 4.2,
        requiresInteract: true,
      },
      {
        id: 'ml_matrix',
        label: 'Solve Multi-Stage Core Matrix at Nexus',
        hint: 'Interact with the glowing green Memory Layer Orb to route the 3x3 Core Matrix!',
        x: 0,
        y: 1.2,
        z: -130,
        radius: 8.2,
        requiresInteract: true,
        triggersPuzzle: 'memory_matrix',
        triggersCutscene: {
          id: 'm5_mid',
          title: 'Root Cause Neutralized!',
          subtitle: 'Final Uplink Ready at Optimum Headquarters',
          camPos: { x: 0, y: 26, z: -60 },
          camLook: { x: 0, y: 40, z: 0 },
          lines: [
            {
              speaker: 'Commander Aria',
              role: 'Optimum Network Architect',
              accent: '#84cc16',
              text: 'Partition healed! Now get to Optimum Headquarters Plaza in the center of the city and activate the Central Optimum Network Core within 60 seconds!',
            },
          ],
        },
      },
      {
        id: 'ml_hq_core',
        label: 'Restore Central Optimum Network Core at HQ!',
        hint: 'Race south to Optimum Headquarters Plaza and press Activate at the Main Core!',
        x: 0,
        y: 1.2,
        z: 24,
        radius: 5.0,
        requiresInteract: true,
        timerResetSec: 60,
      },
    ],
  },
];

export interface CollectibleSpec {
  id: string;
  kind: 'coin' | 'key';
  x: number;
  y: number;
  z: number;
  value: number;
}

export const WORLD_COLLECTIBLES: CollectibleSpec[] = [
  { id: 'c_hq_1', kind: 'coin', x: 16, y: 1.2, z: 0, value: 35 },
  { id: 'c_hq_2', kind: 'coin', x: -16, y: 1.2, z: 0, value: 35 },
  { id: 'c_hq_3', kind: 'key', x: 0, y: 1.2, z: -32, value: 1 },
  { id: 'c_rlnc_1', kind: 'coin', x: -64, y: 1.2, z: -64, value: 40 },
  { id: 'c_rlnc_2', kind: 'key', x: -158, y: 1.2, z: -158, value: 1 },
  { id: 'c_rlnc_3', kind: 'coin', x: -120, y: 1.2, z: -42, value: 40 },
  { id: 'c_mp_1', kind: 'coin', x: 64, y: 1.2, z: -64, value: 40 },
  { id: 'c_mp_2', kind: 'coin', x: 158, y: 1.2, z: -115, value: 50 },
  { id: 'c_mp_3', kind: 'key', x: 120, y: 1.2, z: -168, value: 1 },
  { id: 'c_dr_1', kind: 'coin', x: -64, y: 1.2, z: 64, value: 40 },
  { id: 'c_dr_2', kind: 'coin', x: -158, y: 1.2, z: 115, value: 50 },
  { id: 'c_dr_3', kind: 'key', x: -42, y: 1.2, z: 158, value: 1 },
  { id: 'c_do_1', kind: 'coin', x: 64, y: 1.2, z: 64, value: 40 },
  { id: 'c_do_2', kind: 'coin', x: 158, y: 1.2, z: 95, value: 50 },
  { id: 'c_do_3', kind: 'key', x: 158, y: 1.2, z: 158, value: 1 },
  { id: 'c_ml_1', kind: 'coin', x: 0, y: 1.2, z: -182, value: 60 },
  { id: 'c_ml_2', kind: 'coin', x: -50, y: 1.2, z: -130, value: 45 },
  { id: 'c_ml_3', kind: 'coin', x: 50, y: 1.2, z: -130, value: 45 },
];

export const DEFAULT_PROGRESS: PlayerProgress = {
  xp: 0,
  level: 1,
  coins: 120,
  memoryKeys: 0,
  completedMissions: [],
  unlockedMissions: ['m1_rlnc'],
  badges: [],
  unlockedVehicles: ['convertible', 'coupe', 'bike'],
  equippedVehicle: 'convertible',
  unlockedOutfits: ['classic'],
  equippedOutfit: 'classic',
  collectedItemIds: [],
  finalCinematicSeen: false,
  vehicleCustomizations: {},
  clubVipClaimed: false,
  academyProgress: {
    completedChapters: [],
    practicalCompleted: [],
    quizScores: {},
    academyXp: 0,
    academyBadges: [],
    certificateUnlocked: false,
  },
};

export function computeUnlockedMissions(
  completedMissions: MissionId[],
  existingUnlocked: MissionId[] = []
): MissionId[] {
  const unlocked = new Set<MissionId>();
  if (MISSIONS.length > 0) {
    unlocked.add(MISSIONS[0].id);
  }
  for (const id of existingUnlocked) {
    if (MISSIONS.some((m) => m.id === id)) {
      unlocked.add(id);
    }
  }
  for (let i = 0; i < MISSIONS.length; i++) {
    const m = MISSIONS[i];
    if (completedMissions.includes(m.id)) {
      unlocked.add(m.id);
      if (i + 1 < MISSIONS.length) {
        unlocked.add(MISSIONS[i + 1].id);
      }
    }
  }
  return MISSIONS.map((m) => m.id).filter((id) => unlocked.has(id));
}

export function isMissionUnlocked(
  missionId: MissionId,
  progress: PlayerProgress
): boolean {
  const unlocked = computeUnlockedMissions(
    progress.completedMissions,
    progress.unlockedMissions
  );
  return unlocked.includes(missionId);
}

export function getMissionUnlockRequirement(missionId: MissionId): string | null {
  const idx = MISSIONS.findIndex((m) => m.id === missionId);
  if (idx <= 0) return null;
  const prev = MISSIONS[idx - 1];
  return `Complete Level 0${prev.number}: ${prev.title}`;
}

export function getXpForLevel(level: number): number {
  return level * 350;
}

export function computeLevelFromXp(xp: number): { level: number; currentXp: number; nextXp: number } {
  let remaining = xp;
  let level = 1;
  while (remaining >= getXpForLevel(level)) {
    remaining -= getXpForLevel(level);
    level += 1;
  }
  return {
    level,
    currentXp: remaining,
    nextXp: getXpForLevel(level),
  };
}

export interface ReputationRankSpec {
  rank: number;
  title: string;
  minLevel: number;
  minXp: number;
  color: string;
  perk: string;
}

export const REPUTATION_RANKS: ReputationRankSpec[] = [
  {
    rank: 1,
    title: 'Metropolis Initiate',
    minLevel: 1,
    minXp: 0,
    color: '#94a3b8',
    perk: 'Standard City & Nightclub Dance Floor Access',
  },
  {
    rank: 2,
    title: 'RLNC Specialist',
    minLevel: 2,
    minXp: 350,
    color: '#22d3ee',
    perk: 'Unlocks Optimum Nightclub VIP Lounge + Welcome Bonus',
  },
  {
    rank: 3,
    title: 'mump2p Envoy',
    minLevel: 3,
    minXp: 1050,
    color: '#c084fc',
    perk: 'Unlocks VIP Pulse Club Jacket & Elite Nightlife Status',
  },
  {
    rank: 4,
    title: 'Optimum Architect',
    minLevel: 4,
    minXp: 2100,
    color: '#f59e0b',
    perk: 'Unlocks High-Tier Custom Garage Prestige',
  },
  {
    rank: 5,
    title: 'Metropolis Legend',
    minLevel: 5,
    minXp: 3500,
    color: '#84cc16',
    perk: 'Supreme Optimum City Reputation Mastery',
  },
];

export function computeReputationInfo(xp: number): {
  rank: ReputationRankSpec;
  nextRank: ReputationRankSpec | null;
  levelInfo: { level: number; currentXp: number; nextXp: number };
} {
  const levelInfo = computeLevelFromXp(xp);
  let active = REPUTATION_RANKS[0];
  for (const r of REPUTATION_RANKS) {
    if (levelInfo.level >= r.minLevel) {
      active = r;
    }
  }
  const nextRank = REPUTATION_RANKS.find((r) => r.rank === active.rank + 1) ?? null;
  return { rank: active, nextRank, levelInfo };
}
