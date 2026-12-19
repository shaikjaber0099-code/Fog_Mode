export interface GeoMapMarker {
  pos: [number, number];
  label: string;
  pulse?: boolean;
  pulseColor?: string;
}

export interface GeoMapProps {
  route?: Array<[number, number]>;
  upcomingRoute?: Array<[number, number]>;
  markers?: GeoMapMarker[];
  trainPos?: [number, number] | null;
  theme?: 'light' | 'dark';
  base?: 'streets' | 'satellite';
  railway?: boolean;
  routeColor?: string;
  height?: number | string;
  recenterTick?: number;
}

export default function GeoMap(props: GeoMapProps): JSX.Element;
