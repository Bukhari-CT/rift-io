// Map catalog: the single place to register a map. Paths are relative to the site base (public/).
export type MapId = 'metro' | 'station' | 'dust';
export interface MapDefinition { id: MapId; model: string; layout: string; name: string; a: string; b: string; number: string; routes: string; desc: string }

export const MAPS={
 metro:{id:'metro',model:'maps/metro/arena.glb',layout:'maps/metro/arena.json',name:'Metro District',a:'METRO',b:'DISTRICT',number:'03',routes:'MAIN STREET · SHOP ROW · COURTYARD',desc:'An outdoor neighborhood block with shopfronts, apartment courtyards and parked vehicles.'},
 station:{id:'station',model:'maps/station/arena.glb',layout:'maps/station/arena.json',name:'RIFT Station',a:'RIFT',b:'STATION',number:'02',routes:'REACTOR · OBSERVATION · GANTRY',desc:'A research station with three connected routes.'},
 dust:{id:'dust',model:'maps/dust/arena.glb',layout:'maps/dust/arena.json',name:'Dust Sector',a:'DUST',b:'SECTOR',number:'01',routes:'ARCHIVE · YARD · RELAY HOUSE',desc:'The preserved desert arena from the previous playtest.'}
} as const satisfies Record<MapId, MapDefinition>;
/** Fallback is Station to match the previous behavior for unknown values. */
export const mapById = (id: string): MapDefinition => (id === 'metro' || id === 'dust' || id === 'station' ? MAPS[id] : MAPS.station);
