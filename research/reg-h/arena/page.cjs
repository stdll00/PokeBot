'use strict';
// Loads the built site in docs/ the way a browser does, for tests: the bundled
// engine, data and UI scripts, with no npm packages and a minimal DOM.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const docs=path.resolve(__dirname,'../../../docs');
const html=fs.readFileSync(path.join(docs,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m=>m[1]);
function element(){
  return {children:[],hidden:false,inert:false,dataset:{},open:false,scrollTop:0,scrollHeight:0,html:'',
    classList:{add(){},remove(){}},
    set innerHTML(v){this.html=v;}, get innerHTML(){return this.html;},
    get textContent(){return this.text??this.html.replace(/<[^>]*>/g,'');}, set textContent(v){this.text=v;},
    append(child){this.children.push(child);}, replaceChildren(){this.children=[];},
    showModal(){this.open=true;}, close(){this.open=false;},
    addEventListener(){}, insertAdjacentHTML(){}};
}
function storage(){
  const data=new Map();
  return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
function page(search,localStorage=storage(),extra={}){
  const els={},errors=[];
  const document={getElementById:id=>els[id]||(els[id]=element()),createElement:element,
    querySelectorAll:()=>[],addEventListener(){}};
  const context=vm.createContext({document,setTimeout,clearTimeout,structuredClone,crypto,URLSearchParams,URL,Blob,
    TextEncoder,TextDecoder,btoa,atob,localStorage,
    location:{search,protocol:'https:',origin:'https://stdll00.github.io',pathname:'/PokeBot/'},
    console:{...console,error:e=>errors.push(e)},...extra});
  for(const src of scripts)vm.runInContext(fs.readFileSync(path.join(docs,src),'utf8'),context,{filename:src});
  return {els,errors,localStorage,run:code=>vm.runInContext(code,context)};
}
module.exports={docs,html,scripts,page,storage};
