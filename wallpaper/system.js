'use strict';

// Distances and sizes in the illustration are independent of the physical data.
// The orbital radii, object radii and starting angles are in view units and radians.
const bodies = [
  {name:'Sun', map:'sun', type:'G-type star', orbit:0, size:83, phase:0, tilt:7, spin:175, color:'#ffd282',
   facts:[['Diameter','1.39 million km'],['Surface','5,500 °C'],['Age','4.6 billion years']]},
  {name:'Mercury', map:'mercury', type:'Rocky planet', orbit:173, size:13, phase:3.88, tilt:0, spin:180, color:'#d9c9b9',
   facts:[['Diameter','4,879 km'],['Year','88 days'],['Mean solar distance','57.9 million km']]},
  {name:'Venus', map:'venus_atmosphere', type:'Rocky planet', orbit:245, size:22, phase:.83, tilt:3, spin:-200, color:'#ffce88',
   facts:[['Diameter','12,104 km'],['Year','224.7 days'],['Mean solar distance','108.2 million km']]},
  {name:'Earth', map:'earth_daymap', type:'Rocky planet', orbit:322, size:26, phase:5.82, tilt:23.4, spin:112, color:'#82c7ff',
   facts:[['Diameter','12,756 km'],['Year','365.2 days'],['Mean solar distance','149.6 million km']]},
  {name:'Mars', map:'mars', type:'Rocky planet', orbit:403, size:18, phase:2.33, tilt:25, spin:120, color:'#ffae86',
   facts:[['Diameter','6,792 km'],['Year','687 days'],['Mean solar distance','228 million km']]},
  {name:'Jupiter', map:'jupiter', type:'Gas giant', orbit:551, size:66, phase:.80, tilt:3, spin:86, color:'#ffd5ab',
   facts:[['Diameter','142,984 km'],['Year','11.86 years'],['Mean solar distance','778.5 million km']]},
  {name:'Saturn', map:'saturn', type:'Gas giant', orbit:681, size:54, phase:3.92, tilt:26.7, spin:90, color:'#ffe3ae',
   facts:[['Diameter','120,536 km'],['Year','29.4 years'],['Mean solar distance','1.43 billion km']]},
  {name:'Uranus', map:'uranus', type:'Ice giant', orbit:790, size:36, phase:2.77, tilt:97.8, spin:123, color:'#9ee9f0',
   facts:[['Diameter','51,118 km'],['Year','84.0 years'],['Mean solar distance','2.87 billion km']]},
  {name:'Neptune', map:'neptune', type:'Ice giant', orbit:875, size:35, phase:5.87, tilt:28, spin:118, color:'#94b1ff',
   facts:[['Diameter','49,528 km'],['Year','164.8 years'],['Mean solar distance','4.52 billion km']]}
];

const TAU = Math.PI * 2;
const rad = Math.PI / 180;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

// NASA/JPL Solar System Dynamics, Table 1, J2000 elements and rates per century.
// Each pair holds eccentricity, inclination, mean longitude, perihelion and node.
// Only orbital direction is used. Each planet is plotted on its own display orbit.
const elements = [
  null,
  [[.20563593,7.00497902,252.25032350,77.45779628,48.33076593],
   [.00001906,-.00594749,149472.67411175,.16047689,-.12534081]],
  [[.00677672,3.39467605,181.97909950,131.60246718,76.67984255],
   [-.00004107,-.00078890,58517.81538729,.00268329,-.27769418]],
  [[.01671123,-.00001531,100.46457166,102.93768193,0],
   [-.00004392,-.01294668,35999.37244981,.32327364,0]],
  [[.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891],
   [.00007882,-.00813131,19140.30268499,.44441088,-.29257343]],
  [[.04838624,1.30439695,34.39644051,14.72847983,100.47390909],
   [-.00013253,-.00183714,3034.74612775,.21252668,.20469106]],
  [[.05386179,2.48599187,49.95424423,92.59887831,113.66242448],
   [-.00050991,.00193609,1222.49362201,-.41897216,-.28867794]],
  [[.04725744,.77263783,313.23810451,170.95427630,74.01692503],
   [-.00004397,-.00242939,428.48202785,.40805281,.04240589]],
  [[.00859048,1.77004347,-55.12002969,44.96476227,131.78422574],
   [.00005105,.00035372,218.45945325,-.32241464,-.00508664]]
];

function currentDirection(index, date) {
  const centuries = (date - Date.UTC(2000,0,1,12)) / 3155760000000;
  const [base, rates] = elements[index];
  const [ecc, inc, mean, peri, node] = base.map((value, i) => value + rates[i] * centuries);
  const anomaly = ((mean - peri) % 360) * rad;
  let E = anomaly;
  for (let i=0; i<6; i++) {
    E -= (E - ecc * Math.sin(E) - anomaly) / (1 - ecc * Math.cos(E));
  }
  const theta = Math.atan2(Math.sqrt(1 - ecc*ecc) * Math.sin(E), Math.cos(E) - ecc);
  const argument = theta + (peri - node) * rad;
  const longitude = node * rad + Math.atan2(Math.sin(argument) * Math.cos(inc * rad), Math.cos(argument));
  return -longitude;
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function loadMaps() {
  return Promise.all(Object.entries(window.solarTextures).map(async ([name, url]) => {
    const img = new Image();
    await new Promise((resolve,reject)=>{
      img.onload = resolve;
      img.onerror = () => reject(new Error('Could not load '+name));
      img.src = url;
    });
    return [name, img];
  })).then(pairs => {
    delete window.solarTextures;
    return Object.fromEntries(pairs);
  });
}
