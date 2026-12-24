import { clamp } from './motion.ts'
export type Mode='auto'|'desktop'|'mobile'
export type Quality='low'|'medium'|'high'
export type Graphics='auto'|Quality
export type Positions=Record<string,[number,number]>
export function mobileDefaults(){
  return {size:100,opacity:78,stick:100,sensitivity:100,left:false,positions:{} as Positions}
}
export type MobileOptions=ReturnType<typeof mobileDefaults>
export function mobileOptions(raw?:Partial<MobileOptions>){
  const m=mobileDefaults()
  if(!raw)return m
  for(const k of ['size','opacity','stick','sensitivity'] as const){
    if(Number.isFinite(raw[k]))m[k]=clamp(raw[k]!,k==='size'||k==='stick'?75:30,k==='opacity'?100:k==='sensitivity'?250:125)
  }
  m.left=raw.left===true
  for(const [k,v] of Object.entries(raw.positions??{})){
    if(Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))m.positions[k]=[clamp(v[0]),clamp(v[1])]
  }
  return m
}
export function movement(dx:number,dy:number,radius:number){
  const d=Math.hypot(dx,dy)
  if(!radius||d<=radius*.14)return {x:0,z:0}
  const strength=clamp((d/radius-.14)/.86)
  return {x:dx/d*strength,z:-dy/d*strength}
}
export function touchDevice(){
  return navigator.maxTouchPoints>0||window.matchMedia?.('(any-pointer: coarse)').matches===true
}
export function selection(name:string,label:string,values:string[],value:string){
  return '<label>'+label+'<select name="'+name+'">'+values.map(v=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+
    (v==='auto'?'Automatic':v[0].toUpperCase()+v.slice(1))+'</option>').join('')+'</select></label>'
}
export function touchMenu(m:MobileOptions){
  const slider=(k:'size'|'opacity'|'stick'|'sensitivity',label:string,min:number,max:number)=>
    '<label>'+label+'<output id="mobile-'+k+'val">'+m[k]+'%</output><input name="mobile-'+k+'" type="range" min="'+min+'" max="'+max+'" step="5" value="'+m[k]+'"></label>'
  return '<div class="prefs">'+slider('size','Button size',75,125)+slider('opacity','Button opacity',30,100)+
    slider('stick','Joystick size',75,125)+slider('sensitivity','Camera sensitivity',30,250)+
    '<label>Left-handed layout<input name="mobile-left" type="checkbox" '+(m.left?'checked':'')+'></label></div>'+
    '<nav><button class="choice" data-action="arrange">Arrange controls</button><button class="choice" data-action="reset-mobile">Reset to defaults</button></nav>'
}
