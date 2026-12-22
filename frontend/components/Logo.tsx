'use client';
import {useId} from 'react';
// Official Tripura Index artwork (recreated as scalable SVG from the supplied logo):
// gradient "TI" monogram with the Tripura state outline overlapping the centre.
// The lockup intentionally EXCLUDES the "tripuraindex.in" line from the artwork bottom.
const MAP_PATH="M149.5,133.9 L154.9,146.0 L154.0,154.2 L145.8,161.8 L132.1,164.0 L128.9,160.6 L125.5,142.1 L120.4,134.4 L107.6,132.8 L101.5,111.9 L92.4,101.1 L92.0,86.3 L98.7,87.3 L100.7,77.5 L98.0,72.6 L105.7,60.8 L112.7,60.4 L121.9,54.3 L137.2,50.2 L139.7,41.9 L149.2,46.3 L148.3,36.0 L159.1,42.2 L165.2,49.6 L167.0,34.3 L165.1,26.7 L169.7,22.3 L179.2,22.8 L185.8,18.0 L187.4,8.0 L192.9,9.6 L197.3,24.6 L193.4,31.9 L200.6,36.0 L204.0,42.2 L202.3,55.3 L203.4,69.2 L197.0,79.2 L197.7,87.9 L189.3,89.8 L183.9,87.3 L178.2,96.2 L166.5,91.6 L170.0,112.5 L167.0,117.8 L159.7,115.9 L153.8,109.0 L157.0,123.5 L149.5,133.9 Z";
export function LogoMark({height=42,light=false,className=''}:{height?:number,light?:boolean,className?:string}){
 const gid=useId().replace(/[^a-zA-Z0-9]/g,'');
 const mapGradientId = `${gid}-map`;
 const mapPathId = `${gid}-outline`;
 const cutoutId = `${gid}-cutout`;
 return <svg width={height*230/170} height={height} viewBox="0 0 230 170" role="img" aria-label="Tripura Index logo" className={className} fill="none">
  <defs>
    <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor={light ? '#FFFFFF' : '#16266B'}/>
      <stop offset="45%" stopColor={light ? '#B8EEE7' : '#0E4A5A'}/>
      <stop offset="100%" stopColor={light ? '#65CEC0' : '#1E8E86'}/>
    </linearGradient>
    <linearGradient id={mapGradientId} x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#FF9933" />
      <stop offset="33.33%" stopColor="#FF9933" />
      <stop offset="33.33%" stopColor="#FFFFFF" />
      <stop offset="66.67%" stopColor="#FFFFFF" />
      <stop offset="66.67%" stopColor="#138808" />
      <stop offset="100%" stopColor="#138808" />
    </linearGradient>
    <path id={mapPathId} d={MAP_PATH} />
    <mask id={cutoutId} maskUnits="userSpaceOnUse" x="0" y="0" width="230" height="170">
      <rect width="230" height="170" fill="white" />
      <use href={`#${mapPathId}`} fill="black" stroke="black" strokeWidth="8" strokeLinejoin="round" />
    </mask>
  </defs>
  <g mask={`url(#${cutoutId})`} stroke={`url(#${gid})`} strokeWidth="6" strokeLinejoin="round">
    <path d="M14 16 H148 L148 42 C148 60 136 70 118 70 H84 V154 H50 V70 H14 Z" />
    <path d="M176 16 H214 V154 H176 V128 H190 V42 H176 Z" />
  </g>
  {/* A thin keyline keeps the white band visible on a light background. */}
  <g strokeLinejoin="round" strokeLinecap="round">
    <use href={`#${mapPathId}`} stroke={light ? 'none' : '#64748B'} strokeWidth="8" />
    <use href={`#${mapPathId}`} stroke={`url(#${mapGradientId})`} strokeWidth="4.5" />
  </g>
 </svg>
}
export default function Logo({size=42,light=false}:{size?:number,light?:boolean}){
 return <LogoMark height={size} light={light}/>;
}
export function LogoLockup({height=110,light=false,align='center'}:{height?:number,light?:boolean,align?:'center'|'start'}){
 return <span className={`inline-flex flex-col gap-2 ${align==='center'?'items-center text-center':'items-start text-left'}`}>
  <LogoMark height={height*0.62} light={light}/>
  <span style={{color:light?'#FFFFFF':'#0B1F2A'}} className="font-display font-semibold tracking-[0.22em] leading-none" >TRIPURA INDEX</span>
 </span>
}
