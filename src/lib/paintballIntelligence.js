export const AUDIENCES = [
  { value: 'paintball_volwassenen', label: 'Paintball volwassenen' },
  { value: 'paintball_kinderen', label: 'Paintball kinderen' },
];
export const DEFAULT_INTELLIGENCE = {paintballs_per_box:2000,adult_starting_air_shots:400,child_starting_air_shots:400,fill_station_extra_shots:8000,adult_recommended_paintballs:400,child_recommended_paintballs:300};
export function settingsToMap(rows=[]){return {...DEFAULT_INTELLIGENCE,...Object.fromEntries(rows.map(r=>[r.key,Number(r.value)]))};}
export function calculatePaintballAdvice({audience,players=0,boxes=0,fillStations=0,settings={}}){
 const s={...DEFAULT_INTELLIGENCE,...settings}; const child=audience==='paintball_kinderen';
 const perPlayer=s[child?'child_recommended_paintballs':'adult_recommended_paintballs']; const startingAir=s[child?'child_starting_air_shots':'adult_starting_air_shots'];
 const perBox=s.paintballs_per_box, stationCapacity=s.fill_station_extra_shots; const recommendedPaintballs=Math.max(0,players)*perPlayer; const recommendedBoxes=players>0?Math.ceil(recommendedPaintballs/perBox):0;
 const selectedPaintballs=Math.max(0,boxes)*perBox; const availableAir=Math.max(0,players)*startingAir+Math.max(0,fillStations)*stationCapacity; const shortage=Math.max(0,selectedPaintballs-availableAir);
 return {perPlayer,perBox,recommendedPaintballs,recommendedBoxes,selectedPaintballs,availableAir,shortage,extraStationsNeeded:shortage?Math.ceil(shortage/stationCapacity):0,hasEnoughAir:shortage===0};
}
