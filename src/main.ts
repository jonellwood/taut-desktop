import { mount } from 'svelte';
import App from './App.svelte';
import ReminderCards from './lib/ReminderCards.svelte';
import './style.css';
import './appearance.css';
import './phone.css';
async function start(){
if(import.meta.env.VITE_TAUT_DEMO==='true'){
 const {installDemo}=await import('./demo/install');
 await import('./demo/demo.css');
 installDemo();
}
const reminderSurface=new URLSearchParams(location.search).get('surface')==='reminders';
if(reminderSurface)document.body.classList.add('reminder-surface');
mount(reminderSurface?ReminderCards:App, { target: document.getElementById('app')! });

}
void start();
