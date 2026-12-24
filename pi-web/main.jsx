import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {installActionSelectionGuard} from './control-selection.mjs';

installActionSelectionGuard(document);

function mount(){
  createRoot(document.getElementById('app')).render(<App/>);
}

const style=document.getElementById('clipi-app-style');
if(style&&style.media==='print'&&document.getElementById('clipi-startup')){
  style.addEventListener('load',mount,{once:true});
}else{
  mount();
}
