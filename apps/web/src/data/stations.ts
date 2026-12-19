export interface StationDirEntry {
  code: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  platforms: number;
}

export const STATION_DIRECTORY: StationDirEntry[] = [
  { code: 'SC', name: 'Secunderabad Jn', city: 'Hyderabad', state: 'Telangana', lat: 17.4344, lng: 78.5013, platforms: 10 },
  { code: 'HYB', name: 'Hyderabad Deccan', city: 'Hyderabad', state: 'Telangana', lat: 17.3917, lng: 78.4673, platforms: 6 },
  { code: 'BZA', name: 'Vijayawada Jn', city: 'Vijayawada', state: 'Andhra Pradesh', lat: 16.5193, lng: 80.6198, platforms: 10 },
  { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707, platforms: 12 },
  { code: 'MS', name: 'Chennai Egmore', city: 'Chennai', state: 'Tamil Nadu', lat: 13.0785, lng: 80.2612, platforms: 11 },
  { code: 'WL', name: 'Warangal', city: 'Warangal', state: 'Telangana', lat: 17.9689, lng: 79.5941, platforms: 3 },
  { code: 'KMT', name: 'Khammam', city: 'Khammam', state: 'Telangana', lat: 17.2473, lng: 80.1514, platforms: 3 },
  { code: 'NLR', name: 'Nellore', city: 'Nellore', state: 'Andhra Pradesh', lat: 14.4426, lng: 79.9865, platforms: 4 },
  { code: 'GDR', name: 'Gudur Jn', city: 'Gudur', state: 'Andhra Pradesh', lat: 14.1494, lng: 79.8505, platforms: 5 },
  { code: 'OGL', name: 'Ongole', city: 'Ongole', state: 'Andhra Pradesh', lat: 15.5057, lng: 80.0499, platforms: 3 },
  { code: 'TPTY', name: 'Tirupati', city: 'Tirupati', state: 'Andhra Pradesh', lat: 13.6288, lng: 79.4192, platforms: 6 },
  { code: 'VSKP', name: 'Visakhapatnam', city: 'Visakhapatnam', state: 'Andhra Pradesh', lat: 17.7215, lng: 83.2896, platforms: 8 },
  { code: 'RJY', name: 'Rajahmundry', city: 'Rajahmundry', state: 'Andhra Pradesh', lat: 16.9891, lng: 81.784, platforms: 3 },
  { code: 'SBC', name: 'KSR Bengaluru', city: 'Bengaluru', state: 'Karnataka', lat: 12.9781, lng: 77.5696, platforms: 10 },
  { code: 'PUNE', name: 'Pune Jn', city: 'Pune', state: 'Maharashtra', lat: 18.5289, lng: 73.8744, platforms: 6 },
  { code: 'NGP', name: 'Nagpur Jn', city: 'Nagpur', state: 'Maharashtra', lat: 21.152, lng: 79.0882, platforms: 8 },
  { code: 'HWH', name: 'Howrah Jn', city: 'Kolkata', state: 'West Bengal', lat: 22.5839, lng: 88.3426, platforms: 23 },
  { code: 'NDLS', name: 'New Delhi', city: 'Delhi', state: 'Delhi', lat: 28.6429, lng: 77.2191, platforms: 16 },
];

export interface StationFacility {
  id: string;
  name: string;
  category: 'Food' | 'Water' | 'Waiting Room' | 'Lift / Ramp' | 'Help Desk';
  platform: string;
  note: string;
  pos: [number, number];
}

export const BZA_FACILITIES: StationFacility[] = [
  { id: 'f1', name: 'IRCTC Food Court', category: 'Food', platform: 'PF 1', note: 'Open 24h near main entrance.', pos: [16.5196, 80.6194] },
  { id: 'f2', name: 'RO Drinking Water', category: 'Water', platform: 'PF 1, 4, 6', note: 'Free chilled water booths mid-platform.', pos: [16.5193, 80.6201] },
  { id: 'f3', name: 'AC Waiting Hall', category: 'Waiting Room', platform: 'PF 1', note: 'Seating, charging points & restrooms.', pos: [16.519, 80.6195] },
  { id: 'f4', name: 'Central Lift & Ramp', category: 'Lift / Ramp', platform: 'PF 1–10', note: 'Step-free FOB elevator access.', pos: [16.5195, 80.6204] },
  { id: 'f5', name: 'May I Help You Desk', category: 'Help Desk', platform: 'PF 1 & PF 4', note: 'Confirm connecting train platform.', pos: [16.5192, 80.619] },
];

export const ALTERNATE_FALLBACKS = [
  {
    id: 'alt-gdr',
    type: 'Via alternate station',
    title: 'Connect via Gudur Jn (GDR)',
    detail: 'Board S-108 to GDR (20:30), then MEMU/SF to Chennai Central (01:20). SIMULATED info.',
    duration: '6h 25m',
  },
  {
    id: 'alt-bus',
    type: 'Bus fallback',
    title: 'APSRTC / Private AC Sleeper',
    detail: 'Frequent overnight buses from Vijayawada PNBS → Chennai Koyambedu every 30 min. SIMULATED info.',
    duration: '~8h 30m',
  },
  {
    id: 'alt-fly',
    type: 'Flight fallback',
    title: 'VGA → MAA Direct Flight',
    detail: 'Last evening regional flight departs Vijayawada Airport (~20 km east). Check airline live fares.',
    duration: '1h 15m flight',
  },
];
