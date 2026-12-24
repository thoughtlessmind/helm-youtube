import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';

// Opened in a tab: Setup has its own full page, the rest keep the popup's size, centred.
if (!location.hash) document.documentElement.classList.add('intro');
else document.documentElement.classList.add(location.hash === '#setup' ? 'setup' : 'tab');

export default mount(App, { target: document.getElementById('app')! });
