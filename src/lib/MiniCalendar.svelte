<script lang="ts">
 import {ChevronLeft,ChevronRight} from 'lucide-svelte';
 import {tick} from 'svelte';
 import {localDate,validCalendarDay} from './calendar';
 let {day,disabled=false,onSelect}:{day:string;disabled?:boolean;onSelect:(day:string)=>void}=$props();
 const today=localDate(new Date());
 let month=$state(day.slice(0,7)),focusDay=$state(day),root=$state<HTMLElement>();
 $effect(()=>{if(validCalendarDay(day)){month=day.slice(0,7);focusDay=day;}});
 const first=$derived(new Date(month+'-01T12:00:00'));
 const title=$derived(first.toLocaleDateString([],{month:'long',year:'numeric'}));
 const cells=$derived.by(()=>{const start=new Date(first);start.setDate(1-start.getDay());return Array.from({length:42},(_,i)=>{const date=new Date(start);date.setDate(start.getDate()+i);return {key:localDate(date),number:date.getDate(),label:date.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric',year:'numeric'})};});});
 function moveMonth(step:number){const date=new Date(first);date.setMonth(date.getMonth()+step);if(date.getFullYear()<1||date.getFullYear()>9999)return;month=localDate(date).slice(0,7);focusDay=month+'-01';}
 async function keydown(event:KeyboardEvent,key:string){const date=new Date(key+'T12:00:00');if(event.key==='ArrowLeft')date.setDate(date.getDate()-1);else if(event.key==='ArrowRight')date.setDate(date.getDate()+1);else if(event.key==='ArrowUp')date.setDate(date.getDate()-7);else if(event.key==='ArrowDown')date.setDate(date.getDate()+7);else if(event.key==='Home')date.setDate(date.getDate()-date.getDay());else if(event.key==='End')date.setDate(date.getDate()+6-date.getDay());else return;event.preventDefault();focusDay=localDate(date);month=focusDay.slice(0,7);await tick();root?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();}
</script>
<section class="mini-calendar" aria-label="Date navigator" bind:this={root}>
 <header><strong aria-live="polite">{title}</strong><div><button aria-label="Previous month in date navigator" onclick={()=>moveMonth(-1)}><ChevronLeft size={16}/></button><button aria-label="Next month in date navigator" onclick={()=>moveMonth(1)}><ChevronRight size={16}/></button></div></header>
 <div class="weekdays" aria-hidden="true">{#each ['Su','Mo','Tu','We','Th','Fr','Sa'] as name}<span>{name}</span>{/each}</div>
 <div class="dates">{#each cells as cell(cell.key)}<button data-day={cell.key} aria-label={cell.label} aria-pressed={cell.key===day} aria-current={cell.key===today?'date':undefined} class:outside={!cell.key.startsWith(month)} class:today={cell.key===today} class:selected={cell.key===day} tabindex={cell.key===focusDay?0:-1} {disabled} onclick={()=>onSelect(cell.key)} onkeydown={event=>void keydown(event,cell.key)}>{cell.number}</button>{/each}</div>
 {#if month!==today.slice(0,7)}<button class="current-month" onclick={()=>{month=today.slice(0,7);focusDay=today;}}>Show current month</button>{/if}
 <p>{disabled?'Browse dates here. Return to My view to change the agenda date.':'Select a day to start your agenda there.'}</p>
</section>
<style>
.mini-calendar{border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--surface-panel);min-width:0}header{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:12px}header strong{font-size:12px;line-height:1.5}header>div{display:flex;gap:2px}button{font:inherit;color:var(--text-primary);background:transparent;border:1px solid transparent;border-radius:7px;cursor:pointer}header button{display:grid;place-items:center;padding:5px}.weekdays,.dates{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}.weekdays{margin-bottom:6px;font-size:10px;color:var(--text-secondary);text-align:center}.dates button{min-width:0;aspect-ratio:1;padding:0;font-size:12px}.dates button.outside{color:var(--text-secondary);opacity:.55}.dates button.today{border-color:var(--accent-border);font-weight:700}.dates button.selected{color:var(--text-on-accent);background:var(--accent);opacity:1}.dates button:disabled{cursor:default;opacity:.55}button:hover:not(:disabled){background:var(--accent-soft);border-color:var(--accent-border)}.dates button.selected:hover:not(:disabled){background:var(--accent)}button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}p{font-size:10px;color:var(--text-secondary);line-height:1.6;margin:10px 0 0}.current-month{color:var(--accent);font-size:10px;margin-top:8px;padding:5px 0}
</style>
