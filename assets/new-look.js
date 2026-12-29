// Desktop-only preview of the realistic look, stored apart from story saves and
// from the picture-quality preference so either can be reset on its own.
export const LOOK_STORAGE='mapleStreetLookV1';
export function restoreLook(saved,mobile=false){
 return {newLook:!mobile&&saved?.newLook===true,performance:!mobile&&saved?.performance===true};
}
