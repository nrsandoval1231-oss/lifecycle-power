// Visual style. "studio" (default) is a bright white toy-brick diorama:
// studded baseplates, matte white plastic modules, soft studio light.
// "site" is the original stylised West Texas landscape. Choose with ?look=site.
const q = new URLSearchParams(location.search).get('look');
export const LOOK = q === 'site' ? 'site' : 'studio';
export const STUDIO = LOOK === 'studio';

// Studio palette
export const ST = {
  floor: '#eef0f4',
  plate: '#e8ebf0',
  plateAlt: '#e6e8ec',
  tile: '#dfe2e7',
  stud: '#f8f9fb',
  road: '#c9ccd3',
  skyTop: '#bfcbe2',
  skyMid: '#dfe4ee',
  horizon: '#f4f3f6',
  tree: '#2f7d47',
  treeAlt: '#3d9154',
};

document.documentElement.classList.add('look-' + LOOK);
