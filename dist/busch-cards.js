/* BEGIN BUSCH SHARED UI 0.5.3 sha256:0c02d26db175145327cecc2ee2db5a44fef850a8bb7af07c913af77f977d386f */
/** Busch UI 0.5.3 — standalone Vanilla source. Synchronized verbatim, never imported at runtime. */
const BuschUI = (() => {
  const sourceVersion = '0.5.3';
  const cloneConfig = value => Array.isArray(value) ? value.map(cloneConfig)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key,item]) => [key,cloneConfig(item)])) : value;
  function configsEqual(a,b) {
    if (Object.is(a,b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a)!==Array.isArray(b)) return false;
    if (Array.isArray(a) && a.length!==b.length) return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length && keys.every(key=>Object.hasOwn(b,key)&&configsEqual(a[key],b[key]));
  }
  const validKey = key => !['__proto__','prototype','constructor'].includes(String(key));
  function updateConfig(config,patch) {
    const next=cloneConfig(config||{});
    for (const [key,value] of Object.entries(patch||{})) {
      if (!validKey(key)) throw new Error('Invalid editor config key');
      if (value===undefined) delete next[key]; else next[key]=cloneConfig(value);
    }
    return next;
  }
  function updateConfigPath(config,path,value) {
    const parts=Array.isArray(path)?path:String(path).split('.');
    if (!parts.length || parts.some(key=>!String(key)||!validKey(key))) throw new Error('Invalid editor config path');
    const next=cloneConfig(config||{});let node=next;
    for (let i=0;i<parts.length-1;i++) {const key=parts[i];if (!Object.hasOwn(node,key)||!node[key]||typeof node[key]!=='object') node[key]=typeof parts[i+1]==='number'?[]:{};node=node[key];}
    const key=parts.at(-1);
    if (value===undefined) {if (Array.isArray(node)&&typeof key==='number') node.splice(key,1);else delete node[key];} else node[key]=cloneConfig(value);
    return next;
  }
  const deleteConfigPath=(config,path)=>updateConfigPath(config,path,undefined);
  const editorEchoStates=new WeakMap();
  function editorEchoState(editor) {let state=editorEchoStates.get(editor);if(!state){state=createEchoState();editorEchoStates.set(editor,state);}return state;}
  function emitConfigChanged(editor,config,{echo=true}={}) {
    if(echo)queueEcho(editorEchoState(editor),config);
    editor.dispatchEvent(new CustomEvent('config-changed',{detail:{config:cloneConfig(config)},bubbles:true,composed:true}));
  }
  function guardEditorKeys(root) {
    root.addEventListener?.('keydown',event=>event.stopPropagation());
    root.addEventListener?.('keyup',event=>event.stopPropagation());
  }
  class EditorBase extends (typeof HTMLElement==='undefined'?class{}:HTMLElement) {
    constructor() {super();guardEditorKeys(this);}
    _acceptConfig(config,normalize=cloneConfig,{echo=true}={}) {
      const result=validateConfig(config,{normalize});
      if(!result.ok)throw result.error;
      const next=result.value;
      if (echo?!acceptEcho(editorEchoState(this),next,this._config):configsEqual(next,this._config)) return false;
      this._config=next;return true;
    }
    _publishConfig(config,options) {
      const next=cloneConfig(config);this._config=next;emitConfigChanged(this,next,options);return next;
    }
  }
  // HA supplies no echo ID: match the earliest unacknowledged equal snapshot.
  const createEchoState=()=>({pending:[],received:new Set(),stale:[]});
  function queueEcho(state,config) {state.pending.push(cloneConfig(config));}
  function acceptEcho(state,next,current) {
    const pending=state.pending.findIndex(value=>!state.received.has(value)&&configsEqual(value,next));
    if (pending!==-1) {
      if (pending<state.pending.length-1) {state.received.add(state.pending[pending]);return false;}
      state.stale.push(...state.pending.slice(0,-1).filter(value=>!state.received.has(value)));
      state.pending=[];state.received.clear();
    } else {
      if (configsEqual(current,next)||state.pending.some(value=>state.received.has(value)&&configsEqual(value,next))) return false;
      const stale=state.stale.findIndex(value=>configsEqual(value,next));
      if (stale!==-1) {state.stale.splice(stale,1);return false;}
      state.pending=[];state.received.clear();state.stale=[];
    }
    return !configsEqual(current,next);
  }
  function resolveMedia(config={},metadata={},defaultIcon='mdi:devices') {
    // Allow list (S7.2): http(s), scheme-less relative or same-origin paths, raster data images.
    // Browsers drop tab/newline inside URLs and leading control characters, so the scheme is checked without them.
    const safe=value=>{if(typeof value!=='string'||!value.trim())return null;const url=value.trim(),bare=url.replace(/[\t\n\r]/g,'').replace(/^[\u0000-\u0020]+/,'');
      return !/^[a-z][a-z0-9+.-]*:/i.test(bare)||/^(?:https?:|data:image\/(?:png|jpeg|webp|gif)[;,])/i.test(bare)?url:null;};
    const available=[metadata.entity_picture,metadata.device_picture,metadata.picture].map(safe).filter(Boolean),custom=safe(config.image),mode=config.display_mode||'auto';
    const images=mode==='icon'?[]:[...new Set((mode==='image'?[custom,...available]:[...available,custom]).filter(Boolean))];
    return {image:images[0]||null,images,icon:config.icon||metadata.icon||defaultIcon};
  }
  /** Card-side action gate (M16/M17). 'user' always may act; 'admin' only when the card opts in with admin_actions: true. Not a security boundary. */
  function mayAct(hass,config,level='admin') {
    if (level==='user') return true;
    return !(config?.admin_actions===true&&hass?.user?.is_admin!==true);
  }
  function media(config,metadata,defaultIcon,className='card-icon') {
    const resolved=resolveMedia(config,metadata,defaultIcon),holder=document.createElement('span');
    holder.className='busch-media '+className;holder.setAttribute('aria-hidden','true');let index=0;
    const next=()=>{
      if (index>=resolved.images.length) {const icon=ha.icon(resolved.icon);holder.replaceChildren(icon);return;}
      const img=document.createElement('img');img.setAttribute('src',resolved.images[index++]);img.setAttribute('alt','');img.setAttribute('loading','lazy');
      img.addEventListener('error',next,{once:true});holder.replaceChildren(img);
    };
    next();return holder;
  }
  // Own keys only (M19 remainder): 'constructor' or '__proto__' must not reach a class name.
  const STATUS_SEMANTICS=Object.freeze({success:'success',running:'success',online:'success',connected:'success',on:'success',idle:'warning',warning:'warning',partial:'warning',starting:'warning',stopping:'warning',paused:'warning',blocked:'warning',suspended:'warning',error:'error',failed:'error',neutral:'neutral',stopped:'neutral',offline:'neutral',disconnected:'neutral',off:'neutral',unavailable:'unavailable',unknown:'unknown'});
  function statusSemantic(status) {
    return typeof status==='string'&&Object.hasOwn(STATUS_SEMANTICS,status)?STATUS_SEMANTICS[status]:'unknown';
  }
  function statusBadge(status,text,classPrefix='status-') {
    const badge=document.createElement('span');badge.className='status-badge '+classPrefix+statusSemantic(status);badge.textContent=text;return badge;
  }
  // M67: one formatter per locale and options (building one costs far more than formatting).
  const numberFormats=new Map(),DEFAULT_NUMBER='{"maximumFractionDigits":1}';
  function numberFormat(locale,options) {
    const key=locale+'\u0000'+(options===undefined?DEFAULT_NUMBER:JSON.stringify(options));let format=numberFormats.get(key);
    if(!format){if(numberFormats.size>=64)numberFormats.clear();format=new Intl.NumberFormat(locale,options??{maximumFractionDigits:1});numberFormats.set(key,format);}
    return format;
  }
  function formatNumber(value,locale,options) {
    return !['number','string'].includes(typeof value)||(typeof value==='string'&&!value.trim())||!Number.isFinite(Number(value))?null:numberFormat(locale||'en',options).format(Number(value));
  }
  function metric(label,value,ratio) {
    const node=document.createElement('div');node.className='metric';
    const caption=document.createElement('span');caption.className='metric-label';caption.textContent=label;
    const text=document.createElement('strong');text.className='metric-value';text.textContent=value;node.appendChild(caption);node.appendChild(text);
    if (ratio!==undefined&&Number.isFinite(ratio)) {const bar=document.createElement('progress');bar.max=100;bar.value=Math.min(100,Math.max(0,ratio*100));bar.setAttribute('aria-label',label);node.appendChild(bar);}return node;
  }
  let helperPromise=null;
  const ha = {
    form() {
      const form=document.createElement('ha-form');
      // HA lazy-loads ha-form. Retain its real selector contract and replay
      // properties after upgrade; a free-text replacement would lose selectors.
      if (typeof customElements!=='undefined' && customElements.get && !customElements.get('ha-form') && customElements.whenDefined) {
        customElements.whenDefined('ha-form').then(()=>{
          const props=['hass','schema','data','computeLabel','computeHelper','computeError','disabled'].filter(key=>Object.hasOwn(form,key)).map(key=>[key,form[key]]);
          for (const [key] of props) delete form[key];
          customElements.upgrade?.(form);
          for (const [key,value] of props) form[key]=value;
        });
      }
      return form;
    },
    input({native=false}={}) {return document.createElement(!native&&typeof customElements!=='undefined'&&customElements.get?.('ha-input')?'ha-input':'input');},
    icon(name) {const icon=document.createElement('ha-icon');icon.setAttribute('icon',name);return icon;},
    async cardHelpers({requireRow=false}={}) {
      if (!helperPromise) {
      if (typeof window==='undefined'||typeof window.loadCardHelpers!=='function') return null;
      helperPromise=Promise.resolve().then(()=>window.loadCardHelpers()).then(helpers=>helpers&&typeof helpers.createCardElement==='function'?helpers:null).catch(()=>null);
      }
      const helpers=await helperPromise;
      if(!helpers||(requireRow&&typeof helpers.createRowElement!=='function')){helperPromise=null;return null;}
      return helpers;
    },
  };
  const tokens=Object.freeze({space1:'var(--ha-space-1, 4px)',space2:'var(--ha-space-2, 8px)',space3:'var(--ha-space-3, 12px)',space4:'var(--ha-space-4, 16px)',mediaRadius:'var(--ha-card-border-radius, 12px)',controlMinHeight:'44px',
    // M63: the single inner radius step and the type scale, as --busch-* hooks over the HA tokens.
    radiusInner:'var(--busch-radius-inner,var(--ha-border-radius-md,8px))',fontSizeS:'var(--busch-font-size-s,var(--ha-font-size-s,12px))',
    fontSizeM:'var(--busch-font-size-m,var(--ha-font-size-m,14px))',fontSizeL:'var(--busch-font-size-l,var(--ha-font-size-l,16px))',
    // #1320: focus ring colour, hook --busch-focus-color, default theme colour 60 % with the text colour (>= 3:1 on card and
    // secondary surface, light/dark: #03a9f4 5.30/8.24 on the card, 4.21/7.88 on the secondary surface; blue alone was 2.63).
    focusColor:'var(--busch-focus-color,color-mix(in srgb,var(--primary-color,#03a9f4) 60%,var(--primary-text-color,#212121)))'});
  function language(hass,{legacy=false,browser=true}={}) {
    const code=hass?.locale?.language||(legacy&&hass?.language)||(browser&&typeof navigator!=='undefined'&&navigator.language)||'en';
    return String(code).toLowerCase().startsWith('de')?'de':'en';
  }
  const dictionary=(table,hass,options)=>table[language(hass,options)]||table.en;
  function fieldText(table,hass,name,options) {
    const words=dictionary(table,hass,options),fallback=table.en||{};
    return {label:words?.labels?.[name]??fallback.labels?.[name]??name,helper:words?.helpers?.[name]??fallback.helpers?.[name]??''};
  }
  function validateConfig(input,{parse=false,normalize=cloneConfig,validate}={}) {
    try {
      const copied=cloneConfig(parse?JSON.parse(input):input);
      const error=validate?.(copied);
      if(error) return {ok:false,error:error instanceof Error?error:new Error(String(error))};
      return {ok:true,value:cloneConfig(normalize(copied))};
    } catch(error) {return {ok:false,error};}
  }
  const addClass=(node,name)=>{if(!String(node.className||'').split(/\s+/).includes(name))node.className=((node.className||'')+' '+name).trim();};
  // M61: level 1 opts the title into the HA card header step (family typography otherwise stays in charge).
  function header({node=document.createElement('div'),titleNode,subtitleNode,label,level}={}) {
    addClass(node,'busch-ui-header');node.setAttribute('role','group');
    const name=label??titleNode?.textContent;if(name)node.setAttribute('aria-label',name);
    if(titleNode){if(!/^H[1-6]$/.test(titleNode.tagName||'')){titleNode.setAttribute('role','heading');titleNode.setAttribute('aria-level','2');}addClass(titleNode,'busch-ui-title');
      if(level!==undefined)titleNode.setAttribute('data-level',String(level));}
    if(subtitleNode)addClass(subtitleNode,'busch-ui-subtitle');
    return node;
  }
  // The single level-2 step for section headings inside a card (below the card title, aria level 3).
  function sectionHeading({node=document.createElement('div'),text}={}) {
    if(!/^H[1-6]$/.test(node.tagName||'')){node.setAttribute('role','heading');node.setAttribute('aria-level','3');}
    addClass(node,'busch-ui-heading2');if(text!==undefined)node.textContent=text;return node;
  }
  const actionBindings=new WeakMap();
  function action({node=document.createElement('button'),label,text,icon,disabled,variant='secondary',onClick}={}) {
    if(!label)throw new Error('Action requires an accessible label');
    addClass(node,'busch-ui-action');node.type='button';node.setAttribute('aria-label',label);node.setAttribute('data-variant',variant);
    if(disabled!==undefined)node.disabled=disabled;
    let binding=actionBindings.get(node);
    if(!binding){
      binding={};actionBindings.set(node,binding);
      // Keep native keyboard activation and owning tablist arrow navigation.
      for(const type of ['keydown','keyup'])node.addEventListener(type,event=>{if(event.key==='Enter'||event.key===' ')event.stopPropagation();});
      node.addEventListener('click',event=>{event.stopPropagation();if(!node.disabled)binding.onClick?.(event);});
    }
    binding.onClick=onClick;
    if(text!==undefined){node.textContent=text;binding.icon=null;}
    if(icon){if(!binding.icon){binding.icon=ha.icon(icon);binding.icon.setAttribute('aria-hidden','true');node.appendChild(binding.icon);}else binding.icon.setAttribute('icon',icon);}
    if(icon||text===undefined){if(!node.title||node.title===binding.tooltip){node.title=label;binding.tooltip=label;}}
    return node;
  }

  function section({title,content,open=false}={}) {
    const node=document.createElement('details');
    addClass(node,'busch-ui-section');node.open=open;
    const summary=document.createElement('summary');summary.textContent=title;node.appendChild(summary);
    if(content)node.appendChild(content);return node;
  }
  // M42: double-load safe registration. A second copy of a module (two resource URLs, a cache parameter) keeps
  // the first class instead of throwing NotSupportedError, and the card picker entry is added only once.
  function register(name,cls,card) {
    if(!name)throw new Error('register requires an element name');if(typeof cls!=='function')throw new Error('register requires an element class');
    const existing=customElements.get(name);if(!existing)customElements.define(name,cls);
    if(card){const list=window.customCards||(window.customCards=[]);if(!list.some(entry=>entry?.type===card.type))list.push(card);}
    return existing||cls;
  }
  // M28: one history entry per dialog (ui-regeln Regel 2, steps 1-4). Key buschUiDialog, never `dialog`:
  // HA reads history.state.dialog itself. history.state is a copy, so the own entry is recognised by id.
  let dialogSerial=0;
  function dialogHistory({name='dialog',onClose}={}) {
    const id=String(++dialogSerial)+'-'+Math.random().toString(36).slice(2),history=window.history;let pushed=false,active=true;
    try{history.pushState({buschUiDialog:{id,name}},'');pushed=true;}catch{/* private mode or rate limit: Escape/close still work */}
    const onTop=()=>history.state?.buschUiDialog?.id===id;
    const stop=()=>{active=false;window.removeEventListener('popstate',onPop);};
    // Back gesture or navigation: the own entry is gone (or there never was one).
    function onPop(){if(!active||(pushed&&onTop()))return;stop();onClose?.('back');}
    window.addEventListener('popstate',onPop);
    return {get active(){return active},get pushed(){return pushed},id,
      close(){if(!active)return;stop();if(pushed&&onTop())history.back();}};
  }
  // M28/R04: Tab and Shift+Tab cycle inside root, stray focus is pulled back, focus returns on release.
  const FOCUSABLE='button,[href],input,select,textarea,summary,[tabindex],ha-icon-button,ha-button,ha-switch,ha-checkbox,ha-textfield,ha-select,ha-input,ha-slider';
  function deepActive(start=document.activeElement){let active=start;while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;return active;}
  function focusTrap(root,{initial}={}) {
    const previous=deepActive();let live=true;
    const items=()=>[...root.querySelectorAll(FOCUSABLE)].filter(el=>!el.disabled&&!el.hidden&&el.getAttribute?.('tabindex')!=='-1'&&el.getAttribute?.('type')!=='hidden'&&(typeof el.getClientRects!=='function'||el.getClientRects().length>0));
    const current=()=>root.getRootNode?.()?.activeElement??document.activeElement;
    const inside=event=>event.composedPath?.().includes(root)??root.contains?.(event.target);
    const onKey=event=>{if(event.key!=='Tab')return;const list=items();if(!list.length)return;event.preventDefault();
      const at=list.indexOf(current()),step=event.shiftKey?-1:1;(at<0?list[event.shiftKey?list.length-1:0]:list[(at+step+list.length)%list.length]).focus();};
    const onFocus=event=>{if(!inside(event))items()[0]?.focus();};
    document.addEventListener('keydown',onKey,true);document.addEventListener('focusin',onFocus,true);
    (initial||items()[0])?.focus?.();
    return {items,release({returnFocus=true}={}){if(!live)return;live=false;document.removeEventListener('keydown',onKey,true);document.removeEventListener('focusin',onFocus,true);
      if(returnFocus&&previous&&previous.isConnected!==false)previous.focus?.();}};
  }
  // M27: one state block for loading/empty/error/offline. The node is a live region from creation;
  // passing it back updates it in place so the change is announced. Texts come from the card dictionary.
  const STATE_KINDS=Object.freeze({loading:{role:'status',live:'polite',icon:'mdi:timer-sand'},empty:{role:'status',live:'polite',icon:'mdi:inbox-outline'},
    offline:{role:'status',live:'polite',icon:'mdi:lan-disconnect'},error:{role:'alert',live:'assertive',icon:'mdi:alert-circle-outline'}});
  function stateBlock({node=document.createElement('div'),kind='empty',icon,title,hint,action:act}={}) {
    const spec=STATE_KINDS[kind];if(!spec)throw new Error('Unknown state kind: '+kind);
    if(!title)throw new Error('State block requires a title');
    addClass(node,'busch-state');node.setAttribute('role',spec.role);node.setAttribute('aria-live',spec.live);node.setAttribute('data-kind',kind);
    if(kind==='loading')node.setAttribute('aria-busy','true');else node.removeAttribute?.('aria-busy');
    const symbol=ha.icon(icon||spec.icon);symbol.setAttribute('aria-hidden','true');symbol.className='busch-state-icon';
    const text=document.createElement('div');text.className='busch-state-text';
    const heading=document.createElement('div');heading.className='busch-state-title';heading.textContent=title;text.appendChild(heading);
    if(hint){const small=document.createElement('div');small.className='busch-state-hint';small.textContent=hint;text.appendChild(small);}
    const parts=[symbol,text];if(act)parts.push(action({variant:'secondary',...act}));
    node.replaceChildren(...parts);return node;
  }
  // M62/M63: opt-in base components. --busch-* tokens live on the opt-in classes (no :host: editor styles may sit
  // in a light DOM style element) and fall back to HA tokens; :where keeps family rules in front. Inner radius: one step, 8 px
  // (HA --ha-border-radius-md), below the 12 px card radius so nested surfaces read as inside the card.
  // M26/E6: filled primary and destructive are a tonal fill (theme colour 50 % with the card surface) with the text colour,
  // destructive text is the error colour mixed 70 % with the text colour: >= 4.5:1 in light and dark for #03a9f4 and #1c76be
  // (white on #03a9f4 was 2.6:1, #212121 on #1c76be 3.4:1, filled red 4.3/3.8:1). HA blue and red stay as surface and border.
  // #1320/M79: coloured symbols reach 3:1 on their surface (WCAG 1.4.11): notice icons are the tone colour 60 % with the text
  // colour on the notice surface (light/dark info 4.72/7.25, warning 3.34/9.53, error 6.03/5.90; were 2.44, 1.56, 3.41), the text
  // button is the theme colour 60 % with the text colour on the card (5.30/8.24, #1c76be 7.98/6.15; was 2.63, #1c76be dark 3.56).
  const styles=`
:where(.busch-btn,.busch-chip,.busch-notice,.busch-kv,.busch-state,.busch-dialog){--busch-space-1:var(--ha-space-1,4px);--busch-space-2:var(--ha-space-2,8px);--busch-space-3:var(--ha-space-3,12px);--busch-space-4:var(--ha-space-4,16px);--busch-font-size-s:var(--ha-font-size-s,12px);--busch-font-size-m:var(--ha-font-size-m,14px);--busch-font-size-l:var(--ha-font-size-l,16px);--busch-radius-inner:var(--ha-border-radius-md,8px);--busch-font-weight-medium:var(--ha-font-weight-medium,500)}
:where(.busch-btn){display:inline-flex;align-items:center;justify-content:center;gap:var(--busch-space-2,8px);box-sizing:border-box;min-height:44px;min-width:44px;max-width:100%;padding:0 var(--busch-space-3,12px);border:1px solid transparent;border-radius:var(--busch-radius-inner,8px);background:transparent;color:var(--primary-text-color,#212121);font:inherit;font-weight:var(--busch-font-weight-medium,500);cursor:pointer}
:where(.busch-btn):focus-visible{outline:2px solid ${tokens.focusColor};outline-offset:2px}
:where(.busch-btn[data-variant=primary]){background:color-mix(in srgb,var(--primary-color,#03a9f4) 50%,var(--card-background-color,#ffffff));color:var(--primary-text-color,#212121)}
:where(.busch-btn[data-variant=secondary]){border:1px solid var(--divider-color,#e0e0e0);background:transparent;color:var(--primary-text-color,#212121)}
:where(.busch-btn[data-variant=text]){background:transparent;color:color-mix(in srgb,var(--primary-color,#03a9f4) 60%,var(--primary-text-color,#212121))}
:where(.busch-btn[data-variant=destructive]),:where(.busch-btn[data-variant=danger]){border:1px solid var(--error-color,#db4437);background:transparent;color:color-mix(in srgb,var(--error-color,#db4437) 70%,var(--primary-text-color,#212121))}
:where(.busch-btn[data-variant=destructive][data-filled]),:where(.busch-btn[data-variant=danger][data-filled]){background:color-mix(in srgb,var(--error-color,#db4437) 50%,var(--card-background-color,#ffffff));color:var(--primary-text-color,#212121)}
:where(.busch-btn):disabled{cursor:default;opacity:0.5}
:where(.busch-chip){display:inline-flex;align-items:center;gap:var(--busch-space-1,4px);box-sizing:border-box;min-height:28px;min-width:0;max-width:100%;padding:0 var(--busch-space-2,8px);border-radius:var(--ha-border-radius-pill,9999px);background:var(--secondary-background-color,#eeeeee);color:var(--primary-text-color,#212121);font-size:var(--busch-font-size-s,12px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:where(button.busch-chip){min-height:44px;border:0;font-family:inherit;cursor:pointer}
:where(.busch-chip[data-tone=success]){background:color-mix(in srgb,var(--success-color,#43a047) 18%,transparent)}
:where(.busch-chip[data-tone=warning]){background:color-mix(in srgb,var(--warning-color,#ffa600) 18%,transparent)}
:where(.busch-chip[data-tone=error]){background:color-mix(in srgb,var(--error-color,#db4437) 18%,transparent)}
:where(.busch-chip[data-tone=info]){background:color-mix(in srgb,var(--info-color,#039be5) 18%,transparent)}
:where(.busch-notice){display:flex;align-items:flex-start;gap:var(--busch-space-2,8px);box-sizing:border-box;min-width:0;padding:var(--busch-space-2,8px) var(--busch-space-3,12px);border:1px solid var(--divider-color,#e0e0e0);border-radius:var(--busch-radius-inner,8px);background:var(--secondary-background-color,#eeeeee);color:var(--primary-text-color,#212121)}
:where(.busch-notice-icon){--mdc-icon-size:20px;flex:none;color:var(--secondary-text-color,#727272)}
:where(.busch-notice-text){min-width:0;overflow-wrap:anywhere}
:where(.busch-notice[data-tone=info]){border-color:var(--info-color,#039be5)}:where(.busch-notice[data-tone=info]) .busch-notice-icon{color:color-mix(in srgb,var(--info-color,#039be5) 60%,var(--primary-text-color,#212121))}
:where(.busch-notice[data-tone=warning]){border-color:var(--warning-color,#ffa600)}:where(.busch-notice[data-tone=warning]) .busch-notice-icon{color:color-mix(in srgb,var(--warning-color,#ffa600) 60%,var(--primary-text-color,#212121))}
:where(.busch-notice[data-tone=error]){border-color:var(--error-color,#db4437)}:where(.busch-notice[data-tone=error]) .busch-notice-icon{color:color-mix(in srgb,var(--error-color,#db4437) 60%,var(--primary-text-color,#212121))}
:where(.busch-kv){display:flex;align-items:baseline;justify-content:space-between;gap:var(--busch-space-3,12px);min-width:0;padding:var(--busch-space-1,4px) 0}
:where(.busch-kv-key){min-width:0;color:var(--secondary-text-color,#727272);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:where(.busch-kv-value){min-width:0;color:var(--primary-text-color,#212121);text-align:end;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
:where(.busch-dialog){display:flex;flex-direction:column;box-sizing:border-box;width:calc(100vw - 32px);max-width:560px;max-height:calc(100vh - 32px);border-radius:var(--ha-dialog-border-radius,var(--ha-card-border-radius,12px));background:var(--card-background-color,#ffffff);color:var(--primary-text-color,#212121);overflow:hidden}
:where(.busch-dialog[data-size=confirm]){max-width:320px}
:where(.busch-dialog-head){display:flex;align-items:center;gap:var(--busch-space-2,8px);min-width:0;padding:var(--busch-space-2,8px) var(--busch-space-4,16px) var(--busch-space-2,8px) var(--busch-space-2,8px)}
:where(.busch-dialog-close){order:-1;flex:none}
:where(.busch-dialog-title){flex:1;min-width:0;margin:0;font-size:var(--busch-font-size-l,var(--ha-font-size-l,16px));font-weight:var(--busch-font-weight-medium,500);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:where(.busch-dialog-content){flex:1 1 auto;min-height:0;overflow:auto;padding:0 var(--busch-space-4,16px);overflow-wrap:anywhere}
:where(.busch-dialog-foot){display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:var(--busch-space-2,8px);padding:var(--busch-space-3,12px) var(--busch-space-4,16px)}
:where(.busch-dialog-foot) :where(.busch-btn){text-transform:none}
:where(.busch-dialog-foot) :where([data-variant=destructive]:not(:last-child)){margin-inline-end:auto}
@media (max-width:449px),(max-height:499px){:where(.busch-dialog){width:100%;max-width:none;min-height:90vh;max-height:100vh;border-radius:var(--ha-card-border-radius,12px) var(--ha-card-border-radius,12px) 0 0}:where(.busch-dialog-foot){margin-top:auto}}
`;
  // Scoped bases: family layout/grid/padding and domain presentation override
  // these fundamentals. No global selectors or services in shared primitives.
  // The action base comes before the base components: an element with both classes (BuschUI.action on a .busch-btn) gets
  // the busch-btn frame, radius and surface (all :where rules have zero specificity, so source order decides).
  const actionStyles=`
:where(.busch-ui-action){border:0;border-radius:var(--ha-card-border-radius,12px);padding:var(--ha-space-2,8px) var(--ha-space-3,12px);color:var(--primary-text-color,#212121);background:var(--secondary-background-color,#eeeeee);box-sizing:border-box;min-height:44px;min-width:44px;max-width:100%;font:inherit;cursor:pointer}
:where(.busch-ui-action):focus-visible{outline:2px solid ${tokens.focusColor};outline-offset:2px}
:where(.busch-ui-action[data-variant=primary]){background:color-mix(in srgb,var(--primary-color,#03a9f4) 50%,var(--card-background-color,#ffffff));color:var(--primary-text-color,#212121)}
:where(.busch-ui-action[data-variant=secondary]){background:var(--secondary-background-color,#eeeeee);color:var(--primary-text-color,#212121)}
:where(.busch-ui-action[data-variant=destructive]),:where(.busch-ui-action[data-variant=danger]){color:color-mix(in srgb,var(--error-color,#db4437) 70%,var(--primary-text-color,#212121))}
:where(.busch-ui-action[data-variant=quiet]),:where(.busch-ui-action[data-variant=icon-only]),:where(.busch-ui-action[data-variant=overflow]){background:transparent}
:where(.busch-ui-action):disabled{cursor:default;opacity:0.5}
`;
  // M26/E6: error and offline state icons mix the status colour 70 % with the text colour like the destructive text:
  // error 6.56/5.46:1, offline 3.42/9.60:1 on the card (light/dark render themes).
  const cardStyles=actionStyles+styles+`
.busch-ui-header{min-width:0}.busch-ui-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:where(.busch-ui-title[data-level="1"]){font-size:var(--ha-card-header-font-size,var(--ha-font-size-2xl,24px));font-weight:var(--ha-font-weight-medium,500);color:var(--primary-text-color,#212121)}
:where(.busch-ui-subtitle){font-size:var(--busch-font-size-s,var(--ha-font-size-s,12px));color:var(--secondary-text-color,#727272)}
:where(.busch-ui-heading2){margin:0;font-size:var(--busch-font-size-m,var(--ha-font-size-m,14px));font-weight:var(--ha-font-weight-medium,500);color:var(--primary-text-color,#212121);text-transform:none;letter-spacing:normal;overflow-wrap:anywhere}
.busch-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--ha-space-2,8px);padding:var(--ha-space-4,16px);text-align:center;min-width:0;box-sizing:border-box;color:var(--primary-text-color,#212121)}
.busch-state-icon{--mdc-icon-size:24px;color:var(--secondary-text-color,#727272)}
.busch-state[data-kind=error] .busch-state-icon{color:color-mix(in srgb,var(--error-color,#db4437) 70%,var(--primary-text-color,#212121))}.busch-state[data-kind=offline] .busch-state-icon{color:color-mix(in srgb,var(--warning-color,#ffa600) 70%,var(--primary-text-color,#212121))}
.busch-state-text{display:flex;flex-direction:column;gap:var(--ha-space-1,4px);min-width:0;max-width:100%}
.busch-state-title{font-weight:var(--ha-font-weight-medium,500);overflow-wrap:anywhere}
.busch-state-hint{color:var(--secondary-text-color,#727272);font-size:var(--ha-font-size-s,12px);overflow-wrap:anywhere}
`;
  // #1320 (Etappe I): the validation text is the error colour 70 % with the text colour like the destructive text, >= 4.5:1 on
  // the card and the secondary surface in light and dark (light/dark card 6.56/5.46; red alone was 4.29/3.97).
  const editorStyles=cardStyles+`
:host(.busch-ui-editor),.busch-ui-editor{display:block;min-width:0;color:var(--primary-text-color,#212121);font:inherit}
:host(.busch-ui-editor) ha-form,.busch-ui-editor ha-form{display:block;min-width:0}.busch-ui-section{min-width:0}
.busch-ui-section>summary{cursor:pointer;min-height:44px;box-sizing:border-box;overflow-wrap:anywhere;font-weight:var(--ha-font-weight-medium,500)}
.busch-ui-section>summary:focus-visible{outline:2px solid ${tokens.focusColor};outline-offset:2px}
.busch-ui-validation{color:color-mix(in srgb,var(--error-color,#db4437) 70%,var(--primary-text-color,#212121));overflow-wrap:anywhere;font-size:var(--ha-font-size-s,12px)}
`;
  return Object.freeze({sourceVersion,EditorBase,cloneConfig,configsEqual,updateConfig,updateConfigPath,deleteConfigPath,emitConfigChanged,guardEditorKeys,createEchoState,queueEcho,acceptEcho,resolveMedia,media,mayAct,statusSemantic,statusBadge,metric,formatNumber,ha,tokens,language,dictionary,fieldText,validateConfig,header,sectionHeading,action,section,stateBlock,dialogHistory,focusTrap,register,styles,cardStyles,editorStyles});
})();
/* END BUSCH SHARED UI */

/**
 * Busch Cards — Lovelace-Karten für Home Assistant.
 *
 * Bewusst ohne Build-Schritt: eine einzelne Datei, reines Vanilla-JS mit
 * Custom Elements. Das Repo liegt auf einer SMB-Share, auf der kein npm läuft
 * — was hier steht, ist genau das, was ausgeliefert wird.
 *
 * Neue Karte hinzufügen: Klasse schreiben, `BuschUI.register(tag, Klasse,
 * Kartenwählereintrag)` (M42, doppelt-ladefest) — alles in dieser Datei.
 *
 * Cards in this bundle, one `window.customCards` entry each (M73: tests/kopfkommentar.test.js
 * compares this list with the picker entries, so add a line for every new card):
 *   - `busch-schedule-card`: weekly plan of a schedule helper
 *   - `busch-map-card`: HA's built-in map card with selectable tiles
 *   - `busch-calendar-card`: month calendar with HA's event dialogs
 *   - `busch-device-card`: one device with its entities and quick controls
 *   - `busch-smart-entities`: auto-entities style wrapper around another card
 *   - `busch-network-card`: network devices from device trackers
 *   - `busch-fritz-device-card`: one FRITZ! device with its controls
 *
 * Die Timeline-Karte ist mitsamt ihrem Leaflet in ein eigenes Repo umgezogen
 * (https://github.com/luukkii123/ha-localtrack-cards), weil sie zur
 * Integration `localtrack` gehört und nichts mit dem Zeitplan-Helfer zu tun
 * hat.
 */

/* Shared Busch core, also embedded byte-identically in ha-unraid-cards and shared at
 * runtime via Symbol.for("busch.cards.core"); the first bundle to load owns it.
 * Source: hacs/shared-core/busch-core.js. Never edit inside the markers; change the
 * source and run hacs/scripts/sync-shared-ui.py --write. Public API major: 1. */
/* BEGIN BUSCH SHARED CORE 1.5.2 sha256:ad2fbb71978c97904f6900fdf8148f0a3e7f71c141e3a40648bac09d73ac06f2 */
const BUSCH_CORE_STAMP = Object.freeze({ version: "1.5.2", sourceHash: "ad2fbb71978c" });
/* Busch Cards Core 1.5.2. Raise this version whenever the core content changes; the sync stamps it with the source hash. */
const BUSCH_CORE_KEY = Symbol.for("busch.cards.core");
const BUSCH_REGISTRY_IDS = { entity: "entity_id", device: "id", area: "area_id", floor: "floor_id", label: "label_id" };
function buschCoreMap(rows, key) {
  return new Map((Array.isArray(rows) ? rows : Object.values(rows || {})).map(row => [row[key], row]));
}
// M11: equal content of two registry collections (object or array rows, same order), for the display registries after a reconnect.
function buschCoreSameRows(a, b) {
  if (a === b) return true;
  const rows = value => Array.isArray(value) ? value : Object.values(value || {}), x = rows(a), y = rows(b);
  return x.length === y.length && x.every((row, index) => buschCoreKey(row) === buschCoreKey(y[index]));
}
function buschCoreSet(map, key, id, add = true) {
  if (key === undefined || key === null || key === "") return;
  if (add) { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(id); }
  else { const set = map.get(key); if (set) { set.delete(id); if (!set.size) map.delete(key); } }
}
class BuschRegistryCache {
  constructor(hass, onLoad = () => {}) { this.hass = hass; this.onLoad = onLoad; this.promises = new Map(); this.requests = {}; this.generation = 0; }
  load(name) {
    if (!(name in BUSCH_REGISTRY_IDS)) return Promise.reject(new Error(`Unknown registry: ${name}`));
    if (this.promises.has(name)) return this.promises.get(name);
    const generation = this.generation, hass = this.hass;
    const pending = Promise.resolve().then(() => {
      this.requests[name] = (this.requests[name] || 0) + 1;
      return hass.callWS({ type: `config/${name}_registry/list` });
    }).then(rows => {
      if (generation !== this.generation || this.promises.get(name) !== pending) return null;
      if (!Array.isArray(rows)) throw new Error(`Invalid ${name} registry response`);
      const map = buschCoreMap(rows, BUSCH_REGISTRY_IDS[name]);
      this.onLoad(name, map); return map;
    }).catch(error => { if (this.promises.get(name) === pending) this.promises.delete(name); throw error; });
    this.promises.set(name, pending); return pending;
  }
  invalidate(name) { this.promises.delete(name); }
  clear() { this.generation++; this.promises.clear(); }
}
class BuschEntityIndex {
  constructor() {
    this.entities = new Map(); this.devices = new Map(); this.areas = new Map(); this.floors = new Map(); this.labels = new Map(); this.registry = new Map(); this.states = new Map(); this.order = new Map(); this.nextOrder = 0;
    this.indices = Object.fromEntries(["domain", "state", "integration", "config_entry", "device", "area", "floor", "label", "manufacturer", "model", "entity_category"].map(key => [key, new Map()]));
    this.deviceIndices = { via_device_id: new Map(), config_entry_id: new Map() };
    // #641: Versionen je Gerät ("#"+entity_id ohne Gerät) und Epoche je rebuild() für track()/unchanged().
    this.devVersion = new Map(); this.epoch = 0;
  }
  keys(info) {
    return { domain: [info.domain], state: [info.state], integration: [info.platform], config_entry: [info.config_entry_id], device: [info.device_id], area: [info.area_id], floor: [info.floor_id], label: info.labels, manufacturer: [info.manufacturer], model: [info.model], entity_category: [info.entity_category] };
  }
  update(id, state) {
    if (state) { if (!this.order.has(id)) this.order.set(id, this.nextOrder++); this.states.set(id, state); } else { this.states.delete(id); this.order.delete(id); }
    const old = this.entities.get(id);
    const bump = key => this.devVersion.set(key, (this.devVersion.get(key) || 0) + 1), deviceId = this.registry.get(id)?.device_id;
    bump("#" + id); if (old?.device_id) bump(old.device_id); if (deviceId && deviceId !== old?.device_id) bump(deviceId);
    if (old) for (const [field, keys] of Object.entries(this.keys(old))) for (const key of keys) buschCoreSet(this.indices[field], key, id, false);
    const entry = this.registry.get(id);
    if (!entry && !state) { this.entities.delete(id); return { id, old, next: undefined }; }
    const device = this.devices.get(entry?.device_id);
    const area_id = entry?.area_id || device?.area_id;
    const next = { entity_id: id, domain: id.split(".")[0], registry: entry, stateObject: state || undefined, attributes: state?.attributes || {}, state: state?.state,
      platform: entry?.platform, config_entry_id: entry?.config_entry_id, device_id: entry?.device_id,
      area_id, floor_id: this.areas.get(area_id)?.floor_id,
      labels: [...new Set([...(entry?.labels || []), ...(device?.labels || [])])], manufacturer: device?.manufacturer, model: device?.model, entity_category: entry?.entity_category };
    this.entities.set(id, next);
    for (const [field, keys] of Object.entries(this.keys(next))) for (const key of keys) buschCoreSet(this.indices[field], key, id);
    return { id, old, next };
  }
  rebuild() {
    this.epoch++;
    this.order = new Map([...this.states.keys()].map((id, i) => [id, i])); this.nextOrder = this.order.size;
    this.entities.clear(); for (const map of Object.values(this.indices)) map.clear();
    for (const map of Object.values(this.deviceIndices)) map.clear();
    for (const device of this.devices.values()) {
      buschCoreSet(this.deviceIndices.via_device_id, device.via_device_id, device.id);
      for (const entry of device.config_entries || []) buschCoreSet(this.deviceIndices.config_entry_id, entry, device.id);
    }
    for (const id of new Set([...this.states.keys(), ...this.registry.keys()])) this.update(id, this.states.get(id));
  }
}
/* Internal declarative API; auto-entities compatibility is an adapter. */
function buschCoreKey(value) {
  if (Array.isArray(value)) return '[' + value.map(buschCoreKey).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + buschCoreKey(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
/* Shared editor contract for the standalone Busch bundle. */
function buschEditorCopy(value){return BuschUI.cloneConfig(value);}
function buschEditorUpdate(config,patch){return BuschUI.updateConfig(config,patch);}
function buschEditorUpdatePath(config,path,value){return BuschUI.updateConfigPath(config,path,value);}
function buschEditorDeletePath(config,path){return BuschUI.deleteConfigPath(config,path);}
class BuschEditorBase extends BuschUI.EditorBase {}

function buschCorePath(object, path) { return String(path).split(/[.:]/).reduce((value, key) => value?.[key], object); }
function buschCoreMatch(value, pattern) {
  if (typeof pattern !== 'string') return value === pattern;
  if (pattern.startsWith('$$')) return buschCoreMatch(JSON.stringify(value), pattern.slice(2));
  if (pattern.startsWith('/') && pattern.endsWith('/')) return typeof value === 'string' && new RegExp(pattern.slice(1, -1)).test(value);
  const numeric = pattern.match(/^\s*(<=|>=|==|!=|<|>|=)\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (numeric) {
    const a = parseFloat(value), b = Number(numeric[2]);
    if (!Number.isFinite(a)) return false;
    return ({ '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b, '=': a === b, '==': a === b, '!=': a !== b })[numeric[1]];
  }
  return value === pattern;
}
const BUSCH_QUERY_FIELDS = { domain: 'domain', entity_id: 'entity_id', state: 'state', integration: 'platform', config_entry: 'config_entry_id', device: 'device_id', area: 'area_id', floor: 'floor_id', label: 'labels', device_manufacturer: 'manufacturer', device_model: 'model', entity_category: 'entity_category' };
const BUSCH_QUERY_INDEX = { domain: 'domain', state: 'state', integration: 'integration', config_entry: 'config_entry', device: 'device', area: 'area', floor: 'floor', label: 'label', device_manufacturer: 'manufacturer', device_model: 'model', entity_category: 'entity_category' };
const BUSCH_QUERY_TIME = new Set(['last_changed', 'last_updated', 'last_seen']);
function buschCompileRule(rule) {
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) throw new Error('Invalid query rule');
  const tests = [], guards = [], lookups = [], timeRules = [];
  for (const [raw, value] of Object.entries(rule)) {
    const key = raw.trim().split(/\s+/)[0];
    if (BUSCH_QUERY_TIME.has(key)) {
      const parsed = String(value).match(/^\s*(<=|>=|==|!=|<|>|=)?\s*(\d+(?:\.\d+)?)\s*(m|h|d)?(?:\s+ago)?\s*$/i);
      if (!parsed) throw new Error('Invalid time rule: ' + key);
      const operator = parsed[1] || '=', duration = Number(parsed[2]) * ({ m: 60000, h: 3600000, d: 86400000 }[(parsed[3] || 'm').toLowerCase()]);
      const timestamp = info => Date.parse(key === 'last_seen' ? info.attributes.last_seen : info.stateObject?.[key]);
      tests.push((info, now) => buschCoreMatch(now - timestamp(info), operator + ' ' + duration)); timeRules.push({ timestamp, duration });
    } else if (key === 'attributes') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid attributes rule');
      tests.push(info => Object.entries(value).every(([path, pattern]) => buschCoreMatch(buschCorePath(info.attributes, path.split(' ')[0]), pattern)));
    } else if (key === 'name') tests.push(info => buschCoreMatch(info.attributes.friendly_name, value));
    else if (key === 'hidden_by') { const fn = info => buschCoreMatch(info.registry?.hidden_by, value); tests.push(fn); guards.push(fn); }
    else if (key in BUSCH_QUERY_FIELDS) {
      const field = BUSCH_QUERY_FIELDS[key];
      const fn = info => key === 'label' ? info.labels.some(label => buschCoreMatch(label, value)) : buschCoreMatch(info[field], value) || (key === 'integration' && buschCoreMatch(info.config_entry_id, value));
      tests.push(fn); if (key !== 'state') guards.push(fn);
      if (typeof value === 'string' && !value.startsWith('$$') && !/[*/<>=!]/.test(value)) lookups.push([key, value]);
    } else throw new Error('Unsupported query rule: ' + key);
  }
  return { test: (info, now) => !!info?.stateObject && tests.length > 0 && tests.every(fn => fn(info, now)), guard: info => !!info && guards.every(fn => fn(info)), lookups, timeRules };
}
class BuschQueryEngine {
  constructor(core) { this.core = core; this.cache = new Map(); this.timer = null; this.pending = new Map(); this.flushQueued = false; }
  query(spec) {
    const copy = JSON.parse(JSON.stringify(spec)), key = buschCoreKey(copy);
    if (this.cache.has(key)) return this.cache.get(key);
    const filter = copy.filter || {};
    const query = { key, spec: copy, include: (filter.include || []).map(buschCompileRule), exclude: (filter.exclude || []).map(buschCompileRule), members: new Set(), deadlines: new Map(), nextDeadline: Infinity, subscribers: new Set(), result: Object.freeze([]), metrics: { calculations: 0, evaluated: 0, candidates: 0, executionMs: 0 } };
    this.cache.set(key, query); this.calculate(query); this.evict(); return query;
  }
  evict() {
    if (this.cache.size <= 128) return;
    for (const [key, query] of this.cache) { if (!query.subscribers.size) this.cache.delete(key); if (this.cache.size <= 128) break; }
  }
  candidates(rule) {
    const sets = [];
    for (const [field, value] of rule.lookups) {
      if (field === 'entity_id') sets.push(this.core.entities.has(value) ? new Set([value]) : new Set());
      else if (field === 'integration') sets.push(new Set([...(this.core.index.indices.integration.get(value) || []), ...(this.core.index.indices.config_entry.get(value) || [])]));
      else if (BUSCH_QUERY_INDEX[field]) sets.push(this.core.index.indices[BUSCH_QUERY_INDEX[field]].get(value) || new Set());
    }
    if (!sets.length) return this.core.entities.keys();
    sets.sort((a, b) => a.size - b.size);
    return [...sets[0]].filter(id => sets.every(set => set.has(id)));
  }
  matches(query, info, now) { return query.include.some(rule => rule.test(info, now)) && !query.exclude.some(rule => rule.test(info, now)); }
  calculate(query, ids) {
    if (query.smart) return query.smart.calculate(query, ids);
    const start = performance.now(), now = Date.now(); query.metrics.calculations++; this.core.metrics.queriesRecalculated++;
    if (!ids) { query.members.clear(); query.deadlines.clear(); ids = new Set(query.include.flatMap(rule => [...this.candidates(rule)])); }
    query.metrics.candidates = ids.size ?? ids.length;
    for (const id of ids) { query.metrics.evaluated++; if (this.matches(query, this.core.getEntity(id), now)) query.members.add(id); else query.members.delete(id); }
    const timed = [...query.include, ...query.exclude].filter(rule => rule.timeRules.length);
    for (const id of ids) {
      let next = Infinity; const info = this.core.getEntity(id);
      if (info?.stateObject) for (const rule of timed) {
        if (!rule.guard(info)) continue;
        for (const time of rule.timeRules) {
          const boundary = time.timestamp(info) + time.duration;
          for (const at of [boundary, boundary + 1]) if (at > now) next = Math.min(next, at);
        }
      }
      if (Number.isFinite(next)) query.deadlines.set(id, next); else query.deadlines.delete(id);
    }
    query.nextDeadline = Infinity;
    for (const at of query.deadlines.values()) query.nextDeadline = Math.min(query.nextDeadline, at);
    const result = [...query.members].sort();
    if (result.length !== query.result.length || result.some((id, index) => id !== query.result[index])) {
      query.result = Object.freeze(result); this.core.metrics.resultChanges++;
      for (const fn of query.subscribers) { try { fn(query.result); } catch (error) { console.warn('Busch Core subscriber failed', error?.name); } }
    }
    query.metrics.executionMs = performance.now() - start;
  }
  // M4: changes are collected per microtask; each query evaluates a bundle once and notifies its subscribers at most once.
  // An entity keeps its first old and its latest next info, so no ID is lost and the order inside a bundle does not matter.
  changed({ id, old, next }) {
    const known = this.pending.get(id);
    this.pending.set(id, known ? { id, old: known.old, next } : { id, old, next });
    if (this.flushQueued) return;
    this.flushQueued = true; Promise.resolve().then(() => this.flush());
  }
  flush() {
    this.flushQueued = false;
    if (!this.pending.size) return;
    const changes = [...this.pending.values()]; this.pending.clear();
    for (const query of [...this.cache.values()]) {
      if (query.smart) {
        if (typeof query.smart.changedBatch === 'function') query.smart.changedBatch(query, changes);
        else for (const change of changes) query.smart.changed(query, change);
        continue;
      }
      const ids = changes.filter(({ old, next }) => query.include.some(rule => rule.guard(old) || rule.guard(next))).map(change => change.id);
      if (ids.length) this.calculate(query, ids); else this.core.metrics.queriesSkipped++;
    }
    this.schedule();
  }
  refresh() { this.pending.clear(); for (const query of this.cache.values()) this.calculate(query); this.schedule(); }
  subscribe(query, fn) {
    if (typeof fn !== 'function') throw new Error('A query subscriber must be a function');
    if (!this.cache.has(query.key)) { this.cache.set(query.key, query); this.calculate(query); }
    query = this.cache.get(query.key);
    query.subscribers.add(fn);
    try { fn(query.result); } catch (error) { console.warn('Busch Core subscriber failed', error?.name); }
    query.smart?.startTemplate(query);
    this.schedule();
    let active = true;
    return () => { if (!active) return; active = false; query.subscribers.delete(fn); if (!query.subscribers.size) { query.smart?.stop(query); this.cache.delete(query.key); } this.schedule(); };
  }
  schedule() {
    let deadline = Infinity;
    for (const query of this.cache.values()) if (query.subscribers.size) deadline = Math.min(deadline, query.nextDeadline);
    if (this.timer !== null && this.deadline === deadline) return;
    if (this.timer !== null) clearTimeout(this.timer); this.timer = null; this.deadline = deadline;
    if (Number.isFinite(deadline)) this.timer = setTimeout(() => {
      this.timer = null; const now = Date.now();
      for (const query of this.cache.values()) if (query.subscribers.size && query.nextDeadline <= now) this.calculate(query);
      this.schedule();
    }, Math.min(2147483647, Math.max(1, deadline - Date.now())));
  }
  stop() { this.pending.clear(); for (const query of this.cache.values()) query.smart?.stop(query); if (this.timer !== null) clearTimeout(this.timer); this.timer = null; }
}
class BuschCardsCore {
  constructor() {
    this.apiVersion = "1.0"; this.version = BUSCH_CORE_STAMP.version; this.sourceHash = BUSCH_CORE_STAMP.sourceHash; this.bundle = "unknown"; this.conflicts = []; this.index = new BuschEntityIndex(); this.metrics = { stateUpdates: 0, queriesSkipped: 0, queriesRecalculated: 0, resultChanges: 0, domRenders: null, structuralBuilds: 0 };
    this.registry = new BuschRegistryCache(null, (name, map) => {
      this.index[name === "entity" ? "registry" : name === "device" ? "devices" : name === "area" ? "areas" : name === "floor" ? "floors" : "labels"] = map;
      this.lastErrors.delete(name);
      // #641: Mehrere Registerladungen bauen den Index höchstens einmal je Mikrotask neu.
      if (!this._rebuildQueued) { this._rebuildQueued = true; Promise.resolve().then(() => { this._rebuildQueued = false; this.index.rebuild(); this.engine?.refresh(); }); }
      this.notifyRegistry();
    });
    this._listeners = new Set(); this._deviceListeners = new Map(); this._dirtyDevices = new Set(); this.lastErrors = new Map(); this.unsubscribers = []; this.generation = 0; this.users = 0;
    this.ready = Promise.resolve(); this.engine = new BuschQueryEngine(this);
  }
  notifyRegistry() {
    if (this._notifyQueued) return;
    this._notifyQueued = true; Promise.resolve().then(() => {
      this._notifyQueued = false;
      for (const listener of this._listeners) { try { listener(); } catch (error) { console.warn("Busch Core registry listener failed", error?.name); } }
    });
  }
  get entities() { return this.index.entities; }
  get devices() { return this.index.devices; }
  get areas() { return this.index.areas; }
  get floors() { return this.index.floors; }
  get labels() { return this.index.labels; }
  getEntity(id) { const entity = this.entities.get(id); if (this._track) this._track.add(entity?.device_id || "#" + id); return entity; }
  getDevice(id) { return this.devices.get(id); }
  getDeviceEntities(id) { if (this._track) this._track.add(id); return [...(this.index.indices.device.get(id) || [])].map(entity => this.entities.get(entity)); }
  // #641: Merkt sich, welche Geräte/Entitäten fn() über getEntity/getDeviceEntities liest; unchanged() prüft deren Versionen.
  track(fn) {
    const outer = this._track, read = new Set(); this._track = read;
    try { fn(); } finally { this._track = outer; if (outer) for (const key of read) outer.add(key); }
    return { epoch: this.index.epoch, versions: [...read].map(key => [key, this.index.devVersion.get(key) || 0]) };
  }
  unchanged(deps) { return !!deps && deps.versions.length > 0 && deps.epoch === this.index.epoch && deps.versions.every(([key, version]) => (this.index.devVersion.get(key) || 0) === version); }
  seed(hass) {
    this.index.registry = buschCoreMap(hass.entities, "entity_id"); this.index.devices = buschCoreMap(hass.devices, "id");
    this.index.areas = buschCoreMap(hass.areas, "area_id"); this.index.floors = buschCoreMap(hass.floors, "floor_id");
    this.index.states = new Map(Object.entries(hass.states || {})); this.index.rebuild(); this._states = hass.states;
    this._display = [hass.entities, hass.devices, hass.areas, hass.floors]; this._shown = this._display; this.engine?.refresh();
  }
  attach(hass) {
    if (!hass) return;
    const identity = hass.connection || hass;
    if (this.connection === identity) {
      const languageChanged = this._language !== buschCoreKey(hass.locale || hass.language);
      this.hass = hass; this.registry.hass = hass; this._language = buschCoreKey(hass.locale || hass.language);
      if (languageChanged) this.engine.refresh();
      // Registries follow their own events; without them the display registries of the frontend are the source.
      if (!this._registryLive && [hass.entities, hass.devices, hass.areas, hass.floors].some((value, index) => value !== this._display[index])) this.seed(hass);
      else if (this._registryLive) this.checkDisplay(hass);
      // M10: one state source. Until the entity stream delivers, hass.states (compared by reference); then the stream alone.
      if (!this.streaming && this._states !== hass.states) this.syncStates(hass.states || {});
      return;
    }
    this.dispose(); this.index.labels = new Map(); this.lastErrors.clear(); this.connection = identity; this.hass = hass; this.registry.hass = hass; this._language = buschCoreKey(hass.locale || hass.language); this.seed(hass);
    const generation = this.generation;
    const connection = hass.connection;
    this.subscribeEntities(connection, generation);
    if (typeof connection?.subscribeEvents === "function") {
      this._registryLive = true;
      const subscribe = (type, callback) => {
        return Promise.resolve(connection.subscribeEvents(event => { if (generation === this.generation) callback(event); }, type)).then(unsubscribe => {
          if (generation !== this.generation) unsubscribe(); else this.unsubscribers.push(unsubscribe);
        }).catch(() => { if (generation === this.generation) this._registryLive = false; });
      };
      for (const name of Object.keys(BUSCH_REGISTRY_IDS)) subscribe(`${name}_registry_updated`, event => {
        this._dirtyRegistries ||= new Set(); this._dirtyEntities ||= new Map();
        // M11: an entity event with a known action and id updates only that entry; anything else loads the full list.
        const data = event?.data;
        if (name === "entity" && ["create", "update", "remove"].includes(data?.action) && typeof data.entity_id === "string") {
          if (typeof data.old_entity_id === "string" && data.old_entity_id !== data.entity_id) this._dirtyEntities.set(data.old_entity_id, "remove");
          this._dirtyEntities.set(data.entity_id, data.action);
        } else this._dirtyRegistries.add(name);
        if (this._registryTimer) return;
        this._registryTimer = setTimeout(() => {
          this._registryTimer = null; const names = [...this._dirtyRegistries], entries = [...this._dirtyEntities]; this._dirtyRegistries.clear(); this._dirtyEntities.clear();
          if (entries.length && !names.includes("entity")) this.refreshEntityEntries(entries);
          this.refreshRegistries(names, true);
        }, 50);
      });
      if (typeof connection.addEventListener === "function") {
        // After a reconnect the socket library resubscribes subscribe_entities; its next message is a full state again.
        // M11: loaded registries stay. Only a load that was in flight or failed starts again; the others wait until the
        // frontend hands over display registries with other content (checkDisplay), as their events may have been missed.
        const onReady = () => {
          if (generation !== this.generation) return;
          this._entitiesFull = true; this.subscribeEntities(connection, generation);
          const names = Object.keys(BUSCH_REGISTRY_IDS).filter(name => this._refreshing.has(name) || this.lastErrors.has(name) || !this.registry.promises.has(name));
          for (const name of names) { this.registry.invalidate(name); this._refreshing.delete(name); this._queuedRefresh?.delete(name); }
          this._staleDisplay = this._shown ? [...this._shown] : null; this._staleLabels = !!this._staleDisplay;
          this.ready = this.refreshRegistries(names);
          this.smart?.retryTemplates(); return this.ready;
        };
        connection.addEventListener("ready", onReady);
        this.unsubscribers.push(() => connection.removeEventListener?.("ready", onReady));
      }
    }
    this.ready = typeof hass.callWS === "function" ? this.refreshRegistries() : Promise.resolve();
  }
  // M11: the first new display registry after a reconnect is the frontend's fresh copy. A registry loads its full list
  // only when that copy differs in content from the one seen before the reconnect; labels follow once with any change.
  checkDisplay(hass) {
    const shown = [hass.entities, hass.devices, hass.areas, hass.floors], stale = this._staleDisplay, names = [];
    this._shown = shown;
    if (!stale) return;
    ["entity", "device", "area", "floor"].forEach((name, index) => {
      if (stale[index] === null || shown[index] === stale[index]) return;
      if (!buschCoreSameRows(stale[index], shown[index])) names.push(name);
      stale[index] = null;
    });
    if (names.length && this._staleLabels) { names.push("label"); this._staleLabels = false; }
    if (stale.every(value => value === null)) this._staleDisplay = null;
    if (names.length) this.refreshRegistries(names, true);
  }
  // M11: fields the cards read from the full entity registry that hass.entities (display registry) lacks:
  // unique_id (FRITZ and Unraid roles), disabled_by (the display list leaves disabled entities out), hidden_by (display
  // has only a flag), config_entry_id (index, integration rule, Unraid entry) and name (display falls back to the
  // original name). So the core keeps the full entries; an entity event fetches only its entry with
  // config/entity_registry/get (no admin needed, like list). Removals are applied locally; many changes at once,
  // an in-flight full list or a failed get fall back to the full list as before.
  refreshEntityEntries(entries) {
    if (entries.length > 25 || this._refreshing?.has("entity") || typeof this.hass?.callWS !== "function") return this.refreshRegistries(["entity"], true);
    const generation = this.generation, hass = this.hass;
    return Promise.all(entries.map(([id, action]) => {
      if (action === "remove") { this.applyEntityEntry(id, null); return null; }
      this.registry.requests.entity_get = (this.registry.requests.entity_get || 0) + 1;
      return Promise.resolve().then(() => hass.callWS({ type: "config/entity_registry/get", entity_id: id })).then(entry => {
        if (generation !== this.generation) return;
        if (!entry || typeof entry !== "object" || entry.entity_id !== id) throw new Error("Invalid entity registry entry");
        this.applyEntityEntry(id, entry);
      }, error => {
        if (generation !== this.generation) return;
        if (error?.code === "not_found") this.applyEntityEntry(id, null); else throw error;
      }).catch(() => { if (generation === this.generation) return this.refreshRegistries(["entity"], true); });
    }));
  }
  // One entry into a new registry map (its identity marks a registry change for caches) and the index; queries get it
  // bundled through engine.changed, registry listeners once per microtask.
  applyEntityEntry(id, entry) {
    const registry = new Map(this.index.registry);
    if (entry) registry.set(id, entry); else if (!registry.delete(id)) return;
    this.index.registry = registry; this.applyState(id, this.index.states.get(id)); this.notifyDevices(); this.notifyRegistry();
  }
  // M10: compressed subscribe_entities; its first message is the full state, so no get_states is needed. A rejected
  // subscription leaves hass.states as the source and is tried again at the next ready.
  subscribeEntities(connection, generation) {
    if (this._entitiesActive || typeof connection?.subscribeMessage !== "function") return;
    this._entitiesActive = true; this._entitiesFull = true;
    Promise.resolve().then(() => connection.subscribeMessage(message => { if (generation === this.generation) this.applyEntities(message); }, { type: "subscribe_entities" })).then(unsubscribe => {
      if (generation !== this.generation) unsubscribe(); else this.unsubscribers.push(unsubscribe);
    }).catch(error => { if (generation === this.generation) { this._entitiesActive = false; this.streaming = false; this.lastErrors.set("states", error); } });
  }
  // True when the index is current for this hass: fed by the entity stream, or synced with exactly its states.
  // Cards may then trust track/unchanged (Unraid #641 guard, device card M15).
  synced(hass) { return !!hass && this.connection === (hass.connection || hass) && (!!this.streaming || this._states === hass.states); }
  // M10: one subscribe_entities message (a: added/full, c: changed with +/-, r: removed), decoded like
  // home-assistant-js-websocket does for hass.states. A full message replaces the index; equal states keep their object.
  applyEntities(message) {
    if (!message || typeof message !== "object") return;
    const known = this.index.states, next = new Map(), full = this._entitiesFull, added = message.a || {};
    const iso = seconds => new Date(seconds * 1000).toISOString();
    this._entitiesFull = false;
    for (const id in added) {
      const row = added[id], previous = known.get(id);
      const last_changed = iso(row.lc), last_updated = row.lu ? iso(row.lu) : last_changed;
      const context = typeof row.c === "string" ? { id: row.c, parent_id: null, user_id: null } : row.c;
      if (previous && previous.state === row.s && previous.last_changed === last_changed && previous.last_updated === last_updated && previous.context?.id === context?.id) continue;
      next.set(id, { entity_id: id, state: row.s, attributes: row.a || {}, context, last_changed, last_updated });
    }
    if (full) for (const id of known.keys()) if (!(id in added)) next.set(id, null);
    if (Array.isArray(message.r)) for (const id of message.r) next.set(id, null);
    for (const id in message.c || {}) {
      const previous = next.has(id) ? next.get(id) : known.get(id);
      if (!previous) continue;
      const { "+": add, "-": remove } = message.c[id] || {}, state = { ...previous };
      const attributes = add?.a || remove?.a ? { ...previous.attributes } : previous.attributes;
      if (add) {
        if (add.s !== undefined) state.state = add.s;
        if (add.c) state.context = typeof add.c === "string" ? { ...previous.context, id: add.c } : { ...previous.context, ...add.c };
        if (add.lc) state.last_updated = state.last_changed = iso(add.lc); else if (add.lu) state.last_updated = iso(add.lu);
        if (add.a) Object.assign(attributes, add.a);
      }
      if (remove?.a) for (const key of remove.a) delete attributes[key];
      state.attributes = attributes; next.set(id, state);
    }
    this.streaming = true; this.lastErrors.delete("states");
    for (const [id, state] of next) this.applyState(id, state || undefined);
    this.notifyDevices();
  }
  // Fallback without the stream (and until its first message): one pass over the new states object (Map lookups, no id
  // set); removed ids are searched only when fewer known ids were seen. Every change goes through engine.changed (M4).
  syncStates(states) {
    const known = this.index.states, ids = [];
    let seen = 0;
    for (const id in states) {
      const state = states[id], previous = known.get(id);
      if (previous !== undefined) seen++;
      if (previous !== state) ids.push(id);
    }
    if (seen < known.size) for (const id of known.keys()) if (states[id] === undefined) ids.push(id);
    this._states = states;
    for (const id of ids) this.applyState(id, states[id]);
    this.notifyDevices();
  }
  // One state change into the index; queries get it bundled per microtask through engine.changed (M4).
  applyState(id, state) {
    this.metrics.stateUpdates++; const change = this.index.update(id, state); this.engine?.changed(change);
    for (const device of [change.old?.device_id, change.next?.device_id]) if (device && this._deviceListeners.has(device)) this._dirtyDevices.add(device);
  }
  updateState(id, state) { this.applyState(id, state); this.notifyDevices(); }
  notifyDevices() {
    if (this._dirtyDevices.size && !this._deviceNotifyQueued) {
      this._deviceNotifyQueued = true;
      Promise.resolve().then(() => {
        this._deviceNotifyQueued = false; const ids = [...this._dirtyDevices]; this._dirtyDevices.clear();
        for (const device of ids) for (const listener of this._deviceListeners.get(device) || []) { try { listener(); } catch (error) { console.warn("Busch Core device listener failed", error?.name); } }
      });
    }
  }
  watchDevice(deviceId, callback) {
    if (!this._deviceListeners.has(deviceId)) this._deviceListeners.set(deviceId,new Set());
    const listeners = this._deviceListeners.get(deviceId); listeners.add(callback);
    return () => { listeners.delete(callback); if (!listeners.size && this._deviceListeners.get(deviceId) === listeners) this._deviceListeners.delete(deviceId); };
  }
  refreshRegistries(names = Object.keys(BUSCH_REGISTRY_IDS), afterPending = false) {
    const generation = this.generation;
    this._refreshing ||= new Map(); this._queuedRefresh ||= new Set();
    return Promise.all(names.map(name => {
      if (this._refreshing.has(name)) {
        if (afterPending) this._queuedRefresh.add(name);
        return this._refreshing.get(name);
      }
      if (this.registry.promises.has(name)) this.registry.invalidate(name);
      const pending = this.registry.load(name).catch(error => {
        if (generation === this.generation) { this.lastErrors.set(name, error); for (const listener of this._listeners) { try { listener(); } catch (listenerError) { console.warn("Busch Core registry listener failed", listenerError?.name); } } }
        return null;
      }).finally(() => {
        if (generation !== this.generation || this._refreshing.get(name) !== pending) return;
        this._refreshing.delete(name);
        if (this._queuedRefresh.delete(name)) return this.refreshRegistries([name]);
      });
      this._refreshing.set(name, pending); return pending;
    }));
  }
  loadEntityRegistry() { return this.registry.load("entity"); }
  loadDeviceRegistry() { return this.registry.load("device"); }
  loadAreaRegistry() { return this.registry.load("area"); }
  loadFloorRegistry() { return this.registry.load("floor"); }
  loadLabelRegistry() { return this.registry.load("label"); }
  watch(callback) { this._listeners.add(callback); return () => this._listeners.delete(callback); }
  // #641: Freigabe erst nach 30 s Schonfrist; ein neues retain() bricht sie ab (erneutes Öffnen des Kartenwählers holt sonst wieder alles).
  retain(hass) {
    if (this._releaseTimer) { clearTimeout(this._releaseTimer); this._releaseTimer = null; } this.attach(hass); this.users++; let released = false;
    return () => {
      if (released) return; released = true;
      if (--this.users <= 0) { if (this._releaseTimer) clearTimeout(this._releaseTimer); this._releaseTimer = setTimeout(() => { this._releaseTimer = null; if (this.users <= 0) this.dispose(); }, 30000); }
    };
  }
  query(spec) { return this.engine.query(spec); }
  smartQuery(spec, scopeDeviceId) { this.smart ||= new BuschSmartQueries(this); return this.smart.query(spec, scopeDeviceId); }
  subscribe(query, callback) { return this.engine.subscribe(query, callback); }
  debugSnapshot() { return { version: this.version, sourceHash: this.sourceHash, bundle: this.bundle, conflicts: this.conflicts.map(entry => ({ ...entry })), ...this.metrics, entities: this.entities.size, devices: this.devices.size, registryRequests: { ...this.registry.requests }, errors: [...this.lastErrors.keys()] }; }
  dispose() {
    if (this._releaseTimer) { clearTimeout(this._releaseTimer); this._releaseTimer = null; } this.generation++; for (const unsubscribe of this.unsubscribers.splice(0)) Promise.resolve(unsubscribe()).catch(() => {});
    this._registryLive = false; this.streaming = false; this._entitiesActive = false; this._entitiesFull = false; this.connection = null; this.registry.clear(); this._refreshing = new Map(); this._queuedRefresh = new Set();
    if (this._registryTimer) clearTimeout(this._registryTimer); this._registryTimer = null; this._dirtyRegistries?.clear(); this._dirtyEntities?.clear(); this._staleDisplay = null; this._shown = null; this._dirtyDevices.clear(); this.engine?.stop();
  }
}
let buschCoreConflictReported = false;
// bundleName: the calling bundle (e.g. "busch-cards"); the creating bundle is kept on the core, a conflict names both.
function ensureBuschCore(requiredApiVersion = 1, bundleName = "unknown") {
  const major = Number(String(requiredApiVersion).split(".")[0]);
  if (major !== 1) throw new Error(`Busch Cards Core API ${major} is incompatible with API 1 / ist mit API 1 nicht kompatibel.`);
  let core = globalThis[BUSCH_CORE_KEY];
  if (!core) { core = globalThis[BUSCH_CORE_KEY] = new BuschCardsCore(); core.bundle = String(bundleName); }
  if (Number(String(core.apiVersion).split(".")[0]) !== major) throw new Error("Busch Cards Core API mismatch / inkompatible API-Version.");
  // The first loaded core stays (cards already hold it); a different one is reported once per bundle.
  if (core.sourceHash !== BUSCH_CORE_STAMP.sourceHash && !buschCoreConflictReported) {
    buschCoreConflictReported = true;
    // A core before 1.5.1 has no bundle/conflicts fields; the warning still names what is known.
    if (Array.isArray(core.conflicts)) core.conflicts.push({ bundle: String(bundleName), version: BUSCH_CORE_STAMP.version, sourceHash: BUSCH_CORE_STAMP.sourceHash });
    console.warn(`Busch Core ${BUSCH_CORE_STAMP.version} (${BUSCH_CORE_STAMP.sourceHash}) from ${bundleName} differs from the loaded core ${core.version} (${core.sourceHash || "unknown"}) from ${core.bundle || "unknown"}; keeping the loaded core. Update busch-cards and ha-unraid-cards together.`);
  }
  return core;
}

// auto-entities 1.16.1 compatibility semantics, adapted for Busch's shared index.
// Upstream: https://github.com/thomasloven/lovelace-auto-entities
// Attribution and MIT permission notice follow this compatibility section.
// M50: one compiled RegExp per pattern string; patterns come from card configs, so the map stays small and is bounded.
const BUSCH_SMART_REGEX = new Map();
function buschSmartRegex(source) {
  let regex = BUSCH_SMART_REGEX.get(source);
  if (!regex) { regex = new RegExp(source); if (BUSCH_SMART_REGEX.size >= 256) BUSCH_SMART_REGEX.clear(); BUSCH_SMART_REGEX.set(source, regex); }
  return regex;
}
// Comparison operators in upstream order, built once instead of per call (M50).
const BUSCH_SMART_OPS = Object.entries({'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b,'<':(a,b)=>a<b,'>':(a,b)=>a>b,'!':(a,b)=>a!==b,'=':(a,b)=>a===b});
function buschSmartMatch(value, pattern, now = Date.now()) {
  const checks = [];
  if (typeof pattern === 'string') {
    if (pattern.startsWith('$$')) { pattern = pattern.slice(2); value = JSON.stringify(value); }
    if ((pattern.startsWith('/') && pattern.endsWith('/')) || pattern.includes('*')) {
      if (!pattern.startsWith('/')) pattern = '/^' + pattern.replace(/\*/g, '.*') + '$/';
      const regex = buschSmartRegex(pattern.slice(1, -1));
      checks.push(v => typeof v === 'string' && regex.test(v));
    }
    const age = /([mhd])\s+ago\s*$/i.exec(pattern);
    if (age) {
      pattern = pattern.replace(age[0], '');
      value = (now - new Date(value).getTime()) / 60000 / (age[1] === 'h' ? 60 : age[1] === 'd' ? 1440 : 1);
    }
    // Deliberately independent: upstream's overlapping != / ! comparisons
    // and unescaped glob punctuation are part of the imported config contract.
    for (const [op, test] of BUSCH_SMART_OPS) if (pattern.startsWith(op)) {
      const limit = parseFloat(pattern.slice(op.length)); checks.push(v => test(parseFloat(v), limit));
    }
  }
  return value !== undefined && (value === pattern || checks.some(fn => fn(value)));
}
function buschSmartContext(core, id) {
  const info = core.entities.get(id), entity = info?.registry;
  const state = core.index.states.get(id);
  const device = core.devices.get(entity?.device_id);
  const area = core.areas.get(entity?.area_id) || core.areas.get(device?.area_id);
  const floor = core.floors.get(area?.floor_id);
  return {info, entity, state, device, area, floor};
}
function buschSmartPath(value, path, valueOutput = false) {
  if (valueOutput && value && Object.hasOwn(value, String(path))) return value[String(path)];
  return String(path).split(valueOutput ? /[.:]/ : ':').reduce((obj, key) => obj?.[key], value);
}
function buschSmartFilter(core, rule, id, now = Date.now()) {
  if (typeof id !== 'string') id = id?.entity;
  const {entity, state, device, area, floor} = buschSmartContext(core, id);
  if (!state) return false;
  const entries = Object.entries(rule).map(([key,value]) => [key.trim().split(' ')[0].trim(),value]).filter(([key]) => !['type','options','sort'].includes(key));
  if (!entries.length) return false;
  return entries.every(([key,value]) => {
    const match = v => buschSmartMatch(v,value,now);
    switch (key) {
      case 'domain': return match(id.split('.')[0]);
      case 'entity_id': return match(id);
      case 'state': return match(state.state) || match(core.hass.formatEntityState(state));
      case 'name': return match(state.attributes?.friendly_name);
      case 'group': return !!core.index.states.get(value)?.attributes?.entity_id?.includes(id);
      case 'attributes': return Object.entries(value).every(([k,v]) => buschSmartMatch(buschSmartPath(state.attributes,k.split(' ')[0]),v,now));
      case 'not': return !buschSmartFilter(core,value,id,now);
      case 'and': return value.every(v => buschSmartFilter(core,v,id,now));
      case 'or': return value.some(v => buschSmartFilter(core,v,id,now));
      case 'device': return !!device && (match(device.id) || match(device.name_by_user) || match(device.name));
      case 'device_manufacturer': return !!device && match(device.manufacturer);
      case 'device_model': return !!device && match(device.model);
      case 'area': return !!entity && !!area && (match(area.name) || match(area.area_id));
      case 'floor': return !!entity && !!floor && (match(floor.name) || match(floor.floor_id));
      case 'level': return !!entity && !!floor && match(floor.level);
      case 'entity_category': return !!entity && match(entity.entity_category);
      case 'hidden_by': return !!entity && match(entity.hidden_by);
      case 'integration': return !!entity && (match(entity.platform) || match(entity.config_entry_id));
      case 'label': {
        if (!entity?.labels) return false;
        const labelMatch = label => match(label) || match(core.labels.get(label)?.name);
        return entity.labels.some(labelMatch) || !!device && device.labels.some(labelMatch);
      }
      case 'last_changed': case 'last_updated': case 'last_triggered':
        return buschSmartMatch(key === 'last_triggered' ? state.attributes.last_triggered : state[key], /([mhd])\s+ago\s*$/i.test(value) ? value : value + 'm ago',now);
      default: return false;
    }
  });
}
function buschSmartCompare(a,b,sort) {
  const [lt,gt] = sort.reverse ? [1,-1] : [-1,1];
  if (sort.ignore_case) { a=a?.toLowerCase?.()??a; b=b?.toLowerCase?.()??b; }
  if (sort.numeric && !(isNaN(parseFloat(a)) && isNaN(parseFloat(b)))) {
    a=isNaN(parseFloat(a))?undefined:parseFloat(a); b=isNaN(parseFloat(b))?undefined:parseFloat(b);
  }
  if (a===undefined && b===undefined) return 0;
  if (a===undefined) return gt;
  if (b===undefined) return lt;
  if (sort.numeric) return a===b?0:a<b?lt:gt;
  if (sort.ip) {
    const aa=a.split('.'),bb=b.split('.');
    return (sort.reverse?-1:1) * ([0,1,2,3].map(i=>buschSmartCompare(aa[i],bb[i],{numeric:true})).find(v=>v!==0)||0);
  }
  return (sort.reverse?-1:1)*String(a).localeCompare(String(b),undefined,sort);
}
function buschSmartSort(core, rows, sort) {
  const methods = ['none','domain','entity_id','friendly_name','name','device','device_name','area','state','attribute','last_changed','last_updated','last_triggered'];
  if (!sort?.method || !methods.includes(sort.method)) return rows;
  const method = {...sort};
  if (['last_changed','last_updated','last_triggered'].includes(method.method)) method.numeric=true;
  const prepare = row => {
    const {state,device,area}=buschSmartContext(core,row.entity);
    switch(method.method) {
      case 'none': return 0;
      case 'domain': return state?.entity_id?.split('.')[0];
      case 'entity_id': return state?.entity_id;
      case 'friendly_name': case 'name': return state?.attributes?.friendly_name || state?.entity_id?.split('.')[1];
      case 'device': case 'device_name': return device?.name_by_user??device?.name;
      case 'area': return area?.name;
      case 'state': return state?.state;
      case 'attribute': return method.attribute?.split(':').reduce((v,k)=>v?.[k],state?.attributes);
      default: { const value=method.method==='last_triggered'?state?.attributes?.last_triggered:state?.[method.method]; return value?new Date(value).getTime():undefined; }
    }
  };
  return rows.map(row=>({row,key:prepare(row)})).sort((a,b)=>buschSmartCompare(a.key,b.key,method)).map(x=>x.row);
}
function buschSmartPage(rows, sort) {
  if (!sort?.count && !sort?.first) return rows;
  const first=sort.first??0;return rows.slice(first,first+(sort.count??Infinity));
}
function buschSmartProcess(core, row, id) {
  const {entity,device,area,state}=buschSmartContext(core,id);
  let text=JSON.stringify(row).replace(/this.entity_id/g,id);
  if (row.eval_js === true) {
    const evaluate=new Function('entity_id','entity','device','area','state','"use strict"; return (String.raw`'+text+'`);');
    try { text=evaluate(id,entity?.name_by_user??entity?.name,device?.name_by_user??device?.name,area?.name_by_user??area?.name,state); }
    catch(error) { return {error:error.message}; }
  }
  return JSON.parse(text);
}
function buschSmartValueKey(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array:['+value.map(buschSmartValueKey).join(',')+']';
  if (typeof value === 'object') return 'object:{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+buschSmartValueKey(value[k])).join(',')+'}';
  return typeof value+':'+JSON.stringify(value);
}
function buschSmartUnique(rows, unique) {
  if (!unique) return rows;
  const seen=new Set();return rows.filter(row=>{const key=unique==='entity'?row.entity:buschSmartValueKey(row);if(seen.has(key))return false;seen.add(key);return true;});
}
function buschSmartResult(core, config, templateRows = [], matchedIncludes = null, trace = null) {
  if(trace)Object.assign(trace,{rows:[],missing:0,duplicates:0,projected:0,output:0,truncated:false});
  const record=entry=>{if(!trace)return;if(trace.rows.length<100)trace.rows.push(entry);else trace.truncated=true;};
  const format=row=>!row?null:typeof row==='string'?{entity:row.trim()}:row;
  const contexts=new Map();
  let rows=[...(config.entities||[]),...(templateRows||[])].map(format).filter(Boolean);
  for (const [index,rule] of (config.filter?.include||[]).entries()) {
    if (rule.type!==undefined) { rows.push(rule);continue; }
    const ids=matchedIncludes?.[index]??[...core.index.states.keys()].filter(id=>buschSmartFilter(core,rule,id));
    const add=buschSmartPage(buschSmartSort(core,Array.from(ids,id=>({entity:id})),rule.sort),rule.sort);
    rows.push(...add.map(row=>{const processed=buschSmartProcess(core,{...row,...rule.options},row.entity);contexts.set(processed,row.entity);return processed;}));
  }
  rows=rows.filter(row=>!(config.filter?.exclude||[]).some(rule=>buschSmartFilter(core,rule,row.entity)));
  if (!config.value) return buschSmartPage(buschSmartUnique(buschSmartSort(core,config.unique_values?buschSmartUnique(rows,true):rows,config.sort),config.unique),config.sort);
  rows=buschSmartUnique(rows,config.unique);
  const seen=new Set(), projected=[];
  for (const row of rows) {
    const sourceId=contexts.get(row)??row.entity;
    const {entity,state}=buschSmartContext(core,sourceId);
    const type=config.value.type||'entity_id';
    let value=type==='entity_id'?sourceId:type==='device_id'?entity?.device_id:buschSmartPath(state?.attributes,config.value.attribute??config.value.path??'',true);
    if (value===undefined || value===null) {
      if (config.value.missing!=='null' && config.value.missing!==null) {if(trace){trace.missing++;record({source:sourceId,value:null,status:'missing'});}continue;}
      value=null;
    }
    const key=buschSmartValueKey(value);
    if(config.unique_values && seen.has(key)){if(trace){trace.duplicates++;record({source:sourceId,value,status:'duplicate'});}continue;}
    if(trace)record({source:sourceId,value,status:'limited'});seen.add(key);projected.push({entity:sourceId,value});
  }
  const selected=buschSmartPage(buschSmartSort(core,projected,config.sort),config.sort);
  if(trace){trace.projected=projected.length;trace.output=selected.length;const ids=new Set(selected.map(row=>row.entity));for(const row of trace.rows)if(row.status==='limited'&&ids.has(row.source))row.status='selected';}
  return selected.map(row=>row.value);
}

/*
MIT License

Copyright (c) 2019 Thomas Lovén

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

function buschSmartSnapshot(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(buschSmartSnapshot));
  if (value && typeof value === 'object') return Object.freeze(Object.fromEntries(Object.entries(value).map(([key,item])=>[key,buschSmartSnapshot(item)])));
  return value;
}
/* Smart Entities: shared incremental membership and final projection. */
function buschSmartPlan(rule) {
  const constraints = [], groups = new Set(), times = [];
  const walk = (node, safe = true) => {
    if (!node || typeof node !== 'object') return;
    for (const [raw, value] of Object.entries(node)) {
      const key = raw.trim().split(' ')[0];
      if (key === 'group') groups.add(value);
      if (key === 'and') { for (const child of value) walk(child, safe); }
      if (key === 'or') { for (const child of value) walk(child, false); }
      if (key === 'not') walk(value, false);
      if (safe && ['domain', 'integration', 'entity_id'].includes(key) && typeof value === 'string' && !value.startsWith('$$') && !/[*/<>=!]/.test(value)) constraints.push([key, value]);
      const time = (path, pattern) => {
        const text=String(pattern),match=text.match(/([mhd])\s+ago\s*$/i);
        const amount=match?parseFloat(text.slice(0,match.index).replace(/^\s*[<>=!]+/,'')):NaN;
        if (Number.isFinite(amount)) times.push({path,duration:amount*(match[1]==='h'?3600000:match[1]==='d'?86400000:60000)});
      };
      if (['last_changed','last_updated','last_triggered'].includes(key)) time(key === 'last_triggered' ? ['attributes',key] : [key], /[mhd]\s+ago\s*$/i.test(value) ? value : value + 'm ago');
      if (['state','entity_id','name'].includes(key)) time(key === 'name' ? ['attributes','friendly_name'] : [key], value);
      if (key === 'attributes') for (const [attr, pattern] of Object.entries(value || {})) time(['attributes',...attr.split(' ')[0].split(':')], pattern);
    }
  };
  walk(rule);
  return { constraints, groups, times, guard: info => !!info && constraints.every(([key,value]) => key === 'entity_id' ? info.entity_id === value : key === 'domain' ? info.domain === value : info.registry?.platform === value || info.registry?.config_entry_id === value) };
}
class BuschSmartQueries {
  constructor(core) { this.core = core; this.evalWarned = new Set(); }
  query(config, scopeDeviceId) {
    const copy = JSON.parse(JSON.stringify(config)), cacheSpec = {...copy};
    if (!copy.filter?.template) for (const key of ['type','card','card_param','item','item_param','else','show_empty','debug']) delete cacheSpec[key];
    // M69: eval_js stays for auto-entities compatibility; warn once per card config, also after the query was dropped.
    if ((copy.filter?.include||[]).some(rule=>rule.options?.eval_js===true)) { const configKey = buschCoreKey(cacheSpec); if (!this.evalWarned.has(configKey)) { this.evalWarned.add(configKey); console.warn('Busch Smart: eval_js executes JavaScript in the browser of every viewer of this dashboard; use only your own code.'); } }
    const key = 'smart:' + buschCoreKey(scopeDeviceId?{scopeDeviceId,spec:cacheSpec}:cacheSpec), engine = this.core.engine;
    if (engine.cache.has(key)) return engine.cache.get(key);
    const include = copy.filter?.include || [];
    const query = { key, scopeDeviceId, spec: copy, smart: this, javascript:(copy.filter?.include||[]).some(rule=>rule.options?.eval_js===true), include: include.map(buschSmartPlan), extraPlans:(copy.filter?.exclude||[]).map(buschSmartPlan), matched:include.map(()=>new Set()), subscribers:new Set(), result:Object.freeze([]), nextDeadline:Infinity, deadlines:new Map(), metrics:{calculations:0,evaluated:0,candidates:0,executionMs:0,projectionsSkipped:0}, templateRows:[], templateGeneration:0 };
    engine.cache.set(key,query); this.calculate(query); engine.evict(); return query;
  }
  candidates(plan, query) { return this.core.engine.candidates({lookups:query.scopeDeviceId?[...plan.constraints,['device',query.scopeDeviceId]]:plan.constraints}); }
  changed(query, change) { return this.changedBatch(query, [change]); }
  changedBatch(query, changes) {
    const plans = [...query.include,...query.extraPlans];
    if (query.javascript || changes.some(change=>plans.some(p=>p.groups.has(change.id)))) return this.calculate(query);
    const statics = new Set([...(query.spec.entities||[]),...query.templateRows].map(row=>typeof row==='string'?row.trim():row?.entity));
    const ids = [];
    for (const {id,old,next} of changes) {
      if (query.scopeDeviceId && ![old,next].some(info=>info?.device_id===query.scopeDeviceId)) continue;
      if (query.include.some(p=>p.guard(old)||p.guard(next)) || statics.has(id)) ids.push(id);
    }
    if (ids.length) this.calculate(query,ids); else this.core.metrics.queriesSkipped++;
  }
  calculate(query, ids) {
    try { return this.compute(query, ids); } catch (error) { query.error=error; this.notify(query); }
  }
  compute(query, ids) {
    const start=performance.now(),now=Date.now(); query.metrics.calculations++;this.core.metrics.queriesRecalculated++;
    let touched=new Set();
    // M50: ids that were a match before this change; with the matches after it they decide whether the result can change.
    const members=ids&&!query.error?new Set(ids.filter(id=>query.matched.some(set=>set.has(id)))):null;
    for (const [index,rule] of (query.spec.filter?.include||[]).entries()) {
      if (rule.type !== undefined) continue;
      const plan=query.include[index], candidates=ids || this.candidates(plan,query);
      if (!ids) query.matched[index].clear();
      for (const id of candidates) {
        if (!plan.guard(this.core.getEntity(id)) || (query.scopeDeviceId&&this.core.getEntity(id)?.device_id!==query.scopeDeviceId)) { query.matched[index].delete(id);continue; }
        touched.add(id);query.metrics.evaluated++;
        if (buschSmartFilter(this.core,rule,id,now)) query.matched[index].add(id);else query.matched[index].delete(id);
      }
    }
    if (!ids) query.deadlines.clear();
    // Plan every possible age boundary, including excluded and currently absent matches.
    // include/extraPlans are fixed when the query is created (M50: no per-event allocation).
    const timed=query.timed||=[...query.include,...query.extraPlans].filter(p=>p.times.length);
    for(const id of ids || new Set([...touched,...[...(query.spec.entities||[]),...query.templateRows].map(e=>typeof e==='string'?e.trim():e.entity)])) {
      let deadline=Infinity;const info=this.core.getEntity(id);
      for(const plan of timed) if(plan.guard(info)) for(const time of plan.times) {
        const stamp=time.path.reduce((v,k)=>v?.[k],info?.stateObject), boundary=new Date(stamp).getTime()+time.duration;
        for(const at of [boundary,boundary+1]) if(at>now) deadline=Math.min(deadline,at);
      }
      if(Number.isFinite(deadline))query.deadlines.set(id,deadline);else query.deadlines.delete(id);
    }
    query.nextDeadline=Infinity;for(const at of query.deadlines.values())query.nextDeadline=Math.min(query.nextDeadline,at);
    query.metrics.candidates=touched.size;
    // M50: no match before and after, and no static or template row: the projection cannot change, skip it.
    if(members&&!ids.some(id=>members.has(id)||query.matched.some(set=>set.has(id)))){
      const isStatic=id=>(query.spec.entities||[]).some(row=>(typeof row==='string'?row.trim():row?.entity)===id)||query.templateRows.some(row=>(typeof row==='string'?row.trim():row?.entity)===id);
      if(!ids.some(isStatic)){query.metrics.projectionsSkipped++;query.metrics.executionMs=performance.now()-start;if(query.subscribers.size)this.startTemplate(query);return;}
    }
    try {
      const result=buschSmartResult(this.core,query.spec,query.templateRows,query.matched.map(set=>[...set].sort((a,b)=>this.core.index.order.get(a)-this.core.index.order.get(b))));
      const signature=buschCoreKey(result);
      if(signature!==query.signature || query.error){query.signature=signature;query.result=buschSmartSnapshot(result);query.error=query.templateError||null;this.notify(query);}
    }catch(error){query.error=error;this.notify(query);}
    query.metrics.executionMs=performance.now()-start;
    if(query.subscribers.size)this.startTemplate(query);
  }
  notify(query){this.core.metrics.resultChanges++;for(const fn of query.subscribers){try{fn(query.result);}catch(error){console.warn('Busch Smart subscriber failed',error?.name);}}}
  startTemplate(query){
    const template=query.spec.filter?.template;
    if(!template || query.templateActive || query.templateRetry || !/\{[{%#]/.test(template))return;
    query.templateActive=true;const generation=++query.templateGeneration;
    const connection=this.core.hass?.connection;
    if(typeof connection?.subscribeMessage!=='function'){query.error=query.templateError=new Error('template_unavailable');this.notify(query);return;}
    Promise.resolve().then(()=>connection.subscribeMessage(message=>{
      if(generation!==query.templateGeneration)return;
      if(message.error){query.error=query.templateError=new Error('template_error');this.notify(query);return;}
      query.templateError=null;query.templateAttempts=0;const raw=message.result;query.templateRows=typeof raw==='string'?raw.split(/[\s,]+/).filter(Boolean):Array.isArray(raw)?raw:[];
      if(query.templateQueued)return;query.templateQueued=true;
      Promise.resolve().then(()=>{query.templateQueued=false;if(generation!==query.templateGeneration)return;this.calculate(query);this.core.engine.schedule();});
    },{type:'render_template',template,variables:{config:query.spec},strict:true})).then(off=>{
      if(generation!==query.templateGeneration)off();else{query.templateOff=off;query.templateAttempts=0;}
    }).catch(error=>{
      if(generation!==query.templateGeneration)return;
      query.error=query.templateError=new Error('template_error');this.notify(query);
      // M38: a rejected subscription (e.g. during a reconnect) is retried; a template error answer stays until the config changes.
      if(error?.code!=='template_error'){query.templateActive=false;this.scheduleTemplate(query);}
    });
  }
  scheduleTemplate(query){
    const attempt=query.templateAttempts||0;query.templateAttempts=attempt+1;
    query.templateRetry=setTimeout(()=>{query.templateRetry=null;if(query.subscribers.size)this.startTemplate(query);},[2000,10000,60000][Math.min(attempt,2)]);
  }
  retryTemplates(){
    for(const query of [...this.core.engine.cache.values()]) if(query.smart===this&&query.templateRetry){clearTimeout(query.templateRetry);query.templateRetry=null;if(query.subscribers.size)this.startTemplate(query);}
  }
  stop(query){query.templateGeneration++;query.templateOff?.();query.templateOff=null;query.templateActive=false;query.templateRows=[];query.templateError=null;if(query.templateRetry)clearTimeout(query.templateRetry);query.templateRetry=null;query.templateAttempts=0;}
}
/* END BUSCH SHARED CORE */

const CARD_VERSION = "0.31.2";

/*
 * #1011 Kartenwähler: Vorgaben für getStubConfig aus EINEM Durchlauf über
 * hass.states und die Register, gemerkt am Entitätsregister (das bleibt während
 * eines Wählerbesuchs dasselbe Objekt, hass.states wechselt bei jeder Änderung).
 * Keine Netz- oder WebSocket-Abfrage, kein geteilter Kern.
 */
const BUSCH_STUB_INDEX = new WeakMap();
function buschStubIndex(hass) {
  const states = hass?.states || {}, registry = hass?.entities || {};
  const schluessel = hass?.entities || hass?.states;
  const gemerkt = schluessel && typeof schluessel === "object" ? BUSCH_STUB_INDEX.get(schluessel) : null;
  if (gemerkt) return gemerkt;
  const first = new Map(), platforms = new Map(), byDevice = new Map();
  let ids = [], firstWithDevice = "";
  ids = Object.keys(states);
  for (const id of ids) {
    const domain = id.slice(0, id.indexOf("."));
    if (!first.has(domain)) first.set(domain, id);
  }
  for (const [id, entry] of Object.entries(registry)) {
    const entityId = entry?.entity_id || id;
    if (states[entityId] && entry?.platform) platforms.set(entry.platform, (platforms.get(entry.platform) || 0) + 1);
    if (!entry?.device_id) continue;
    let list = byDevice.get(entry.device_id);
    if (!list) byDevice.set(entry.device_id, list = []);
    list.push({ ...entry, entity_id: id, domain: id.split(".")[0], registry: entry });
  }
  for (const id of ids) if (registry[id]?.device_id) { firstWithDevice = id; break; }
  const index = { ids, first, platforms, byDevice, firstWithDevice, devices: null };
  index.deviceMap = () => index.devices || (index.devices = new Map(Object.entries(hass?.devices || {})));
  if (schluessel && typeof schluessel === "object") BUSCH_STUB_INDEX.set(schluessel, index);
  return index;
}

console.info(
  `%c BUSCH-CARDS %c v${CARD_VERSION} `,
  "color: white; background: #03a9f4; font-weight: 700;",
  "color: #03a9f4; background: white; font-weight: 700;"
);


/* ────────────────────────────────────────────────────────────────────────────
 * Sprache und Wörterbücher — gemeinsam für alle drei Karten
 *
 * `docs/ui-regeln.md`, Regel 3: jede Karte hat EIN Wörterbuch mit beiden
 * Sprachen für Labels, Helper, Knöpfe, Fehlermeldungen und Leerzustände. Kein
 * nutzersichtbarer Text steht außerhalb davon.
 *
 * Welche Sprache gilt, entscheidet `hass.locale.language`. Der Eintrag im
 * Kartenwähler (`window.customCards`) entsteht aber beim Laden der Datei —
 * da gibt es noch keinen `hass`. Dort entscheidet `navigator.language`.
 * ──────────────────────────────────────────────────────────────────────── */

/** `de` oder `en` — mehr Sprachen hat diese Datei nicht. */
function buschSprache(hass) {
  return BuschUI.language(hass,{legacy:true});
}

/** Der Sprachabschnitt eines Wörterbuchs. Ohne `hass`: der Kartenwähler-Fall. */
function buschTexte(tabelle, hass) {
  return BuschUI.dictionary(tabelle,hass,{legacy:true});
}

/**
 * Ein `ha-form`-Schema mit übersetzten Auswahl-Beschriftungen.
 *
 * Die Schemakonstanten stehen bewusst als reines Objektliteral in der Datei —
 * `scripts/ui-regeln-pruefen.py` liest sie so. Übersetzbarer Text darf darin
 * also nicht stehen. Die Beschriftung einer Auswahloption kommt deshalb aus
 * `texte.texte["<feld>_<wert>"]`; fehlt sie, bleibt die Vorgabe des Schemas
 * stehen (bei der Landkarte sind das Eigennamen wie „OpenStreetMap", die in
 * beiden Sprachen gleich heißen).
 */
function buschSchemaMitTexten(schema, texte) {
  return schema.map((eintrag) => {
    const kopie = { ...eintrag };
    if (Array.isArray(eintrag.schema)) {
      kopie.schema = buschSchemaMitTexten(eintrag.schema, texte);
    }
    const auswahl = eintrag.selector && eintrag.selector.select;
    if (auswahl && Array.isArray(auswahl.options)) {
      kopie.selector = {
        ...eintrag.selector,
        select: {
          ...auswahl,
          options: auswahl.options.map((option) => ({
            ...option,
            label:
              (texte.texte && texte.texte[`${eintrag.name}_${option.value}`]) ||
              option.label ||
              option.value,
          })),
        },
      };
    }
    return kopie;
  });
}

/** Platzhalter `{name}` in einem Text ersetzen. */
function buschFuellen(text, werte) {
  let aus = String(text);
  for (const name of Object.keys(werte || {})) {
    aus = aus.split(`{${name}}`).join(String(werte[name]));
  }
  return aus;
}

/** M75 (F12): a configuration error from a card dictionary (`texte.<key>`), never a literal.
 *  The language comes from `hass` when the card has one, else from navigator.language
 *  (`setConfig` runs before `hass`). */
function buschKonfigFehler(tabelle, schluessel, werte, hass = null) {
  return new Error(buschFuellen(buschTexte(tabelle, hass).texte[schluessel], werte));
}

/* M27: every card keeps one live region from the start. BuschUI.stateBlock fills it in place
 * (loading/empty/offline → role=status, error → role=alert); clearing leaves an empty,
 * box-less region in the tree, so the next state is announced. */
function buschZustandsRegion(node = document.createElement("div"), klasse = "busch-zustand") {
  node.className = klasse;
  node.setAttribute("role", "status");
  node.setAttribute("aria-live", "polite");
  return node;
}

function buschZustand(node, spec) {
  if (!node) return null;
  if (spec) return BuschUI.stateBlock({ node, ...spec });
  if (!String(node.className || "").split(/\s+/).includes("busch-state") && !node.children?.length) return node;
  node.className = String(node.className || "").split(/\s+/).filter((name) => name && name !== "busch-state").join(" ");
  node.setAttribute("role", "status");
  node.setAttribute("aria-live", "polite");
  node.removeAttribute?.("data-kind");
  node.removeAttribute?.("aria-busy");
  node.replaceChildren();
  return node;
}


/* ────────────────────────────────────────────────────────────────────────────
 * busch-schedule-card — Zeitplan-Helfer (`schedule.*`) direkt im Dashboard
 *
 * Der Datenvertrag stammt aus homeassistant/components/schedule/__init__.py
 * (gelesen an 2026.8.2, gegengeprüft an einer laufenden Installation):
 *
 *   - Ein Eintrag je Wochentag: `{ from: "HH:MM:SS", to: "HH:MM:SS", data? }`
 *   - `from` < `to`, strikt. Gleiche Zeiten sind ungültig.
 *   - Blöcke dürfen sich **berühren** (`vorheriges_to == from`), aber nicht
 *     überlappen. Die Prüfung lautet `previous_to > from`.
 *   - `to` darf `24:00:00` sein (wird intern zu `time.max`); `from` nicht.
 *   - `schedule/update` **ersetzt den ganzen Datensatz**. Was nicht mitkommt,
 *     ist weg — nachgewiesen: ein Update ohne `icon` liefert den Eintrag ohne
 *     Icon zurück. Deshalb gehen Name, Icon, alle sieben Tage und ein etwaiges
 *     `data` je Block bei jedem Speichern mit.
 * ──────────────────────────────────────────────────────────────────────────── */

const SCHEDULE_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const MINUTES_PER_DAY = 1440;

const SCHEMA_BUSCH_SCHEDULE_CARD = [
  { name: "entity", required: true, selector: { entity: { filter: { domain: "schedule" } } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "first_day",
    selector: {
      select: {
        mode: "dropdown",
        options: [{ value: "auto" }, { value: "monday" }, { value: "sunday" }],
      },
    },
  },
  {
    name: "step",
    selector: { number: { min: 5, max: 60, step: 5, mode: "slider", unit_of_measurement: "min" } },
  },
  { name: "highlight_today", selector: { boolean: {} } },
  { name: "read_only", selector: { boolean: {} } },
];

const TEXTE_BUSCH_SCHEDULE_CARD = {
  de: {
    name: "Busch Zeitplan",
    description: "Bearbeitet einen Zeitplan-Helfer direkt im Dashboard durch Ziehen, Tippen und Kopieren.",
    labels: {
      entity: "Zeitplan",
      title: "Titel",
      icon: "Symbol",
      first_day: "Woche beginnt am",
      step: "Raster beim Ziehen",
      highlight_today: "Heute hervorheben",
      read_only: "Nur lesen",
    },
    helpers: {
      entity: "Der schedule-Helfer, dessen Blöcke die Karte zeigt und schreibt. Pflichtfeld, ohne ihn bleibt die Karte leer.",
      title: "Überschrift der Karte. Vorgabe: der Name des Helfers.",
      icon: "Ein mdi-Symbol links neben der Überschrift. Vorgabe: das Symbol des Helfers, sonst mdi:calendar-clock.",
      first_day: "Welcher Wochentag in der obersten Zeile steht. Vorgabe: wie in Home Assistant.",
      step: "Minuten, auf die Ziehen und Größenändern einrasten. Vorgabe 15.",
      highlight_today: "Hebt den heutigen Wochentag hervor und zeigt die aktuelle Uhrzeit als Linie. Vorgabe an.",
      read_only: "Sperrt Ziehen, Anlegen, Bearbeiten und Löschen auf dieser Karte, etwa gegen versehentliche Änderungen am Handy. Vorgabe aus.",
    },
    texte: {
      first_day_auto: "Wie in Home Assistant",
      first_day_monday: "Montag",
      first_day_sunday: "Sonntag",
      laden: "Lade …",
      erneutLaden: "Erneut laden",
      speichernLaeuft: "Speichere …",
      nichtGefunden: "Zeitplan zu {entity} nicht gefunden. In YAML festgelegte Zeitpläne lassen sich nicht über die Oberfläche ändern.",
      fehlt_entity: "busch-schedule-card: 'entity' fehlt",
      falsche_entity: "busch-schedule-card: 'entity' muss ein schedule.* sein",
      nichtGespeichert: "Zeitplan nicht gespeichert: {grund}",
      fremdGeaendert: "Zeitplan nicht gespeichert: Er wurde inzwischen anderswo geändert. Der aktuelle Stand wird angezeigt.",
      entitaetFehlt: "Entität nicht gefunden",
      ein: "Ein",
      aus: "Aus",
      bis: "bis",
      ab: "ab",
      morgen: "morgen",
      hinweisNurLesen: "In YAML festgelegt — hier nur zum Ansehen.",
      hinweisSchreibschutz: "Schreibschutz aktiv — hier nur zum Ansehen.",
      heute: "heute",
      hinweisZiehen: "Ziehen legt einen Block an, Tippen öffnet ihn. Oder auf das Plus tippen.",
      blockName: "{day}: {start}–{end}",
      blockBedienung: "Enter öffnet die Bearbeitung.",
      tagVoll: "Tag ist voll belegt",
      dauer: "Dauer: {dauer}",
      dauerOffen: "Dauer: –",
      dauerStunden: "{h} Std.",
      dauerMinuten: "{m} Min.",
      von: "Von",
      dialogBis: "Bis",
      mitternacht: "Bis <b>00:00</b> bedeutet Mitternacht am Tagesende.",
      fehlerBeideZeiten: "Bitte beide Zeiten angeben.",
      fehlerReihenfolge: "Die Startzeit muss vor der Endzeit liegen.",
      fehlerUeberschneidung: "Der Zeitraum überschneidet sich mit einem anderen Block.",
      schliessen: "Schließen",
      abbrechen: "Abbrechen",
      ungespeichert: "Ungespeicherte Änderungen. Speichern oder ausdrücklich abbrechen.",
      konflikt: "Der Zeitplan wurde zwischenzeitlich geändert. Bitte Dialog schließen und aktuellen Stand erneut öffnen.",
      schreibgeschuetzt: "Dieser Zeitplan kann nicht bearbeitet werden.",
      verwerfen: "Ungespeicherte Änderungen verwerfen?",
      blockLoeschenBestaetigen: "Zeitblock am {day} von {start} bis {end} endgültig löschen?",
      speichern: "Speichern",
      loeschen: "Löschen",
      blockLoeschen: "Block löschen",
      blockHinzufuegen: "Block hinzufügen",
      kopierenAlle: "Auf alle Tage kopieren",
      kopierenWerktage: "Auf Montag bis Freitag kopieren",
      kopierenWochenende: "Auf Samstag und Sonntag kopieren",
      tagLeeren: "Alle Blöcke dieses Tages löschen",
    },
  },
  en: {
    name: "Busch schedule",
    description: "Edits a schedule helper right on the dashboard by dragging, tapping and copying.",
    labels: {
      entity: "Schedule",
      title: "Title",
      icon: "Icon",
      first_day: "Week starts on",
      step: "Drag step",
      highlight_today: "Highlight today",
      read_only: "Read only",
    },
    helpers: {
      entity: "The schedule helper whose blocks this card shows and writes. Required; without it the card stays empty.",
      title: "Heading of the card. Default: the name of the helper.",
      icon: "An mdi icon left of the heading. Default: the icon of the helper, otherwise mdi:calendar-clock.",
      first_day: "Which weekday sits in the top row. Default: as in Home Assistant.",
      step: "Minutes that dragging and resizing snap to. Default 15.",
      highlight_today: "Highlights today's weekday and shows the current time as a line. Default on.",
      read_only: "Locks dragging, adding, editing and deleting on this card, for example against accidental changes on a phone. Default off.",
    },
    texte: {
      first_day_auto: "As in Home Assistant",
      first_day_monday: "Monday",
      first_day_sunday: "Sunday",
      laden: "Loading …",
      erneutLaden: "Reload",
      speichernLaeuft: "Saving …",
      nichtGefunden: "No schedule found for {entity}. Schedules defined in YAML cannot be changed from the interface.",
      fehlt_entity: "busch-schedule-card: 'entity' is missing",
      falsche_entity: "busch-schedule-card: 'entity' must be a schedule.* entity",
      nichtGespeichert: "Schedule not saved: {grund}",
      fremdGeaendert: "Schedule not saved: it was changed elsewhere in the meantime. Showing the current state.",
      entitaetFehlt: "Entity not found",
      ein: "On",
      aus: "Off",
      bis: "until",
      ab: "from",
      morgen: "tomorrow",
      hinweisNurLesen: "Defined in YAML — read only here.",
      hinweisSchreibschutz: "Read only — changes are locked on this card.",
      heute: "today",
      hinweisZiehen: "Drag to add a block, tap to open it. Or tap the plus.",
      blockName: "{day}: {start}–{end}",
      blockBedienung: "Press Enter to edit.",
      tagVoll: "Day is fully booked",
      dauer: "Duration: {dauer}",
      dauerOffen: "Duration: –",
      dauerStunden: "{h} h",
      dauerMinuten: "{m} min",
      von: "From",
      dialogBis: "To",
      mitternacht: "A <b>00:00</b> end means midnight at the end of the day.",
      fehlerBeideZeiten: "Please enter both times.",
      fehlerReihenfolge: "The start time must be before the end time.",
      fehlerUeberschneidung: "This range overlaps another block.",
      schliessen: "Close",
      abbrechen: "Cancel",
      ungespeichert: "Unsaved changes. Save or explicitly cancel.",
      konflikt: "The schedule changed while you were editing. Close this dialog and reopen the current block.",
      schreibgeschuetzt: "This schedule cannot be edited.",
      verwerfen: "Discard unsaved changes?",
      blockLoeschenBestaetigen: "Permanently delete the {day} block from {start} to {end}?",
      speichern: "Save",
      loeschen: "Delete",
      blockLoeschen: "Delete block",
      blockHinzufuegen: "Add block",
      kopierenAlle: "Copy to every day",
      kopierenWerktage: "Copy to Monday through Friday",
      kopierenWochenende: "Copy to Saturday and Sunday",
      tagLeeren: "Delete every block of this day",
    },
  },
};

/** "HH:MM:SS" → Minuten seit Mitternacht. "24:00:00" → 1440. */
function parseScheduleTime(value) {
  const parts = String(value ?? "").split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1] || 0);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return Math.min(MINUTES_PER_DAY, hours * 60 + minutes);
}

/** Minuten → "HH:MM:SS" für die API. 1440 muss "24:00:00" sein. */
function formatScheduleTime(minutes) {
  const total = Math.round(minutes);
  if (total >= MINUTES_PER_DAY) return "24:00:00";
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}:00`;
}

/** Minuten → "HH:MM" für die Anzeige. 1440 wird bewusst "24:00". */
function formatClock(minutes) {
  const total = Math.round(minutes);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** Minuten → "HH:MM" für <input type="time">. Mitternacht ist dort 00:00. */
function toInputTime(minutes) {
  return formatClock(Math.round(minutes) % MINUTES_PER_DAY);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Wochentag und Minute "jetzt" für die Heute-Markierung. Steht die
 * HA-Spracheinstellung auf Serverzeit, zählt die Zeitzone des Servers — in
 * der schaltet auch der schedule-Helfer. Sonst die des Browsers.
 */
function scheduleNow(hass, date = new Date()) {
  const zone = hass?.locale?.time_zone === "server" ? hass?.config?.time_zone : null;
  if (zone) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        weekday: "long",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      }).formatToParts(date);
      const part = (type) => parts.find((entry) => entry.type === type)?.value;
      const day = String(part("weekday")).toLowerCase();
      if (SCHEDULE_DAYS.includes(day)) {
        return { day, minute: (Number(part("hour")) % 24) * 60 + Number(part("minute")) };
      }
    } catch {
      /* Unbekannte Zeitzone — unten mit Browserzeit weiter. */
    }
  }
  return {
    day: SCHEDULE_DAYS[(date.getDay() + 6) % 7], // JS: Sonntag = 0
    minute: date.getHours() * 60 + date.getMinutes(),
  };
}

/**
 * `next_event` → Text für die Kopfzeile, im Stil der übrigen Karte: heute nur
 * "HH:MM", morgen "morgen HH:MM", innerhalb einer Woche "<Wochentag> HH:MM",
 * sonst "TT.MM. HH:MM" (lokalisiert). `title` nennt den vollen Zeitpunkt.
 * Bewusst NICHT `hass.formatEntityAttributeValue`: der generische Formatierer
 * liefert "23. Oktober 2026 um 12:00:00" und gibt Werte, die sein
 * Zeitstempel-Muster verfehlen, roh (ISO) zurück. Zeitzone wie scheduleNow.
 */
function scheduleNextLabel(value, hass, texte, now = new Date()) {
  const date = new Date(value);
  if (typeof value !== "string" || Number.isNaN(date.getTime())) return null;
  const language = hass?.locale?.language || "de";
  const zone = hass?.locale?.time_zone === "server" ? hass?.config?.time_zone : undefined;
  const fmt = (options) => {
    try {
      return new Intl.DateTimeFormat(language, { timeZone: zone, ...options });
    } catch {
      return new Intl.DateTimeFormat("de", options);
    }
  };
  const teile = fmt({ year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  const tag = (d) => {
    const p = Object.fromEntries(teile.formatToParts(d).map((x) => [x.type, x.value]));
    return { utc: Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)), minute: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  };
  const ziel = tag(date);
  const diff = Math.round((ziel.utc - tag(now).utc) / 86400000);
  const uhr = formatClock(ziel.minute);
  let text;
  if (diff === 0) text = uhr;
  else if (diff === 1) text = `${texte.morgen} ${uhr}`;
  else if (diff > 1 && diff < 7) text = `${fmt({ weekday: "long" }).format(date)} ${uhr}`;
  else text = `${fmt({ day: "2-digit", month: "2-digit" }).format(date)} ${uhr}`;
  return { text, title: fmt({ dateStyle: "full", timeStyle: "short", hourCycle: "h23" }).format(date) };
}

/**
 * Freier Bereich um `index` herum. Nachbarn dürfen berührt werden, deshalb
 * sind deren Kanten inklusive Grenzen — genau wie `valid_schedule` es prüft.
 */
function freeRange(blocks, index) {
  const before = blocks[index - 1];
  const after = blocks[index + 1];
  return {
    min: before ? before.end : 0,
    max: after ? after.start : MINUTES_PER_DAY,
  };
}

/** Freie Lücke, die `minute` enthält. Ohne Lücke: null. */
function gapAt(blocks, minute) {
  let min = 0;
  for (const block of blocks) {
    if (block.start > minute) return { min, max: block.start };
    if (minute < block.end) return null; // liegt in einem Block
    min = block.end;
  }
  return min >= MINUTES_PER_DAY ? null : { min, max: MINUTES_PER_DAY };
}

/* M12 (#1283, #1326): where the card reads its plan.
 *
 * `schedule/subscribe` (HA core 2026.11.1: schedule/__init__.py sets up a
 * DictStorageCollectionWebsocket, helpers/collection.py `_ws_subscribe`):
 * the first event lists every stored plan as `added`, later events carry
 * `added`/`updated`/`removed` with `schedule_id` and `item`. Not admin-only.
 * One subscription per connection, shared by all schedule cards, ended with
 * the last card. The socket library must not resubscribe it on its own
 * (`resubscribe: false`): on `ready` the feed subscribes anew, and the new
 * first event replaces the whole list, so plans removed while offline go too.
 *
 * `schedule/list` stays for what the subscription does not cover: YAML plans
 * (neither place lists them), a plan missing from the feed, an HA without the
 * command, and a feed whose first event does not come within 5 s. It is read
 * once per connection for a second: three cards returning to the tab, or
 * mounting together, share one read. The write path never uses that share:
 * the check before `schedule/update` always reads fresh, and a write drops
 * the entry so a follow-up read sees the new plan. */
const SCHEDULE_FEED_WAIT_MS = 5000;
const scheduleFeeds = new WeakMap();

class BuschScheduleFeed {
  constructor(connection) {
    this.connection = connection;
    this.listeners = new Set();
    this.generation = 0;
    this._onReady = () => this._start();
    connection.addEventListener?.("ready", this._onReady);
    this._start();
  }

  _start() {
    const generation = ++this.generation;
    this._end();
    this.items = null;
    this.failed = false;
    this.ready = new Promise((resolve) => { this._resolve = resolve; });
    Promise.resolve()
      .then(() => this.connection.subscribeMessage((changes) => {
        if (generation === this.generation) this._apply(changes);
      }, { type: "schedule/subscribe" }, { resubscribe: false }))
      .then((unsubscribe) => {
        if (generation === this.generation) this._unsubscribe = unsubscribe;
        else Promise.resolve().then(unsubscribe).catch(() => {});
      }, () => {
        // Older HA (`unknown_command`) or no right: the cards read `schedule/list`.
        if (generation !== this.generation) return;
        this.failed = true;
        this._resolve(null);
      });
  }

  _end() {
    const unsubscribe = this._unsubscribe;
    this._unsubscribe = null;
    if (unsubscribe) Promise.resolve().then(unsubscribe).catch(() => {});
  }

  _apply(changes) {
    if (!Array.isArray(changes)) return;
    const full = !this.items;
    const items = full ? new Map() : this.items;
    for (const change of changes) {
      const id = change?.schedule_id ?? change?.item?.id;
      if (id === undefined || id === null) continue;
      if (change.change_type === "removed") items.delete(String(id));
      else if (change.item && typeof change.item === "object") items.set(String(id), change.item);
    }
    this.items = items;
    if (full) this._resolve(items);
    const ids = new Set(changes.map((change) => String(change?.schedule_id ?? change?.item?.id)));
    for (const listener of [...this.listeners]) {
      try { listener(full, ids); } catch (error) { console.warn("busch-schedule-card: feed listener failed", error?.name); }
    }
  }

  /** The plans once the first event is there; null without a subscription. Waits at most `ms`. */
  snapshot(ms = SCHEDULE_FEED_WAIT_MS) {
    if (this.items) return Promise.resolve(this.items);
    if (this.failed) return Promise.resolve(null);
    let timer;
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); });
    return Promise.race([this.ready, late]).finally(() => clearTimeout(timer));
  }

  /** After an own `schedule/update`: the written plan, until HA pushes it. */
  put(item) {
    if (this.items && item && item.id !== undefined) this.items.set(String(item.id), item);
  }

  leave(listener) {
    this.listeners.delete(listener);
    if (this.listeners.size) return;
    this.generation++;
    this._end();
    this.connection.removeEventListener?.("ready", this._onReady);
    if (scheduleFeeds.get(this.connection) === this) scheduleFeeds.delete(this.connection);
  }
}

/** The shared feed of this connection, joined with `listener(full, ids)`; null without subscribeMessage. */
function scheduleFeedJoin(hass, listener) {
  const connection = hass?.connection;
  if (!connection || typeof connection !== "object" || typeof connection.subscribeMessage !== "function") return null;
  let feed = scheduleFeeds.get(connection);
  if (!feed) scheduleFeeds.set(connection, feed = new BuschScheduleFeed(connection));
  feed.listeners.add(listener);
  return feed;
}

const SCHEDULE_LIST_SHARE_MS = 1000;
const scheduleListShared = new WeakMap();

function scheduleListKey(hass) {
  return hass.connection && typeof hass.connection === "object" ? hass.connection : hass;
}

function scheduleListRead(hass) {
  const key = scheduleListKey(hass);
  const hit = scheduleListShared.get(key);
  if (hit && Date.now() - hit.at < SCHEDULE_LIST_SHARE_MS) return hit.promise;
  const promise = Promise.resolve(hass.callWS({ type: "schedule/list" }));
  const entry = { at: Date.now(), promise };
  scheduleListShared.set(key, entry);
  promise.catch(() => {
    if (scheduleListShared.get(key) === entry) scheduleListShared.delete(key);
  });
  return promise;
}

function scheduleListForget(hass) {
  scheduleListShared.delete(scheduleListKey(hass));
}

/** What `schedule/update` replaces: name, icon and the seven days. Extra
 *  fields and an empty `data` do not count as a change. */
function scheduleSignature(item) {
  if (!item) return "";
  const days = SCHEDULE_DAYS.map((day) => (item[day] || []).map((range) => [
    String(range.from), String(range.to),
    range.data && Object.keys(range.data).length ? buschCoreKey(range.data) : "",
  ]));
  return JSON.stringify([item.name || "", item.icon || "", days]);
}

class BuschScheduleCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("busch-schedule-card-editor");
  }

  static getStubConfig(hass) {
    const entity = buschStubIndex(hass).first.get("schedule");
    return { type: "custom:busch-schedule-card", entity: entity || "" };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._model = null; // { monday: [{start, end, data}], ... }
    this._item = null; // Rohdatensatz aus schedule/list
    this._scheduleId = null;
    this._loading = false;
    this._loadGeneration = 0;
    this._error = null;
    this._drag = null;
    this._blockKeyCounter = 0;
    this._onVisibility = () => {
      // P19: back in the tab the old plan stays visible while it re-reads.
      if (document.visibilityState === "visible") this._load(false);
    };
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw buschKonfigFehler(TEXTE_BUSCH_SCHEDULE_CARD, "fehlt_entity", null, this._hass);
    }
    if (!String(config.entity).startsWith("schedule.")) {
      throw buschKonfigFehler(TEXTE_BUSCH_SCHEDULE_CARD, "falsche_entity", null, this._hass);
    }
    const step = Number(config.step);
    const nextConfig = {
      first_day: "auto",
      ...config,
      step: Number.isFinite(step) && step >= 1 ? Math.min(60, step) : 15,
      highlight_today: config.highlight_today !== false,
      read_only: config.read_only === true,
    };
    if (this._config && buschCoreKey(this._config) === buschCoreKey(nextConfig)) return;
    const sameEntity = this._config?.entity === nextConfig.entity;
    if (sameEntity) {
      this._config = nextConfig;
      this._renderHeader();
      this._renderDays();
      this._renderStatus(this._els?.status?.textContent || "");
      return;
    }
    this._loadGeneration++;
    if (this._els?.blockDialog?.open) this._dialogSchliessen(this._els.blockDialog);
    if (this._els?.dayDialog?.open) this._dialogSchliessen(this._els.dayDialog);
    this._dialogTarget = null;
    this._dayTarget = null;
    this._config = nextConfig;
    this._scheduleId = null;
    this._item = null;
    this._model = null;
    this._build();
    if (this._hass) this._load(true);
  }

  set hass(hass) {
    const previous = this._hass;
    this._hass = hass;
    // Native controls (time field clock, picker) follow HA's theme, not the OS preference.
    const dark = hass?.themes?.darkMode;
    if (typeof dark === "boolean") this.style.colorScheme = dark ? "dark" : "light";
    if (!this._config) return;
    if (!previous || buschSprache(previous) !== buschSprache(hass)) {
      // Beim Aufbau gab es noch keinen `hass` und damit keine Sprache. Die
      // festen Texte im Aufbau werden deshalb hier nachgezogen.
      this._renderTexte();
    }
    if (!previous) {
      this._load(true);
      return;
    }
    // Ein neues State-Objekt heißt: Zustand oder Attribute haben sich geändert.
    // Beim Zeitplan ändert sich dabei praktisch immer `next_event`.
    const before = previous.states?.[this._config.entity];
    const now = hass.states?.[this._config.entity];
    // With the subscription live the change comes as its own event; a state
    // change alone reads only without one (older HA, YAML plan, no first event).
    if (before !== now && !this._drag && !this._saving && !this._feedLive()) this._load(false);
    // #641: nur bei eigener Änderung, Sprache oder Zeitzone; die Minute zieht `_nowTimer` nach.
    if (before !== now || buschSprache(previous) !== buschSprache(hass) || previous.config?.time_zone !== hass.config?.time_zone) this._renderHeader();
  }

  connectedCallback() {
    document.addEventListener("visibilitychange", this._onVisibility);
    // Minütlich: die Uhrzeitlinie wandert, und um Mitternacht springt die
    // Heute-Markierung — auch wenn der Zeitplan selbst sich nicht ändert.
    clearInterval(this._nowTimer);
    // Auch die Kopfzeile: aus "morgen 06:00" wird um Mitternacht "06:00".
    this._nowTimer = setInterval(() => { this._renderNow(); this._renderHeader(); }, 60000);
    if (this._hass && this._config && !this._model) this._load(true);
    // Back in the DOM (view switch): the feed was left on removal; join it again and read from it.
    else if (this._hass && this._config && !this._feed) this._load(false);
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onVisibility);
    clearInterval(this._nowTimer);
    this._nowTimer = null;
    this._leaveFeed();
    // Ein Dialog, dessen Karte aus dem Dokument fliegt, darf keinen
    // popstate-Lauscher zurücklassen — der hielte die Karte am Leben und
    // reagierte auf jede spätere Navigation.
    for (const dialog of [this._els?.blockDialog, this._els?.dayDialog]) {
      if (dialog?._buschVerlauf || dialog?._buschFalle) this._dialogSchliessen(dialog);
    }
  }

  /** The shared subscription delivers this card's plan. */
  _feedLive() {
    return Boolean(this._feed && this._feedConnection === this._hass?.connection &&
      this._feed.items?.has(String(this._scheduleId)));
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, rows: 6, min_columns: 6, min_rows: 5 };
  }

  /** Der Textabschnitt der geltenden Sprache. */
  get _texte() {
    return buschTexte(TEXTE_BUSCH_SCHEDULE_CARD, this._hass).texte;
  }

  get _readonly() {
    return this._config?.read_only === true || this._yamlOnly;
  }

  get _yamlOnly() {
    const state = this._hass?.states?.[this._config?.entity];
    // `editable: false` heißt: in YAML definiert, die Storage-API greift nicht.
    return state?.attributes?.editable === false;
  }

  _orderedDays() {
    let first = this._config.first_day || "auto";
    if (first === "auto") {
      const locale = this._hass?.locale?.first_weekday;
      first = SCHEDULE_DAYS.includes(locale) ? locale : "monday";
    }
    const start = Math.max(0, SCHEDULE_DAYS.indexOf(first));
    return SCHEDULE_DAYS.slice(start).concat(SCHEDULE_DAYS.slice(0, start));
  }

  _dayLabels() {
    const language = this._hass?.locale?.language || navigator.language || "de";
    let short;
    let long;
    try {
      short = new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" });
      long = new Intl.DateTimeFormat(language, { weekday: "long", timeZone: "UTC" });
    } catch {
      short = new Intl.DateTimeFormat("de", { weekday: "short", timeZone: "UTC" });
      long = new Intl.DateTimeFormat("de", { weekday: "long", timeZone: "UTC" });
    }
    const labels = {};
    SCHEDULE_DAYS.forEach((day, index) => {
      // 1. Januar 2024 war ein Montag — daher der Versatz.
      const date = new Date(Date.UTC(2024, 0, 1 + index));
      labels[day] = { short: short.format(date), long: long.format(date) };
    });
    return labels;
  }

  /* ── Laden und Speichern ────────────────────────────────────────────── */

  async _load(showSpinner) {
    if (!this._hass || !this._config) return;
    // A read during a save would race the write; the save reads once when it is done.
    if (this._saving) return;
    const generation = ++this._loadGeneration;
    const hass = this._hass;
    const entity = this._config.entity;
    this._loading = true;
    if (showSpinner) this._renderStatus(this._texte.laden);
    try {
      if (!this._scheduleId) {
        const scheduleId = await this._resolveScheduleId(entity, hass);
        if (generation !== this._loadGeneration) return;
        this._scheduleId = scheduleId;
      }
      const item = await this._readScheduleItem(hass);
      if (generation !== this._loadGeneration) return;
      // Feed and list are shared between cards: `_item` is never edited in
      // place, a save replaces it with a new object.
      if (!item) {
        if (this._els?.blockDialog?.open && this._dialogTarget) {
          this._dialogSchliessen(this._els.blockDialog);
          this._dialogTarget = null;
          this._notify(
            buschFuellen(this._texte.nichtGefunden, { entity: this._config.entity })
          );
        }
        throw new Error(
          buschFuellen(this._texte.nichtGefunden, { entity: this._config.entity })
        );
      }
      this._acceptScheduleItem(item);
      this._error = null;
    } catch (err) {
      if (generation !== this._loadGeneration) return;
      this._error = err?.message || String(err);
      if (this._els?.blockDialog?.open && this._dialogTarget) {
        this._dialogTarget.conflict = true;
        this._els.blockDialog.querySelector(".msg").textContent = this._texte.konflikt;
      }
    } finally {
      if (generation === this._loadGeneration) {
        this._loading = false;
        this._renderAll();
      }
    }
  }

  /** The plan from the shared subscription; `schedule/list` when the feed has none (YAML, older HA, no first event). */
  async _readScheduleItem(hass) {
    const feed = this._joinFeed(hass);
    const items = feed ? await feed.snapshot() : null;
    const live = items?.get(String(this._scheduleId));
    if (live) return live;
    const list = await scheduleListRead(hass);
    return (list || []).find((entry) => entry.id === this._scheduleId);
  }

  _joinFeed(hass = this._hass) {
    if (this._feed && this._feedConnection === hass?.connection) return this._feed;
    this._leaveFeed();
    if (!this._feedListener) {
      this._feedListener = (full, ids) => {
        if (!full && !ids.has(String(this._scheduleId))) return;
        // While dragging or saving the card does not read; the save reads when it is done, a drag on release.
        if (this._drag || this._saving) { this._feedLate = true; return; }
        this._load(false);
      };
    }
    this._feed = scheduleFeedJoin(hass, this._feedListener);
    this._feedConnection = this._feed ? hass.connection : null;
    return this._feed;
  }

  _leaveFeed() {
    this._feed?.leave(this._feedListener);
    this._feed = null;
    this._feedConnection = null;
  }

  _acceptScheduleItem(item) {
    const previous = this._model || {};
    const next = {};
    const target = this._dialogTarget;
    for (const day of SCHEDULE_DAYS) {
      const old = previous[day] || [];
      const used = new Set();
      next[day] = (item[day] || []).map((range) => {
        const block = {
          start: parseScheduleTime(range.from),
          end: parseScheduleTime(range.to),
          data: range.data ? { ...range.data } : undefined,
        };
        const match = old.findIndex((candidate, index) => !used.has(index) &&
          candidate.start === block.start && candidate.end === block.end &&
          buschCoreKey(candidate.data) === buschCoreKey(block.data));
        if (match >= 0) {
          used.add(match);
          block._key = old[match]._key || `b${++this._blockKeyCounter}`;
        } else {
          block._key = `b${++this._blockKeyCounter}`;
        }
        return block;
      }).sort((a, b) => a.start - b.start);
    }
    this._item = item;
    this._model = next;
    if (target) {
      if (target.isNew) {
        const overlaps = (next[target.day] || []).some((block) =>
          target.start < block.end && target.end > block.start);
        target.conflict = target.conflict || overlaps;
      } else {
        const current = next[target.day].find((block) => block._key === target.key);
        target.conflict = target.conflict || !current;
      }
      if (target.conflict && this._els?.blockDialog?.open) {
        this._els.blockDialog.querySelector(".msg").textContent = this._texte.konflikt;
      }
    }
  }

  /**
   * Die `schedule_id` ist die `unique_id` der Entität. Über die Registry ist
   * das auch nach einer Umbenennung korrekt; der Namensvergleich darunter ist
   * nur der Notnagel für Nutzer ohne Adminrechte.
   */
  async _resolveScheduleId(entityId = this._config.entity, hass = this._hass) {
    try {
      const entry = await hass.callWS({
        type: "config/entity_registry/get",
        entity_id: entityId,
      });
      if (entry?.unique_id) return entry.unique_id;
    } catch {
      /* Registry nicht lesbar — unten weiter. */
    }
    return entityId.slice("schedule.".length);
  }

  /**
   * Saves one after the other, newest state wins (pattern of LiveSession in
   * ha-busch-lightcards): while a save runs, a new edit only marks the queue;
   * when the save is done, the then current `_model` is sent once more. A
   * save bumps `_loadGeneration`, so a read started before it cannot bring
   * back the old plan, and it reads once at the end for the reads it skipped.
   */
  _save() {
    if (this._readonly || !this._hass || !this._item || !this._scheduleId) return undefined;
    if (this._saving) {
      this._saveQueued = true;
      return this._saveRun;
    }
    this._saving = true;
    this._saveRun = this._saveQueue();
    return this._saveRun;
  }

  async _saveQueue() {
    let result = "ok";
    try {
      this._loadGeneration++;
      do {
        this._saveQueued = false;
        result = await this._saveOnce();
      } while (result === "ok" && this._saveQueued);
    } finally {
      this._saveQueued = false;
      this._saving = false;
      this._saveRun = null;
    }
    // Error: HA may have written before the answer got lost. Ok: reads
    // skipped while saving are caught up. A conflict already shows the server plan.
    if (result !== "conflict") this._load(false);
  }

  /** One write. Returns "ok", "conflict" or "error". */
  async _saveOnce() {
    const hass = this._hass;
    this._renderStatus(this._texte.speichernLaeuft);
    try {
      // No ETag in HA: compare the stored plan with the base of this edit
      // right before writing. What changes in the few milliseconds between
      // this read and the write is still lost (last writer wins); a known limit.
      scheduleListForget(hass);
      const items = await hass.callWS({ type: "schedule/list" });
      const stored = (items || []).find((entry) => entry.id === this._scheduleId);
      if (!stored || scheduleSignature(stored) !== scheduleSignature(this._item)) {
        this._loadGeneration++;
        if (stored) {
          this._acceptScheduleItem(stored);
          this._error = null;
        }
        if (this._dialogTarget && this._els?.blockDialog?.open) {
          this._dialogTarget.conflict = true;
          this._els.blockDialog.querySelector(".msg").textContent = this._texte.konflikt;
        }
        this._notify(stored
          ? this._texte.fremdGeaendert
          : buschFuellen(this._texte.nichtGefunden, { entity: this._config.entity }));
        this._renderStatus("");
        this._renderAll();
        return "conflict";
      }
    } catch (err) {
      return this._saveFailed(err);
    }

    const payload = {
      type: "schedule/update",
      schedule_id: this._scheduleId,
      name: this._item.name,
    };
    if (this._item.icon) payload.icon = this._item.icon;
    for (const day of SCHEDULE_DAYS) {
      payload[day] = (this._model[day] || [])
        .slice()
        .sort((a, b) => a.start - b.start)
        .map((block) => {
          const range = {
            from: formatScheduleTime(block.start),
            to: formatScheduleTime(block.end),
          };
          if (block.data && Object.keys(block.data).length) range.data = block.data;
          return range;
        });
    }

    try {
      await hass.callWS(payload);
      scheduleListForget(hass);
      const saved = { ...this._item };
      for (const day of SCHEDULE_DAYS) saved[day] = payload[day];
      this._item = saved;
      // The read after the queue must not bring back the old plan before HA pushes the new one.
      if (this._feedConnection === hass.connection) this._feed?.put(saved);
      this._error = null;
      this._renderStatus("");
      return "ok";
    } catch (err) {
      scheduleListForget(hass);
      return this._saveFailed(err);
    }
  }

  _saveFailed(err) {
    // Back to the last state HA confirmed. `_model` already holds the
    // rejected edit (and any queued one), `_item` only changes on load or
    // after a successful save. The queue then reloads, which covers errors
    // that came after HA wrote the plan (timeout, dropped connection).
    this._acceptScheduleItem(this._item);
    this._error = err?.message || String(err);
    this._notify(buschFuellen(this._texte.nichtGespeichert, { grund: this._error }));
    this._renderAll();
    return "error";
  }

  _notify(message) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message },
        bubbles: true,
        composed: true,
      })
    );
  }

  /* ── Aufbau ─────────────────────────────────────────────────────────── */

  _build() {
    // sink-ok: the only interpolation is the static shared focus token (BuschUI.tokens.focusColor), no data
    this.shadowRoot.innerHTML = `
      <style>
        /* Der Container haengt am Host, nicht an ha-card: ha-card bringt sein
           display:block aus dem eigenen Shadow DOM mit, und an einem inline
           dargestellten Element bliebe container-type wirkungslos. */
        :host {
          display: block;
          container-type: inline-size;
          /* --label-col ist ein reines Innenmass der Karte und wird deshalb
             hier festgelegt.

             Die beiden FARBEN stehen bewusst NICHT hier. Sie sind
             dokumentierte Theme-Haken: der Nutzer setzt sie in seinem Theme,
             und HA schreibt sie ans Wurzelelement. Von dort kommen sie durch
             Vererbung an. Eine Vererbung verliert aber gegen jede Regel, die
             das Element selbst trifft — eine Zeile
             --busch-schedule-color: ... an dieser Stelle wuerde die
             Themeangabe also totlegen. In Chromium nachgemessen: mit der
             :host-Zeile wirkte ein Theme am <html> nicht mehr.

             Stattdessen steht der Vorgabewert an der VERWENDUNGSSTELLE als
             var()-Rueckfall, und der Rueckfall ist eine HA-Variable, keine
             Hex-Farbe. Regel 4 ist damit erfuellt, und der Haken bleibt
             erhalten. Das Pruefskript kennt beide Namen in seiner Liste
             THEME_HAKEN. */
          --label-col: 40px;
        }
        ha-card {
          display: block;
          padding: var(--ha-space-3, 12px) var(--ha-space-4, 16px) var(--ha-space-4, 16px);
        }
        .head {
          display: flex;
          align-items: center;
          gap: var(--ha-space-3, 12px);
          padding-bottom: var(--ha-space-3, 12px);
        }
        .head ha-icon {
          color: var(--state-icon-color, var(--paper-item-icon-color));
          flex: 0 0 auto;
        }
        /* M79 (#1320): HA's active colour 60 % with the text colour, >= 3:1 on the card (amber was 1.63:1, blue 2.63:1). */
        .head.on ha-icon { color: color-mix(in srgb, var(--state-active-color, var(--primary-color)) 60%, var(--primary-text-color)); }
        .head .text { flex: 1 1 auto; min-width: 0; }
        /* M61: size and weight come from BuschUI.header level 1 (--ha-card-header-font-size, medium). */
        .head .name {
          line-height: 1.2;
          color: var(--ha-card-header-color, var(--primary-text-color));
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }
        .head .sub {
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
          margin-top: calc(var(--ha-space-1, 4px) / 2);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }
        .head .status {
          flex: 0 1 auto;
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }

        .ruler {
          display: grid;
          grid-template-columns: var(--label-col, 40px) 1fr;
          align-items: end;
          gap: 0 var(--ha-space-2, 8px);
          height: 16px;
          margin-bottom: calc(var(--ha-space-1, 4px) / 2);
        }
        /* overflow: hidden ist Pflicht, weil die Beschriftungen darin
           ABSOLUT sitzen (Regel 1): der Container muss schneiden können, und
           sein Maß darf nicht vom Text abhängen — es kommt aus dem Raster
           (1fr) und der Höhe des Lineals. */
        .ruler .scale { position: relative; height: 100%; overflow: hidden; min-width: 0; }
        .ruler span {
          position: absolute;
          font-size: var(--ha-font-size-xs, 10px);
          line-height: 1;
          color: var(--secondary-text-color);
          font-variant-numeric: tabular-nums;
          transform: translateX(-50%);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }
        .ruler span[data-edge="start"] { transform: none; }
        .ruler span[data-edge="end"] { transform: translateX(-100%); }
        /* Bei schmaler Karte nur alle 6 Stunden beschriften. */
        @container (max-width: 460px) {
          .ruler span[data-minor="1"] { display: none; }
        }

        .day {
          display: grid;
          grid-template-columns: var(--label-col, 40px) minmax(0, 1fr) 44px;
          align-items: center;
          gap: 0 var(--ha-space-2, 8px);
          margin-bottom: var(--ha-space-1, 4px);
        }
        .day .label {
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
          text-align: right;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }
        /* Heute: Akzentbalken, Tönung und fette Beschriftung — nicht allein
           über Farbe. Der negative Rand hält die Zeilenhöhe gleich, die
           Tönung ragt nur seitlich in den Kartenabstand. */
        .day.today {
          margin-inline: calc(-1 * var(--ha-space-2, 8px));
          padding-inline: var(--ha-space-2, 8px);
          border-radius: var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
          background: color-mix(in srgb, var(--primary-color) 12%, transparent);
          /* #1320: the today bar is primary 60 % with the text colour, 3:1 on its tint (pure blue about 2.3:1). */
          box-shadow: inset 3px 0 0 color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color));
        }
        /* M26: blue mixed toward the text colour, >= 4.5:1 on the today tint (bold and the bar stay). */
        .day.today .label {
          color: color-mix(in srgb, var(--primary-color) 50%, var(--primary-text-color));
          font-weight: var(--ha-font-weight-bold, 700);
        }

        .day .add-block {
          display: grid;
          place-items: center;
          width: 44px;
          height: 44px;
          min-width: 44px;
          min-height: 44px;
          padding: 0;
          border: 1px solid var(--divider-color);
          border-radius: var(--ha-card-border-radius, 12px);
          /* M26 (E6): the plus in HA blue is 2.6:1 on the card; mixed toward the text colour like "Mi". */
          color: color-mix(in srgb, var(--primary-color) 50%, var(--primary-text-color));
          background: var(--card-background-color, #fff);
          cursor: pointer;
        }
        .day .add-block:focus-visible {
          outline: 2px solid ${BuschUI.tokens.focusColor};
          outline-offset: 2px;
        }
        .day .add-block.hervor {
          border-color: var(--primary-color);
          background: color-mix(in srgb, var(--primary-color) 14%, var(--card-background-color, #fff));
        }
        /* M77 (W21): no fading opacity; secondary text reaches >= 3:1 in light and dark, the reason is in title/aria. */
        .day .add-block:disabled { color: var(--secondary-text-color); cursor: not-allowed; }
        .readonly .add-block { display: none; }

        .track {
          position: relative;
          /* M24/M26: 44 px at every width, the track and its blocks are touch targets (DESIGN_GUIDELINES R06). */
          height: 44px;
          border-radius: var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
          background-color: var(--busch-schedule-track-color, var(--divider-color));
          /* #1320 (WCAG 1.4.11): the track is operated (tap adds a block); its frame in the secondary text
             colour reaches 3:1 on the card (4.81/6.13:1; the divider surface alone 1.32/1.83:1). */
          box-shadow: inset 0 0 0 1px var(--secondary-text-color);
          background-image: linear-gradient(
            to right,
            var(--card-background-color) 0 1px,
            transparent 1px
          );
          background-size: calc(100% / 8) 100%;
          overflow: hidden;
          cursor: crosshair;
          /* Waagrecht gehört uns, senkrecht bleibt das Scrollen der Seite. */
          touch-action: pan-y;
          user-select: none;
          -webkit-user-select: none;
        }
        .track:focus-visible {
          outline: 2px solid ${BuschUI.tokens.focusColor};
          outline-offset: 2px;
        }
        .readonly .track { cursor: default; }
        /* Uhrzeitlinie in der heutigen Spur. Der Ring in Kartenfarbe hält sie
           auf der Spur und auf einem Block sichtbar. */
        .track .now {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 2px;
          margin-left: -1px;
          border-radius: 1px;
          background: var(--primary-text-color);
          box-shadow: 0 0 0 1px var(--card-background-color, #fff);
          pointer-events: none;
          z-index: 1;
        }

        .block {
          position: absolute;
          top: 0;
          bottom: 0;
          /* M26 (E6): white on HA blue is 2.6:1. The default block is the blue mixed half with the card
             surface and carries the text colour: >= 4.5:1 in light and dark (tests/kontrast.test.js). The
             theme hook --busch-schedule-color still replaces the whole surface. */
          background: var(--busch-schedule-color, color-mix(in srgb, var(--primary-color) 50%, var(--card-background-color, #fff)));
          /* #1320 (WCAG 1.4.11): a 2 px frame, primary 60 % with the text colour, sets the block off the track
             by 3:1 (the half-mixed surface alone was about 1.4:1 on the divider track). */
          box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color));
          border-radius: var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
          color: var(--primary-text-color);
          font-size: var(--ha-font-size-s, 12px);
          line-height: 44px;
          text-align: center;
          font-variant-numeric: tabular-nums;
          min-width: 0;
          cursor: grab;
          box-sizing: border-box;
          /* Eigener Container je Block: nur so lässt sich die Beschriftung an
             der echten Pixelbreite ausrichten. Ein Prozentwert sagt nichts
             darüber, ob der Text hineinpasst — die Karte kann jede Breite
             haben. */
          container-type: inline-size;
          container-name: block;
        }
        /* Drei Stufen, gemessen an der echten Blockbreite: gar nichts, nur die
           Startzeit, oder die volle Spanne. Ein 3-Stunden-Block ist auf einer
           normal breiten Karte nur rund 50 px breit — "01:00-04:00" passt dort
           nicht, "01:00" schon. */
        /* M24: the block no longer clips (its grips may sit outside), so
           each caption clips itself (rule 1). */
        .block .cap-short, .block .cap-full {
          display: none;
          max-width: 100%;
          vertical-align: top;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
          /* Clear of the grip marks (12 px in from each edge); read-only has no grips. */
          box-sizing: border-box;
          padding: 0 var(--ha-space-4, 16px);
        }
        .readonly .block .cap-short, .readonly .block .cap-full { padding: 0; }
        @container (min-width: 68px) { .block .cap-short { display: inline-block; } }
        @container (min-width: 108px) {
          .block .cap-short { display: none; }
          .block .cap-full { display: inline-block; }
        }
        @container (min-width: 44px) { .readonly .block .cap-short { display: inline-block; } }
        @container (min-width: 88px) {
          .readonly .block .cap-short { display: none; }
          .readonly .block .cap-full { display: inline-block; }
        }
        .block.dragging { cursor: grabbing; opacity: 0.9; }
        .readonly .block { cursor: default; }

        /* M24: every grip has a 24 px hit area. On a block narrower than two
           grips both move outward, so a 20-minute block stays grippable and
           tappable; at the day edges they stay inside the track, which clips. */
        .handle {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 24px;
          cursor: ew-resize;
        }
        .handle.start { left: 0; }
        .handle.end { right: 0; }
        @container block (max-width: 47.98px) {
          .handle.start { left: -24px; }
          .handle.end { right: -24px; }
          .block.at-start .handle.start { left: 0; }
          .block.at-start .handle.end { right: auto; left: 24px; }
          .block.at-end .handle.end { right: 0; }
          .block.at-end .handle.start { left: auto; right: 24px; }
          /* A neighbour's outward grip shares the gap: each side claims at most
             half of it (--grip-room-*, set per block), so neither covers the other. */
          .block { --grip-room-start: 24px; --grip-room-end: 24px; }
          .block.near-start .handle.start { left: calc(-1 * var(--grip-room-start)); width: var(--grip-room-start); }
          .block.near-end .handle.end { right: calc(-1 * var(--grip-room-end)); width: var(--grip-room-end); }
          .block.at-start.near-end .handle.end { right: auto; left: 24px; width: clamp(0px, calc(100% + var(--grip-room-end) - 24px), 24px); }
          .block.at-end.near-start .handle.start { left: auto; right: 24px; width: clamp(0px, calc(100% + var(--grip-room-start) - 24px), 24px); }
          /* Outside the block the grip mark sits on the track: the block frame colour, 3:1 on the track (#1320). */
          .handle::after { background: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); opacity: 1; }
        }
        .handle::after {
          content: "";
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 2px;
          height: 12px;
          border-radius: 1px;
          /* #1320: full text colour; at 0.55 the operated grip mark lost its 3:1 on a light block. */
          background: var(--primary-text-color);
        }
        .readonly .handle { display: none; }

        .foot {
          display: flex;
          align-items: center;
          gap: var(--ha-space-2, 8px);
          margin-top: var(--ha-space-3, 12px);
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
        }
        .foot .hint { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }

        /* ── Dialoge ──────────────────────────────────────────────────────
           Anatomie nach docs/ui-regeln.md, Regel 2: Titel, Schließen-X oben
           links, Aktionsknöpfe unten rechts, Breite höchstens 560 px,
           Vollbild unter 450 px Breite oder 500 px Höhe.

           Der Stapelkontext braucht kein z-index: ein natives <dialog> im
           showModal-Zustand steht in der Top-Layer und liegt damit über
           JEDER Leaflet-Ebene, auch über deren 1000er Bedienelementen. */
        dialog {
          border: none;
          border-radius: var(--ha-card-border-radius, 12px);
          padding: 0;
          background: var(--card-background-color, #fff);
          color: var(--primary-text-color);
          max-width: min(92vw, 380px);
          width: 100%;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
        }
        dialog::backdrop { background: rgba(0, 0, 0, 0.45); }
        @media (max-width: 450px), (max-height: 500px) {
          dialog {
            max-width: 100%;
            width: 100%;
            height: 100%;
            max-height: 100%;
            border-radius: 0;
          }
          /* Am Handy stehen die Aktionsknoepfe unten fest (Regel 2). Das
             erledigt der Spaltenfluss allein: .dlg ist so hoch wie der
             Dialog, .body nimmt den ganzen Rest, .actions bleibt darunter.
             KEIN position: sticky — es waere hier wirkungslos (nur .body
             rollt) und Chromium liess bei jedem Groessenwechsel eine zweite,
             veraltete Fassung der Knopfzeile im Bild stehen. Gemessen: im DOM
             genau EIN .actions bei y=1152, im Bild zwei. */
          .dlg { display: flex; flex-direction: column; height: 100%; box-sizing: border-box; }
          .dlg .body { flex: 1 1 auto; overflow: auto; min-height: 0; }
        }
        /* Wackeln statt Schließen: die HA-Ausnahme für ein Formular mit
           ungespeicherten Änderungen (Regel 2). Nur der Blockdialog ist ein
           Formular; die Tagesansicht ist keins und schließt immer. */
        @keyframes busch-schedule-wackeln {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        dialog.wackelt { animation: busch-schedule-wackeln 0.25s ease-in-out; }
        /* M28: the shared dialog skeleton (BuschUI.styles): head with the X on the left and a one-line
           title, content, foot with Delete on the left and Cancel before Save on the right. The native
           <dialog> keeps its own frame; the skeleton classes sit inside it. */
        .dlg { padding: 0; }
        .dlg-kopf { margin-bottom: var(--ha-space-2, 8px); }
        .dlg-kopf button {
          flex: 0 0 auto;
          font: inherit;
          border: none;
          background: none;
          color: var(--secondary-text-color);
          width: 44px;
          height: 44px;
          line-height: 1;
          border-radius: 50%;
          cursor: pointer;
        }
        .dlg-kopf button:hover { background: var(--divider-color); }
        .fields { display: flex; gap: var(--ha-space-3, 12px); }
        .fields label {
          flex: 1 1 0;
          display: flex;
          flex-direction: column;
          gap: var(--ha-space-1, 4px);
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .fields input {
          font: inherit;
          font-size: var(--ha-font-size-l, 16px); /* unter 16px zoomt iOS beim Fokus hinein */
          padding: var(--ha-space-2, 8px) var(--ha-space-3, 12px);
          border-radius: var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
          border: 1px solid var(--divider-color);
          background: var(--card-background-color, #fff);
          color: var(--primary-text-color);
          min-width: 0;
        }
        .fields input:focus-visible {
          outline: 2px solid ${BuschUI.tokens.focusColor};
          outline-offset: -1px;
        }
        .dlg .note {
          margin-top: var(--ha-space-2, 8px);
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
          overflow-wrap: anywhere;
        }
        .dlg .msg {
          margin-top: var(--ha-space-3, 12px);
          font-size: var(--ha-font-size-m, 14px);
          color: color-mix(in srgb, var(--error-color, #db4437) 70%, var(--primary-text-color));
          overflow-wrap: anywhere;
        }
        .dlg .msg:empty { display: none; }
        /* M76 (F14): duration preview, the edited block (schedule colour) among the day's other blocks. */
        .dlg .dauer {
          margin-top: var(--ha-space-3, 12px);
          font-size: var(--ha-font-size-m, 14px);
          color: var(--primary-text-color);
          overflow-wrap: anywhere;
        }
        .vorschau {
          display: grid;
          gap: var(--ha-space-1, 4px);
          margin-top: var(--ha-space-2, 8px);
        }
        .v-spur {
          order: 1;
          position: relative;
          height: 24px;
          overflow: hidden;
          border-radius: var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
          background: var(--busch-schedule-track-color, var(--divider-color));
        }
        .v-skala {
          order: 2;
          display: flex;
          justify-content: space-between;
          gap: var(--ha-space-1, 4px);
          font-size: var(--ha-font-size-s, 12px);
          color: var(--secondary-text-color);
          min-width: 0;
        }
        .v-skala span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
        .v-seg {
          --v-a: 0%;
          --v-b: 0%;
          position: absolute;
          top: 0;
          bottom: 0;
          left: var(--v-a);
          width: var(--v-b);
          /* #1320 (WCAG 1.4.11): the preview segments reach 3:1 on the track and the card: other blocks in the
             secondary text colour, this block primary 60 % and a conflict red 60 % with the text colour. */
          background: var(--secondary-text-color);
        }
        .v-seg.v-dieser { background: var(--busch-schedule-color, color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color))); }
        .v-seg.v-konflikt { background: color-mix(in srgb, var(--error-color, #db4437) 60%, var(--primary-text-color)); }
        /* M76: on a phone the dialog is full screen (rule 2) and the preview becomes a vertical day column
           that takes the free height between the fields and the fixed actions. */
        @media (max-width: 450px) {
          .block-dialog .body { display: flex; flex-direction: column; }
          .block-dialog .vorschau { flex: 1 1 auto; min-height: 160px; grid-template-columns: auto 1fr; }
          .block-dialog .v-skala { order: 1; flex-direction: column; }
          .block-dialog .v-spur { order: 2; height: auto; }
          .block-dialog .v-seg { top: var(--v-a); height: var(--v-b); bottom: auto; left: 0; width: 100%; }
        }
        .actions { margin: var(--ha-space-2, 8px) 0 0; }
        /* .busch-btn sets display, which beats the UA rule for [hidden]: hide Delete for a new block. */
        .actions .busch-btn[hidden] { display: none; }
        /* M62: the dialog actions are the shared .busch-btn (secondary with a frame, primary filled);
           only the label clipping stays here (rule 1). */
        .actions .busch-btn {
          font-size: var(--ha-font-size-m, 14px);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        /* M26 (E6): the shared primary (white on HA blue 2.6:1) and destructive (red on white 4.3:1)
           reach 4.5:1 toward the text colour, as in the Unraid cards; blue and red stay surface and frame. */
        .actions .busch-btn[data-variant="primary"] {
          background: color-mix(in srgb, var(--primary-color) 50%, var(--card-background-color, #fff));
          color: var(--primary-text-color);
        }
        .actions .busch-btn[data-variant="destructive"] { color: color-mix(in srgb, var(--error-color, #db4437) 70%, var(--primary-text-color)); }
        .actions .busch-btn[data-variant="secondary"]:hover,
        .actions .busch-btn[data-variant="destructive"]:hover { background: var(--secondary-background-color, transparent); }

        .choices { display: flex; flex-direction: column; }
        .choices button {
          font: inherit;
          font-size: var(--ha-font-size-m, 14px);
          text-align: left;
          border: none;
          background: none;
          color: var(--primary-text-color);
          padding: var(--ha-space-3, 12px) var(--ha-space-2, 8px);
          border-radius: var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
          cursor: pointer;
          min-width: 0;
          min-height: 44px; /* M26 touch minimum; 12 px padding + one line measured 40 px */
          overflow-wrap: anywhere;
        }
        .choices button:hover { background: var(--divider-color); }
        .choices button.danger { color: color-mix(in srgb, var(--error-color, #db4437) 70%, var(--primary-text-color)); }
        @media (prefers-reduced-motion: reduce) { dialog.wackelt { animation: none; } }
      </style>

      <ha-card>
        <div class="head">
          <ha-icon></ha-icon>
          <div class="text">
            <div class="name"></div>
            <div class="sub"></div>
          </div>
          <div class="status" role="status" aria-live="polite"></div>
        </div>
        <div class="zustand busch-zustand" role="status" aria-live="polite"></div>
        <div class="ruler"><div class="spacer"></div><div class="scale"></div></div>
        <div class="days"></div>
        <div class="foot">
          <div class="hint"></div>
        </div>
        <div id="busch-block-bedienung" class="block-bedienung" hidden></div>
        <div id="busch-tag-voll" class="tag-voll" hidden></div>
      </ha-card>

      <dialog class="block-dialog" aria-modal="true" aria-labelledby="busch-block-title">
        <div class="dlg">
          <div class="dlg-kopf busch-dialog-head">
            <button class="dlg-x busch-dialog-close" data-act="cancel"><ha-icon icon="mdi:close"></ha-icon></button>
            <h2 id="busch-block-title" class="busch-dialog-title"></h2>
          </div>
          <div class="body busch-dialog-content">
            <div class="fields">
              <label><span class="l-from"></span> <input type="time" class="f-from"></label>
              <label><span class="l-to"></span> <input type="time" class="f-to"></label>
            </div>
            <div class="note"></div>
            <div class="msg" role="status" aria-live="polite"></div>
            <div class="dauer"></div>
            <div class="vorschau" aria-hidden="true">
              <div class="v-skala"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
              <div class="v-spur"></div>
            </div>
          </div>
          <menu class="actions busch-dialog-foot">
            <button class="busch-btn dlg-del" data-variant="destructive" data-act="delete"></button>
            <button class="busch-btn" data-variant="secondary" data-act="cancel"></button>
            <button class="busch-btn" data-variant="primary" data-act="ok"></button>
          </menu>
        </div>
      </dialog>

      <dialog class="day-dialog" aria-modal="true" aria-labelledby="busch-day-title">
        <div class="dlg">
          <div class="dlg-kopf busch-dialog-head">
            <button class="dlg-x busch-dialog-close" data-act="cancel"><ha-icon icon="mdi:close"></ha-icon></button>
            <h2 id="busch-day-title" class="busch-dialog-title"></h2>
          </div>
          <div class="body busch-dialog-content">
            <div class="choices">
              <button data-act="all"></button>
              <button data-act="weekdays"></button>
              <button data-act="weekend"></button>
              <button data-act="clear" class="danger"></button>
            </div>
          </div>
          <menu class="actions busch-dialog-foot">
            <button class="busch-btn" data-variant="secondary" data-act="cancel"></button>
          </menu>
        </div>
      </dialog>
    `;

    // Shared state block, base components and header steps (opt-in classes).
    const ui = document.createElement("style");
    ui.textContent = BuschUI.cardStyles;
    this.shadowRoot.prepend(ui);

    this._els = {
      card: this.shadowRoot.querySelector("ha-card"),
      head: this.shadowRoot.querySelector(".head"),
      icon: this.shadowRoot.querySelector(".head ha-icon"),
      name: this.shadowRoot.querySelector(".head .name"),
      sub: this.shadowRoot.querySelector(".head .sub"),
      status: this.shadowRoot.querySelector(".head .status"),
      zustand: this.shadowRoot.querySelector(".zustand"),
      scale: this.shadowRoot.querySelector(".ruler .scale"),
      days: this.shadowRoot.querySelector(".days"),
      hint: this.shadowRoot.querySelector(".foot .hint"),
      bedienung: this.shadowRoot.querySelector(".block-bedienung"),
      tagVoll: this.shadowRoot.querySelector(".tag-voll"),
      blockDialog: this.shadowRoot.querySelector(".block-dialog"),
      dayDialog: this.shadowRoot.querySelector(".day-dialog"),
    };

    this._buildRuler();
    this._renderTexte();
    this._wireDialogs();
  }

  /** Alles Feste im Aufbau, das Text ist — aus dem Wörterbuch, in der
   *  Sprache von `hass.locale.language`. Läuft beim Aufbau und noch einmal,
   *  sobald `hass` da ist: beim Aufbau gibt es ihn noch nicht. */
  _renderTexte() {
    if (!this._els) return;
    const t = this._texte;
    const setze = (sel, wert) => {
      const el = this.shadowRoot.querySelector(sel);
      if (el) el.textContent = wert;
    };
    setze(".block-dialog .l-from", t.von);
    setze(".block-dialog .l-to", t.dialogBis);
    setze(".block-dialog .actions button[data-act='cancel']", t.abbrechen);
    setze(".block-dialog .actions button[data-act='ok']", t.speichern);
    setze(".block-dialog .actions button[data-act='delete']", t.loeschen);
    setze(".day-dialog .actions button[data-act='cancel']", t.abbrechen);
    setze(".day-dialog .choices button[data-act='all']", t.kopierenAlle);
    setze(".day-dialog .choices button[data-act='weekdays']", t.kopierenWerktage);
    setze(".day-dialog .choices button[data-act='weekend']", t.kopierenWochenende);
    setze(".day-dialog .choices button[data-act='clear']", t.tagLeeren);
    // Der Hinweis unter den Zeitfeldern enthält ein <b>; er ist der einzige
    // Text der Karte mit Auszeichnung und der einzige Grund für innerHTML.
    // Die Quelle ist das eigene Wörterbuch, nie Nutzereingabe.
    const note = this.shadowRoot.querySelector(".block-dialog .note");
    if (note) note.innerHTML = t.mitternacht;
    for (const [sel, titel] of [
      [".block-dialog .dlg-x", t.schliessen],
      [".day-dialog .dlg-x", t.schliessen],
    ]) {
      const el = this.shadowRoot.querySelector(sel);
      if (!el) continue;
      el.setAttribute("title", titel);
      el.setAttribute("aria-label", titel);
    }
    // Delete has a visible label; the tooltip names what it deletes.
    this.shadowRoot.querySelector(".block-dialog .dlg-del")?.setAttribute("title", t.blockLoeschen);
  }

  _buildRuler() {
    const marks = [];
    for (let hour = 0; hour <= 24; hour += 3) {
      const edge = hour === 0 ? "start" : hour === 24 ? "end" : "";
      const minor = hour % 6 === 0 ? "0" : "1";
      marks.push(
        `<span style="left:${(hour / 24) * 100}%" data-edge="${edge}" data-minor="${minor}">${hour}</span>`
      );
    }
    this._els.scale.innerHTML = marks.join("");
  }

  _wireDialogs() {
    const blockDialog = this._els.blockDialog;
    for (const feld of blockDialog.querySelectorAll(".f-from, .f-to")) {
      feld.addEventListener("input", () => this._dauerVorschau());
    }
    blockDialog.addEventListener("click", (event) => {
      // R04: Der Zeitblockeditor bleibt auch unverändert bei Außenklick offen.
      if (event.target === blockDialog) {
        this._resolveBlockDialog("scrim");
        return;
      }
      const button = event.target.closest("button");
      if (!button) return;
      event.preventDefault();
      this._resolveBlockDialog(button.dataset.act);
    });
    // Escape löst am nativen <dialog> `cancel` aus. Der Vorgabeweg würde den
    // Dialog schließen, ohne den eigenen Verlaufseintrag abzuräumen — deshalb
    // abgefangen und über denselben Weg geführt wie jeder andere Schließer.
    blockDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this._resolveBlockDialog("escape");
    });
    // Escape stays in the dialog; Tab is kept inside by BuschUI.focusTrap (M28).
    blockDialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") event.stopPropagation();
    });

    const dayDialog = this._els.dayDialog;
    dayDialog.addEventListener("click", (event) => {
      if (event.target === dayDialog) {
        this._dialogSchliessen(dayDialog);
        this._dayTarget = null;
        return;
      }
      const button = event.target.closest("button");
      if (!button) return;
      event.preventDefault();
      this._dialogSchliessen(dayDialog);
      this._applyDayAction(button.dataset.act);
    });
    dayDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this._dialogSchliessen(dayDialog);
      this._dayTarget = null;
    });
  }

  /* ── Verlauf: Zurück-Taste und Zurück-Geste ──────────────────────────────
   *
   * `docs/ui-regeln.md`, Regel 2: Ein Popup schließt mit der Zurück-Taste,
   * OHNE die Seite zu verlassen. M28: beide Dialoge nutzen dafür den einen
   * gemeinsamen Baustein `BuschUI.dialogHistory` (ein eigener Eintrag je
   * Dialog, `popstate` schließt, eigenes Schließen gibt den Eintrag nur zurück,
   * wenn er obenauf liegt) und `BuschUI.focusTrap` (Tab bleibt im Dialog).
   * Die Karte selbst ruft kein `pushState` mehr auf.
   * ────────────────────────────────────────────────────────────────────── */

  /** Name des eigenen Verlaufseintrags eines der beiden Dialoge. */
  _dialogName(dialog) {
    return dialog === this._els.dayDialog
      ? "busch-schedule-card:tag"
      : "busch-schedule-card:block";
  }

  _dialogOeffnen(dialog) {
    if (dialog.open) return;
    const opener = this.shadowRoot.activeElement || document.activeElement;
    const day = this._dialogTarget?.day;
    dialog.addEventListener("close", () => {
      const fallback = day && this.shadowRoot.querySelector(`.track[data-day="${day}"]`);
      (opener?.isConnected ? opener : fallback)?.focus?.();
    }, { once: true });
    dialog._buschFalle?.release({ returnFocus: false });
    dialog._buschFalle = BuschUI.focusTrap(dialog);
    dialog.showModal();
    if (typeof history === "undefined") return;
    try {
      // Preserve host history keys and its native opensDialog convention.
      history.replaceState({ ...history.state, opensDialog: true }, "");
    } catch (fehler) { /* private mode: Escape, X and Cancel still work */ }
    this._dialogVerlauf(dialog);
  }

  /** Ein eigener Verlaufseintrag; Zurück schließt (oder schützt ungespeicherte Eingaben). */
  _dialogVerlauf(dialog) {
    dialog._buschVerlauf = BuschUI.dialogHistory({
      name: this._dialogName(dialog),
      onClose: () => this._dialogZurueck(dialog),
    });
  }

  /** Browser- oder Handy-Zurück hat den eigenen Eintrag schon entfernt. */
  _dialogZurueck(dialog) {
    dialog._buschVerlauf = null;
    if (dialog === this._els.blockDialog && dialog.open && this._blockGeaendert()) {
      // Wieder einsetzen, ohne die HA-Seite zu verlassen oder Eingaben zu verlieren.
      this._dialogVerlauf(dialog);
      dialog.querySelector(".msg").textContent = this._texte.ungespeichert;
      this._wackeln(dialog);
      return;
    }
    this._dialogZu(dialog);
    if (dialog === this._els.blockDialog) this._dialogTarget = null;
    else this._dayTarget = null;
  }

  /** Schließt den Dialog und gibt genau den eigenen Verlaufseintrag zurück. */
  _dialogSchliessen(dialog) {
    const verlauf = dialog._buschVerlauf;
    dialog._buschVerlauf = null;
    verlauf?.close();
    this._dialogZu(dialog);
  }

  _dialogZu(dialog) {
    dialog._buschFalle?.release({ returnFocus: false });
    dialog._buschFalle = null;
    if (dialog.open) dialog.close();
  }

  /** Kurzes Wackeln statt Schließen — die HA-Ausnahme für ein Formular mit
   *  ungespeicherten Änderungen (Regel 2). */
  _wackeln(dialog) {
    dialog.classList.remove("wackelt");
    // Neuzeichnen erzwingen, sonst startet die Animation beim zweiten Mal nicht.
    void dialog.offsetWidth;
    dialog.classList.add("wackelt");
    setTimeout(() => dialog.classList.remove("wackelt"), 300);
  }

  /* ── Zeichnen ───────────────────────────────────────────────────────── */

  _renderAll() {
    this._renderHeader();
    this._renderDays();
    this._renderStatus("");
  }

  _renderStatus(text) {
    if (!this._els) return;
    const t = this._texte;
    // M27: without a plan the first load and every error use the shared state block (an
    // error offers a reload, R12); with a plan the small header status keeps "Saving …".
    const ersterStand = !this._model && text === t.laden;
    this._els.status.textContent = ersterStand ? "" : text;
    buschZustand(this._els.zustand, this._error
      ? { kind: "error", title: this._error, action: { label: t.erneutLaden, text: t.erneutLaden, onClick: () => this._load(true) } }
      : ersterStand ? { kind: "loading", title: t.laden } : null);
    const hint = this._els.hint;
    hint.textContent = this._yamlOnly
      ? t.hinweisNurLesen
      : this._readonly
        ? t.hinweisSchreibschutz
        : t.hinweisZiehen;
  }

  _renderHeader() {
    if (!this._els || !this._hass || !this._config) return;
    const state = this._hass.states[this._config.entity];
    const isOn = state?.state === "on";
    this._els.head.classList.toggle("on", isOn);
    this._els.icon.setAttribute(
      "icon",
      state?.attributes?.icon || this._config.icon || "mdi:calendar-clock"
    );
    this._els.name.textContent =
      this._config.title || state?.attributes?.friendly_name || this._config.entity;
    // M61: the family-wide card header (title step 1, subtitle), named after the current title.
    BuschUI.header({ node: this._els.head, titleNode: this._els.name, subtitleNode: this._els.sub, level: 1 });

    if (!state) {
      this._els.sub.textContent = this._texte.entitaetFehlt;
      return;
    }
    const parts = [isOn ? this._texte.ein : this._texte.aus];
    const next = scheduleNextLabel(state.attributes?.next_event, this._hass, this._texte);
    if (next) parts.push(`${isOn ? this._texte.bis : this._texte.ab} ${next.text}`);
    this._els.sub.textContent = parts.join(" · ");
    this._els.sub.title = next ? next.title : "";
  }

  _renderDays() {
    if (!this._els) return;
    const container = this._els.days;
    if (!this._model) {
      container.replaceChildren();
      return;
    }
    const focused = this.shadowRoot.activeElement;
    const focusedDay = focused?.closest?.(".day")?.dataset.day;
    const dayScrollTop = container.scrollTop;
    const trackScroll = new Map([...container.querySelectorAll(".track")].map((track) => [track.dataset.day, track.scrollLeft]));
    this._els.card.classList.toggle("readonly", this._readonly);
    const labels = this._dayLabels();
    const existingDays = new Map([...container.querySelectorAll(":scope > .day")].map((row) => [row.dataset.day, row]));
    const ordered = this._orderedDays();
    const planEmpty = ordered.every((day) => !(this._model[day] || []).length);
    if (this._els.bedienung) this._els.bedienung.textContent = this._texte.blockBedienung;
    if (this._els.tagVoll) this._els.tagVoll.textContent = this._texte.tagVoll;
    for (const [dayPosition, day] of ordered.entries()) {
      let row = existingDays.get(day);
      if (!row) {
        row = document.createElement("div");
        row.className = "day";
        row.dataset.day = day;
        const label = document.createElement("div");
        label.className = "label";
        label.addEventListener("click", () => this._openDayDialog(day));
        label.style.cursor = "pointer";
        const track = document.createElement("div");
        track.className = "track";
        track.dataset.day = day;
        track.tabIndex = 0;
        track.setAttribute("role", "group");
        track.addEventListener("pointerdown", (event) => this._onPointerDown(event));
        const add = document.createElement("button");
        add.type = "button";
        add.className = "add-block";
        add.dataset.day = day;
        add.innerHTML = '<ha-icon icon="mdi:plus" aria-hidden="true"></ha-icon>';
        add.addEventListener("click", () => this._openNewBlockDialog(day));
        row.append(label, track, add);
      }
      existingDays.delete(day);
      const label = row.querySelector(".label");
      label.textContent = labels[day].short;
      const track = row.querySelector(".track");
      const add = row.querySelector(".add-block");
      add.setAttribute("aria-label", `${this._texte.blockHinzufuegen}: ${labels[day].long}`);

      const blocks = this._model[day] || [];
      const step = this._config.step || 15;
      // M77 (W21): a full day says why its plus is locked (tooltip and description).
      const voll = !this._freieLuecken(blocks).some((gap) => gap.max - gap.min >= step);
      add.disabled = this._readonly || voll;
      add.title = voll ? `${labels[day].long}: ${this._texte.tagVoll}` : `${this._texte.blockHinzufuegen}: ${labels[day].long}`;
      if (voll) add.setAttribute("aria-describedby", "busch-tag-voll");
      else add.removeAttribute("aria-describedby");
      add.classList.toggle("hervor", planEmpty && !add.disabled);
      const byKey = new Map([...track.querySelectorAll(":scope > .block")].map((block) => [block.dataset.key, block]));
      blocks.forEach((block, index) => {
        block._key ||= `b${++this._blockKeyCounter}`;
        let element = byKey.get(block._key);
        if (!element) {
          element = document.createElement("div");
          element.className = "block";
          element.tabIndex = 0;
          element.setAttribute("role", "button");
          element.setAttribute("aria-describedby", "busch-block-bedienung");
          for (const name of ["handle start", "cap-short", "cap-full", "handle end"]) {
            const part = document.createElement("span");
            part.className = name;
            element.append(part);
          }
          element.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              const current = this._model?.[day]?.findIndex((item) => item._key === element.dataset.key) ?? -1;
              if (current >= 0) this._openBlockDialog(day, current);
            }
          });
        }
        byKey.delete(block._key);
        element.dataset.day = day;
        element.dataset.key = block._key;
        element.dataset.index = String(index);
        const from = formatClock(block.start);
        const to = formatClock(block.end);
        const text = `${from}–${to}`;
        element.style.left = `${(block.start / MINUTES_PER_DAY) * 100}%`;
        element.style.width = `${((block.end - block.start) / MINUTES_PER_DAY) * 100}%`;
        element.title = text;
        element.setAttribute("aria-label", buschFuellen(this._texte.blockName, { day: labels[day].long, start: from, end: to }));
        element.classList.toggle("at-start", block.start <= 0);
        element.classList.toggle("at-end", block.end >= MINUTES_PER_DAY);
        // Room for an outward grip: half the gap to the neighbour, as a share of this block's width.
        const prev = blocks[index - 1];
        const next = blocks[index + 1];
        for (const [side, gap] of [["start", prev && block.start - prev.end], ["end", next && next.start - block.end]]) {
          element.classList.toggle(`near-${side}`, gap !== undefined);
          if (gap === undefined) element.style.removeProperty(`--grip-room-${side}`);
          else element.style.setProperty(`--grip-room-${side}`, `min(24px, ${((Math.max(0, gap) / 2 / (block.end - block.start)) * 100).toFixed(4)}%)`);
        }
        element.querySelector(".cap-short").textContent = from;
        element.querySelector(".cap-full").textContent = text;
        if (track.children[index] !== element) track.insertBefore(element, track.children[index] || null);
      });
      for (const element of byKey.values()) element.remove();
      if (container.children[dayPosition] !== row) container.insertBefore(row, container.children[dayPosition] || null);
    }
    for (const row of existingDays.values()) row.remove();
    this._renderNow(labels);
    if (focused?.isConnected && container.contains(focused) && this.shadowRoot.activeElement !== focused) {
      focused.focus({ preventScroll: true });
    } else if (focusedDay && !focused?.isConnected) {
      container.querySelector(`.track[data-day="${focusedDay}"]`)?.focus({ preventScroll: true });
    }
    container.scrollTop = dayScrollTop;
    for (const track of container.querySelectorAll(".track")) track.scrollLeft = trackScroll.get(track.dataset.day) || 0;
  }

  /** Heute-Markierung und Uhrzeitlinie. Läuft nach jedem Zeichnen und
   *  minütlich, deshalb ohne den Rest der Tageszeilen anzufassen. */
  _renderNow(labels = this._dayLabels()) {
    if (!this._els?.days || !this._config) return;
    const now = this._config.highlight_today ? scheduleNow(this._hass) : null;
    for (const row of this._els.days.querySelectorAll(":scope > .day")) {
      const day = row.dataset.day;
      const isToday = day === now?.day;
      row.classList.toggle("today", isToday);
      const name = isToday ? `${labels[day].long}, ${this._texte.heute}` : labels[day].long;
      row.querySelector(".label").title = name;
      const track = row.querySelector(".track");
      track.setAttribute("aria-label", name);
      let line = track.querySelector(":scope > .now");
      if (!isToday) {
        line?.remove();
        continue;
      }
      if (!line) {
        line = document.createElement("div");
        line.className = "now";
        line.setAttribute("aria-hidden", "true");
      }
      line.style.left = `${(now.minute / MINUTES_PER_DAY) * 100}%`;
      // Immer als letztes Kind: die Blöcke werden über ihre Position unter
      // den Kindern der Spur einsortiert.
      if (track.lastElementChild !== line) track.append(line);
    }
  }

  /* ── Ziehen, Größe ändern, Anlegen ──────────────────────────────────── */

  _minuteAt(clientX, rect) {
    const ratio = (clientX - rect.left) / rect.width;
    return clamp(ratio * MINUTES_PER_DAY, 0, MINUTES_PER_DAY);
  }

  _snap(minute) {
    const step = this._config.step || 15;
    return clamp(Math.round(minute / step) * step, 0, MINUTES_PER_DAY);
  }

  _onPointerDown(event) {
    if (this._readonly || !this._model) return;
    if (event.button !== undefined && event.button !== 0) return;

    const track = event.currentTarget;
    const day = track.dataset.day;
    const blocks = this._model[day];
    const rect = track.getBoundingClientRect();
    const minute = this._minuteAt(event.clientX, rect);

    const blockEl = event.target.closest(".block");
    let drag;

    if (blockEl) {
      const index = Number(blockEl.dataset.index);
      const handle = event.target.closest(".handle");
      const mode = handle ? (handle.classList.contains("start") ? "start" : "end") : "move";
      drag = {
        mode,
        day,
        index,
        rect,
        track,
        element: blockEl,
        origin: minute,
        startedAt: { ...blocks[index] },
        moved: false,
      };
    } else {
      const gap = gapAt(blocks, minute);
      if (!gap) return;
      const anchor = clamp(this._snap(minute), gap.min, gap.max);
      drag = {
        mode: "create",
        day,
        index: -1,
        rect,
        track,
        element: null,
        origin: minute,
        anchor,
        gap,
        moved: false,
      };
    }

    this._drag = drag;
    track.setPointerCapture(event.pointerId);
    const onMove = (moveEvent) => this._onPointerMove(moveEvent);
    const onUp = (upEvent) => {
      track.removeEventListener("pointermove", onMove);
      track.removeEventListener("pointerup", onUp);
      track.removeEventListener("pointercancel", onUp);
      try {
        track.releasePointerCapture(upEvent.pointerId);
      } catch {
        /* Zeiger war schon frei. */
      }
      this._onPointerUp(upEvent);
    };
    track.addEventListener("pointermove", onMove);
    track.addEventListener("pointerup", onUp);
    track.addEventListener("pointercancel", onUp);
  }

  _onPointerMove(event) {
    const drag = this._drag;
    if (!drag) return;
    const minute = this._minuteAt(event.clientX, drag.rect);
    const pixels = Math.abs(minute - drag.origin) * (drag.rect.width / MINUTES_PER_DAY);
    if (!drag.moved && pixels < 4) return;
    drag.moved = true;
    event.preventDefault();

    const blocks = this._model[drag.day];

    if (drag.mode === "create") {
      if (!drag.element) {
        const element = document.createElement("div");
        element.className = "block dragging";
        drag.track.appendChild(element);
        drag.element = element;
      }
      const other = clamp(this._snap(minute), drag.gap.min, drag.gap.max);
      const start = Math.min(drag.anchor, other);
      const end = Math.max(drag.anchor, other);
      drag.preview = { start, end };
      this._paint(drag.element, start, end);
      return;
    }

    const { min, max } = freeRange(blocks, drag.index);
    const base = drag.startedAt;
    const step = this._config.step || 15;
    let start = base.start;
    let end = base.end;

    if (drag.mode === "move") {
      const length = base.end - base.start;
      const delta = this._snap(minute) - this._snap(drag.origin);
      start = clamp(base.start + delta, min, max - length);
      end = start + length;
    } else if (drag.mode === "start") {
      start = clamp(this._snap(minute), min, base.end - step);
      end = base.end;
    } else {
      start = base.start;
      end = clamp(this._snap(minute), base.start + step, max);
    }

    drag.preview = { start, end };
    drag.element.classList.add("dragging");
    this._paint(drag.element, start, end);
  }

  _paint(element, start, end) {
    element.style.left = `${(start / MINUTES_PER_DAY) * 100}%`;
    element.style.width = `${((end - start) / MINUTES_PER_DAY) * 100}%`;
  }

  _onPointerUp() {
    const drag = this._drag;
    this._drag = null;
    if (!drag) return;
    if (this._feedLate) {
      // A feed change came while dragging. A save started below reads when it is done.
      this._feedLate = false;
      Promise.resolve().then(() => { if (!this._saving && !this._drag) this._load(false); });
    }

    if (this._readonly) {
      drag.element?.remove();
      this._renderDays();
      return;
    }

    const blocks = this._model[drag.day];

    // Kein Zug: ein Tippen. Auf einem Block öffnet das den Dialog, auf freier
    // Fläche entsteht ein Block in Standardlänge.
    if (!drag.moved) {
      if (drag.mode === "create") {
        const step = this._config.step || 15;
        const length = Math.max(step, 60);
        const gap = drag.gap;
        let start = clamp(drag.anchor, gap.min, Math.max(gap.min, gap.max - length));
        let end = Math.min(start + length, gap.max);
        if (end - start < step) {
          start = gap.min;
          end = gap.max;
        }
        if (end - start < step) return;
        blocks.push({ start, end });
        blocks.sort((a, b) => a.start - b.start);
        this._renderDays();
        this._save();
      } else {
        this._openBlockDialog(drag.day, drag.index);
      }
      return;
    }

    if (drag.mode === "create") {
      const preview = drag.preview;
      drag.element?.remove();
      const step = this._config.step || 15;
      if (!preview || preview.end - preview.start < step) {
        this._renderDays();
        return;
      }
      blocks.push({ start: preview.start, end: preview.end });
    } else if (drag.preview) {
      blocks[drag.index] = {
        ...blocks[drag.index],
        start: drag.preview.start,
        end: drag.preview.end,
      };
    }

    blocks.sort((a, b) => a.start - b.start);
    this._renderDays();
    this._save();
  }

  /* ── Dialoge ────────────────────────────────────────────────────────── */

  _openBlockDialog(day, index) {
    if (this._readonly) return;
    const block = this._model?.[day]?.[index];
    if (!block) return;
    block._key ||= `b${++this._blockKeyCounter}`;
    this._openDialogForBlock(day, block, index, false);
  }

  _openNewBlockDialog(day) {
    if (this._readonly || !this._model) return;
    const blocks = this._model[day] || [];
    const step = this._config.step || 15;
    let start = null;
    for (const gap of this._freieLuecken(blocks)) {
      if (gap.max - gap.min >= step) {
        start = gap.min;
        break;
      }
    }
    if (start === null) return;
    const gap = this._freieLuecken(blocks).find((candidate) => candidate.min === start);
    const end = Math.min(start + 60, gap.max);
    const block = { start, end, data: undefined, _key: `b${++this._blockKeyCounter}` };
    this._openDialogForBlock(day, block, -1, true);
  }

  _freieLuecken(blocks) {
    const gaps = [];
    let cursor = 0;
    for (const block of blocks) {
      if (block.start > cursor) gaps.push({ min: cursor, max: block.start });
      cursor = Math.max(cursor, block.end);
    }
    if (cursor < MINUTES_PER_DAY) gaps.push({ min: cursor, max: MINUTES_PER_DAY });
    return gaps;
  }

  _openDialogForBlock(day, block, index, isNew) {
    if (this._readonly) return;
    const labels = this._dayLabels();
    const dialog = this._els.blockDialog;
    // Das native Zeitfeld formatiert nach Sprache. Ohne diesen Hinweis richtet
    // es sich nach dem Browser und zeigt womöglich AM/PM, während der Rest der
    // Karte 24 Stunden anzeigt.
    dialog.lang = this._hass?.locale?.language || "de";
    dialog.querySelector("h2").textContent = labels[day].long;
    dialog.querySelector(".f-from").value = toInputTime(block.start);
    dialog.querySelector(".f-to").value = toInputTime(block.end);
    dialog.querySelector(".msg").textContent = "";
    dialog.querySelector(".dlg-del").hidden = isNew;
    // Ausgangsstand für die HA-Ausnahme „Formular mit ungespeicherten
    // Änderungen schließt nicht auf Escape oder Scrim".
    this._dialogStand = this._blockStand();
    this._dialogTarget = { day, index, key: block._key, isNew, start: block.start, end: block.end, conflict: false };
    this._dauerVorschau();
    this._dialogOeffnen(dialog);
  }

  /** M76 (F14): duration and place of the edited block in its day, live from the two time fields.
   *  Other blocks of the day stay grey, an overlap turns the edited block red. */
  _dauerVorschau() {
    const dialog = this._els?.blockDialog, target = this._dialogTarget;
    const dauer = dialog?.querySelector(".dauer"), spur = dialog?.querySelector(".v-spur");
    if (!dauer || !spur || !target) return;
    const von = dialog.querySelector(".f-from").value, bis = dialog.querySelector(".f-to").value;
    const start = parseScheduleTime(von);
    const roh = parseScheduleTime(bis);
    const end = roh === 0 ? MINUTES_PER_DAY : roh;
    const gueltig = Boolean(von && bis) && start < end;
    const t = this._texte;
    if (gueltig) {
      const h = Math.floor((end - start) / 60), m = (end - start) % 60;
      const teil = [h ? buschFuellen(t.dauerStunden, { h }) : "", m ? buschFuellen(t.dauerMinuten, { m }) : ""];
      dauer.textContent = buschFuellen(t.dauer, { dauer: teil.filter(Boolean).join(" ") });
    } else {
      dauer.textContent = t.dauerOffen;
    }
    const prozent = (minuten) => `${Math.round((minuten / MINUTES_PER_DAY) * 100000) / 1000}%`;
    const segment = (a, e, klasse) => {
      const el = document.createElement("div");
      el.className = `v-seg ${klasse}`;
      el.style.setProperty("--v-a", prozent(a));
      el.style.setProperty("--v-b", prozent(e - a));
      return el;
    };
    const andere = (this._model?.[target.day] || []).filter((block) => block._key !== target.key);
    const teile = andere.map((block) => segment(block.start, block.end, "v-andere"));
    if (gueltig) {
      const konflikt = andere.some((block) => start < block.end && end > block.start);
      teile.push(segment(start, end, konflikt ? "v-dieser v-konflikt" : "v-dieser"));
    }
    spur.replaceChildren(...teile);
  }

  /** Was gerade in den beiden Zeitfeldern steht — für den Vergleich mit dem
   *  Stand beim Öffnen. */
  _blockStand() {
    const dialog = this._els.blockDialog;
    return [
      dialog.querySelector(".f-from").value,
      dialog.querySelector(".f-to").value,
    ].join("|");
  }

  /** Hat der Nutzer im Blockdialog etwas geändert, ohne zu speichern? */
  _blockGeaendert() {
    return this._dialogStand !== undefined && this._blockStand() !== this._dialogStand;
  }

  _resolveBlockDialog(action) {
    const dialog = this._els.blockDialog;
    const target = this._dialogTarget;
    if (!target) {
      this._dialogSchliessen(dialog);
      return;
    }

    // R04: Außenklick ist im Bearbeitungsdialog niemals ein Abbruch.
    if (action === "scrim") return;
    if (action === "escape") {
      if (this._blockGeaendert()) {
        dialog.querySelector(".msg").textContent = this._texte.ungespeichert;
        this._wackeln(dialog);
        return;
      }
      action = "cancel";
    }

    if (action === "cancel") {
      if (this._blockGeaendert() && !window.confirm(this._texte.verwerfen)) return;
      this._dialogSchliessen(dialog);
      this._dialogTarget = null;
      return;
    }

    if (action === "delete" && target.isNew) {
      this._dialogSchliessen(dialog);
      this._dialogTarget = null;
      return;
    }

    if (this._readonly && ["ok", "delete"].includes(action)) {
      dialog.querySelector(".msg").textContent = this._texte.schreibgeschuetzt;
      return;
    }

    const blocks = this._model[target.day] || [];
    const targetIndex = target.isNew ? -1 : blocks.findIndex((block) => block._key === target.key);
    if (action === "ok" || action === "delete") {
      if (target.conflict || (!target.isNew && targetIndex < 0)) {
        dialog.querySelector(".msg").textContent = this._texte.konflikt;
        return;
      }
    }

    if (action === "delete") {
      const labels = this._dayLabels();
      const block = blocks[targetIndex];
      const bestaetigung = buschFuellen(this._texte.blockLoeschenBestaetigen, {
        day: labels[target.day].long,
        start: formatClock(block.start),
        end: formatClock(block.end),
      });
      if (!window.confirm(bestaetigung)) return;
      blocks.splice(targetIndex, 1);
      this._dialogSchliessen(dialog);
      this._dialogTarget = null;
      this._renderDays();
      this._save();
      return;
    }

    const fromValue = dialog.querySelector(".f-from").value;
    const toValue = dialog.querySelector(".f-to").value;
    const message = dialog.querySelector(".msg");
    if (!fromValue || !toValue) {
      message.textContent = this._texte.fehlerBeideZeiten;
      return;
    }

    const start = parseScheduleTime(fromValue);
    // 00:00 als Ende kann nur das Tagesende meinen — from < to ist Pflicht.
    const parsedTo = parseScheduleTime(toValue);
    const end = parsedTo === 0 ? MINUTES_PER_DAY : parsedTo;

    if (start >= end) {
      message.textContent = this._texte.fehlerReihenfolge;
      return;
    }
    const others = blocks.filter((block) => block._key !== target.key);
    if (others.some((block) => start < block.end && end > block.start)) {
      message.textContent = this._texte.fehlerUeberschneidung;
      return;
    }

    if (target.isNew) blocks.push({ start, end, data: undefined, _key: target.key });
    else blocks[targetIndex] = { ...blocks[targetIndex], start, end };
    blocks.sort((a, b) => a.start - b.start);
    this._dialogSchliessen(dialog);
    this._dialogTarget = null;
    this._renderDays();
    this._save();
  }

  _openDayDialog(day) {
    if (this._readonly || !this._model) return;
    const labels = this._dayLabels();
    const dialog = this._els.dayDialog;
    dialog.querySelector("h2").textContent = labels[day].long;
    this._dayTarget = day;
    this._dialogOeffnen(dialog);
  }

  _applyDayAction(action) {
    const day = this._dayTarget;
    this._dayTarget = null;
    if (!day || action === "cancel" || !this._model || this._readonly) return;

    const source = this._model[day] || [];
    const copy = () =>
      source.map((block) => ({ ...block, data: block.data ? { ...block.data } : undefined }));

    if (action === "clear") {
      this._model[day] = [];
    } else {
      let targets = [];
      if (action === "all") targets = SCHEDULE_DAYS;
      else if (action === "weekdays") targets = SCHEDULE_DAYS.slice(0, 5);
      else if (action === "weekend") targets = SCHEDULE_DAYS.slice(5);
      for (const target of targets) {
        if (target !== day) this._model[target] = copy();
      }
    }

    this._renderDays();
    this._save();
  }
}

class BuschScheduleCardEditor extends BuschEditorBase {
  setConfig(config) {
    if (!this._acceptConfig({ first_day: "auto", step: 15, highlight_today: true, read_only: false, ...config })) return;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;

    if (!this._form) {
      this._form = BuschUI.ha.form();
      this._form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        this._publishConfig(buschEditorUpdate(this._config,event.detail.value));
      });
      this.appendChild(this._form);
    }
    // M48: schema and label functions once per language, data once per config; a foreign update only passes hass.
    const sprache = buschSprache(this._hass);
    if (this._formSprache !== sprache) {
      this._formSprache = sprache;
      const texte = buschTexte(TEXTE_BUSCH_SCHEDULE_CARD, this._hass);
      this._form.schema = buschSchemaMitTexten(SCHEMA_BUSCH_SCHEDULE_CARD, texte);
      this._form.computeLabel = (schema) => texte.labels[schema.name] || schema.name;
      this._form.computeHelper = (schema) => texte.helpers[schema.name] || "";
    }

    this._form.hass = this._hass;
    if (this._formDaten !== this._config) {
      this._formDaten = this._config;
      this._form.data = this._config;
    }
  }
}

/* ==========================================================================
 * busch-calendar-card — Terminliste je Kalendermonat
 *
 * Alle Namen auf oberster Ebene beginnen mit `cal`. Diese Datei hat einen
 * flachen Gueltigkeitsbereich: ein zweites `clamp` oder `formatClock` wuerde
 * die Zeitplan-Karte still kaputtmachen.
 * ========================================================================== */

/**
 * Erster und letzter Moment des Zielmonats, in lokaler Zeit.
 * `new Date(jahr, monat + 1, 0)` ist der letzte Tag des Monats davor — das
 * erledigt Monatslaengen und Schaltjahre ohne eigene Tabelle.
 */
function calMonatsGrenzen(basis, versatz) {
  const jahr = basis.getFullYear();
  const monat = basis.getMonth() + (versatz || 0);
  return {
    start: new Date(jahr, monat, 1, 0, 0, 0, 0),
    ende: new Date(jahr, monat + 1, 0, 23, 59, 59, 999),
  };
}

function calMonatsName(datum, locale) {
  return datum.toLocaleDateString(locale || "de-DE", {
    month: "long",
    year: "numeric",
  });
}

function calIstGanztags(termin) {
  return Boolean(termin && termin.start && termin.start.date && !termin.start.dateTime);
}

/**
 * Ein reines Datum wird von Hand zerlegt. `new Date("2026-08-04")` liest die
 * Zeichenkette als UTC-Mitternacht — westlich von Greenwich ergaebe das den
 * 3. August. Der Konstruktor mit Zahlen nimmt lokale Zeit.
 */
function calDatumAusText(text) {
  const teile = String(text).split("-").map(Number);
  return new Date(teile[0], teile[1] - 1, teile[2], 0, 0, 0, 0);
}

function calStartDatum(termin) {
  return calIstGanztags(termin)
    ? calDatumAusText(termin.start.date)
    : new Date(termin.start.dateTime);
}

/**
 * Bei ganztaegigen Terminen ist `end.date` AUSSCHLIESSEND: ein eintaegiger
 * Termin am 4. hat das Ende am 5. Hier wird auf den letzten betroffenen Tag
 * zurueckgerechnet.
 *
 * Fehlt `end` ganz oder traegt es weder `date` noch `dateTime`, faellt der
 * Termin auf seinen eigenen Start zurueck und bekommt damit die Dauer null.
 * Der Rueckfall ist bewusst so gewaehlt und nicht als Auslassen: einen still
 * geschluckten Termin vermisst im Betrieb niemand, eine fehlende Zeitspanne
 * sieht man dagegen sofort. Und ein einzelner kaputter Eintrag darf die
 * uebrige Monatsliste nicht mitreissen — `termin.end.dateTime` warf hier
 * vorher einen TypeError.
 */
function calEndDatum(termin) {
  const ende = termin && termin.end;
  const roher = calIstGanztags(termin)
    ? ende && ende.date
    : ende && ende.dateTime;
  if (!roher) return calStartDatum(termin);
  // Ein vorhandenes, aber unlesbares Datum ("morgen frueh") ist dasselbe wie
  // ein fehlendes: `new Date(...)` liefert dann ein Invalid Date, und jeder
  // Vergleich damit ist false — der Termin faellt still aus der Tagesschleife.
  const roh = calIstGanztags(termin) ? calDatumAusText(roher) : new Date(roher);
  const von = calStartDatum(termin);
  if (Number.isNaN(roh.getTime())) return von;
  const bis = calIstGanztags(termin)
    ? new Date(roh.getFullYear(), roh.getMonth(), roh.getDate() - 1, 23, 59, 59, 999)
    : roh;
  // Ein Ende VOR dem Start ist so unbrauchbar wie ein fehlendes und bekommt
  // deshalb dieselbe Rueckfallregel. Zwei gemessene Faelle laufen hier
  // zusammen:
  //
  //   Ein ganztaegiger Termin mit `end.date` GLEICH `start.date` — die
  //   Rueckrechnung des ausschliessenden Endes landet einen Tag VOR dem
  //   Start. Der Termin fiel aus der Liste, stand aber als „1 ganztaegig"
  //   in der Fusszeile: eine Summe fuer etwas, das auf dem Schirm fehlt.
  //
  //   Ein rueckwaerts laufender Termin — die negative Dauer VERKLEINERTE die
  //   Monatssumme (gemessen: minus vier Stunden am selben Tag, minus
  //   zweiundfuenfzig ueber mehrere Tage), und ueber mehrere Tage verschwand
  //   er zusaetzlich aus der Liste.
  //
  // Mit dem Rueckfall bleibt er sichtbar und hat die Dauer null. Sichtbar und
  // erkennbar falsch ist besser als unsichtbar und heimlich verrechnet.
  if (bis < von) return von;
  return bis;
}

function calTagesSchluessel(datum) {
  const m = String(datum.getMonth() + 1).padStart(2, "0");
  const t = String(datum.getDate()).padStart(2, "0");
  return `${datum.getFullYear()}-${m}-${t}`;
}

/**
 * Ein Eintrag je Tag des Monats, auch fuer Tage ohne Termin.
 * Die Tage werden ueber ihre Nummer erzeugt, nicht durch Hochzaehlen eines
 * Date-Objekts: das bliebe an der Sommerzeitgrenze haengen.
 */
function calGruppiereNachTag(termine, start, ende) {
  const tage = [];
  const nachSchluessel = new Map();
  for (let n = 1; n <= ende.getDate(); n += 1) {
    const datum = new Date(start.getFullYear(), start.getMonth(), n);
    const eintrag = {
      schluessel: calTagesSchluessel(datum),
      datum,
      tagNummer: n,
      wochentag: datum.getDay(),
      istWochenende: datum.getDay() === 0 || datum.getDay() === 6,
      termine: [],
    };
    tage.push(eintrag);
    nachSchluessel.set(eintrag.schluessel, eintrag);
  }

  for (const termin of termine || []) {
    if (!termin || !termin.start) continue;
    const von = calStartDatum(termin);
    // Die einzige Stelle, an der Ueberspringen richtig ist: ohne lesbaren Start
    // gibt es keinen Tag, an dem der Termin stehen koennte. Er wird nicht
    // versteckt, es fehlt schlicht der Ort. Ausdruecklich statt als Nebenwirkung
    // eines NaN-Vergleichs, damit die Absicht im Code steht — und die
    // Monatsliste laeuft weiter, statt am naechsten Termin zu haengen.
    if (Number.isNaN(von.getTime())) continue;
    const bis = calEndDatum(termin);
    // Jeden betroffenen Tag anfassen, damit mehrtaegige Termine ueberall stehen.
    let lauf = new Date(von.getFullYear(), von.getMonth(), von.getDate());
    const letzter = new Date(bis.getFullYear(), bis.getMonth(), bis.getDate());
    let sicherung = 0;
    while (lauf <= letzter && sicherung < 400) {
      const treffer = nachSchluessel.get(calTagesSchluessel(lauf));
      if (treffer) treffer.termine.push(termin);
      lauf = new Date(lauf.getFullYear(), lauf.getMonth(), lauf.getDate() + 1);
      sicherung += 1;
    }
  }

  for (const tag of tage) {
    tag.termine.sort((a, b) => {
      const ga = calIstGanztags(a);
      const gb = calIstGanztags(b);
      if (ga !== gb) return ga ? -1 : 1;
      return calStartDatum(a) - calStartDatum(b);
    });
  }

  return tage;
}

const calPalette = ["#3f8fd4", "#e08a3c", "#5aa469", "#b5559b", "#c95c5c", "#7d7fd4"];

/**
 * Summe ueber die ORIGINALLISTE aus dem Abruf, nicht ueber die gruppierten
 * Tage: dort steht ein dreitaegiger Urlaub an drei Tagen und wuerde dreifach
 * zaehlen. In der flachen Liste steht er genau einmal.
 *
 * KEINE Entdopplung ueber `uid`. Home Assistant gibt JEDER Instanz einer
 * wiederkehrenden Serie DIESELBE uid — ein woechentlicher Fruehdienst kommt
 * fuenfmal mit derselben Kennung. Wer sie entdoppelt, wirft vier Dienste weg:
 * fuenf Zeilen in der Liste und „8 h / 1 Tag" darunter, ein Widerspruch auf
 * demselben Bildschirm. Noetig war die Entdopplung ohnehin nie — das
 * Mehrfachvorkommen, gegen das sie gedacht war, entsteht erst in
 * `calGruppiereNachTag` und kann in dieser flachen Liste gar nicht auftreten.
 *
 * `start` und `ende` sind die Grenzen des GEZEIGTEN Monats. Gezaehlt wird nur,
 * was dazwischen liegt — sonst schlaegt ein Urlaub vom 25.07. bis 05.08. im
 * August-Fuss mit 272 Stunden und zwoelf Tagen zu Buche statt mit rund 112
 * und fuenf. Ohne Grenzen wird nicht geschnitten; die Karte gibt sie immer mit.
 */
function calSummeStunden(termine, start, ende) {
  const grenzeVon = start ? start.getTime() : -Infinity;
  // Der Monat wird als halboffenes Fenster gerechnet: `ende` ist
  // 23:59:59.999 — der letzte DARSTELLBARE Moment, nicht das Ende des Tages.
  // Fuer die Dauer liegt die obere Grenze deshalb eine Millisekunde spaeter,
  // sonst fehlte einem durchlaufenden Termin genau diese Millisekunde und ein
  // voller Monat ergaebe 743,9 statt 744 Stunden.
  const grenzeBis = ende ? ende.getTime() + 1 : Infinity;
  const tage = new Set();
  let ms = 0;
  let ganztags = 0;
  for (const termin of termine || []) {
    if (!termin || !termin.start) continue;

    const von = calStartDatum(termin);
    // Ohne lesbaren Start ist `bis - von` NaN, und ein einziger kaputter
    // Termin macht die Summe des ganzen Monats zu NaN. Eine unbrauchbare
    // Summe sieht falsch aus statt unvollstaendig — deshalb hier dasselbe
    // Ueberspringen wie in `calGruppiereNachTag`. Es ist der einzige Fall, in
    // dem ein Termin ganz herausfaellt: es gibt keinen Tag, an dem er stehen
    // koennte, und ein Ersatzdatum waere erfunden. Sichtbar gemacht wird der
    // Verlust in der Hinweiszeile, deren Zahl `calZaehleNichtGezeigt` an der
    // Tagesschleife abliest. Ein kaputtes oder rueckwaerts laufendes ENDE
    // faellt dagegen in `calEndDatum` auf den Start zurueck, bleibt sichtbar
    // und zaehlt mit Dauer null.
    if (Number.isNaN(von.getTime())) continue;
    const bis = calEndDatum(termin);

    const vonMs = Math.max(von.getTime(), grenzeVon);
    const bisMs = Math.min(bis.getTime(), grenzeBis);
    // Kein Anteil im gezeigten Monat — der Termin gehoert in einen anderen Fuss.
    if (bisMs < vonMs) continue;

    // Fuer die TAGE zaehlt der letzte darstellbare Moment: Mitternacht gehoert
    // schon zum Folgemonat und darf dort keinen Tag mehr aufmachen.
    const letzter = new Date(Math.min(bis.getTime(), grenzeBis - 1));
    const letzterTag = new Date(letzter.getFullYear(), letzter.getMonth(), letzter.getDate());
    const erster = new Date(vonMs);
    let lauf = new Date(erster.getFullYear(), erster.getMonth(), erster.getDate());
    let sicherung = 0;
    while (lauf <= letzterTag && sicherung < 400) {
      tage.add(calTagesSchluessel(lauf));
      lauf = new Date(lauf.getFullYear(), lauf.getMonth(), lauf.getDate() + 1);
      sicherung += 1;
    }

    if (calIstGanztags(termin)) ganztags += 1;
    else ms += bisMs - vonMs;
  }
  return { stunden: ms / 3600000, ganztags, tageMitTermin: tage.size };
}

function calEscape(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function calFormatUhrzeit(datum, locale) {
  return datum.toLocaleTimeString(locale || "de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function calFormatStunden(zahl, locale) {
  return zahl.toLocaleString(locale || "de-DE", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function calWochentagKurz(datum, locale) {
  return datum.toLocaleDateString(locale || "de-DE", { weekday: "short" });
}

function calTerminHtml(termin, optionen) {
  // `farben` ist optional: ein von Hand gebautes Optionsobjekt (Pruefungen,
  // spaetere Nachweise) soll die Liste nicht sprengen. Fuer `texte` gilt
  // dasselbe — ohne Angabe gilt die deutsche Fassung des Woerterbuchs.
  const texte = optionen.texte || TEXTE_BUSCH_CALENDAR_CARD.de.texte;
  const farbe = (optionen.farben || {})[termin._entity] || calPalette[0];
  const punkt = optionen.mehrereKalender
    ? `<span class="cal-punkt" style="background:${calEscape(farbe)}"></span>`
    : "";
  const ganztags = calIstGanztags(termin);
  const zeit = ganztags
    ? texte.ganztags
    : `${calFormatUhrzeit(calStartDatum(termin), optionen.locale)} – ` +
      `${calFormatUhrzeit(calEndDatum(termin), optionen.locale)}`;
  // Beschreibung und Ort stehen zusaetzlich im `title` und erscheinen beim
  // Ueberfahren — auch dann, wenn der Termin-Dialog nicht erreichbar ist.
  const hinweis = [termin.description, termin.location].filter(Boolean).join(" · ");
  // `data-idx` ist der Platz des Termins in `_alleTermine`, `data-rid` seine
  // Wiederholung. Beide braucht der Klick, um von der Zeile zurueck auf den
  // vollstaendigen Termin zu kommen — die Kennung allein reicht bei einer
  // Serie nicht, dort tragen alle Vorkommen dieselbe `uid`.
  const idx = Number.isInteger(termin._idx) ? String(termin._idx) : "";
  // M23: the row whose dialog is being opened keeps its waiting state across a re-render.
  const w = optionen.wartend;
  const wartet = !!w && w.entity === (termin._entity || "") && w.idx === idx
    && w.uid === (termin.uid || "") && w.rid === (termin.recurrence_id || "");
  return (
    (wartet ? `<div class="cal-termin cal-termin-wartet" aria-busy="true" ` : `<div class="cal-termin" `) +
    `data-uid="${calEscape(termin.uid || "")}" ` +
    `data-entity="${calEscape(termin._entity || "")}" ` +
    `data-idx="${calEscape(idx)}" ` +
    `data-rid="${calEscape(termin.recurrence_id || "")}" ` +
    `title="${calEscape(hinweis)}">` +
    `${punkt}<span class="cal-zeit${ganztags ? " cal-ganztags" : ""}">${calEscape(zeit)}</span>` +
    `<span class="cal-titel">${calEscape(termin.summary || texte.ohneTitel)}</span>` +
    `</div>`
  );
}

/**
 * M25: the lines of the month list. A day with events is its own row; with
 * `zeigeLeereTage`, consecutive empty days of the same kind (weekday or
 * weekend) share one line (`lauf`), so every day stays in the list while the
 * month gets far shorter. Used by the list and by `getCardSize`.
 */
function calZeilen(tage, zeigeLeereTage) {
  const zeilen = [];
  let lauf = null;
  for (const tag of tage || []) {
    if (tag.termine.length) {
      zeilen.push({ art: "tag", tag });
      lauf = null;
    } else if (zeigeLeereTage) {
      if (!lauf || lauf.wochenende !== Boolean(tag.istWochenende)) {
        lauf = { art: "lauf", wochenende: Boolean(tag.istWochenende), tage: [] };
        zeilen.push(lauf);
      }
      lauf.tage.push(tag);
    }
  }
  return zeilen;
}

function calListeHtml(tage, optionen) {
  // `optionen.heute` ist einspeisbar, damit die Hervorhebung pruefbar wird —
  // vor allem der Fall, dass sie im Vormonat gerade NICHT erscheinen darf.
  // Ohne Angabe bleibt es bei der Uhr; fuer die Karte aendert sich nichts.
  const heuteSchluessel = calTagesSchluessel(optionen.heute || new Date());
  const tagHtml = (tag) => {
    const klassen = ["cal-tag"];
    if (tag.istWochenende) klassen.push("cal-wochenende");
    if (tag.schluessel === heuteSchluessel) klassen.push("cal-heute");
    if (tag.termine.length === 0) klassen.push("cal-leer");
    const inhalt = tag.termine.length
      ? `<div class="cal-inhalt">${tag.termine.map((t) => calTerminHtml(t, optionen)).join("")}</div>`
      : "";
    return (
      `<div class="${klassen.join(" ")}">` +
        `<div class="cal-datum">` +
        `<span class="cal-wt">${calEscape(calWochentagKurz(tag.datum, optionen.locale))}</span>` +
        `<span class="cal-nr">${tag.tagNummer}.</span>` +
        `</div>` +
        inhalt +
        `</div>`
    );
  };
  return calZeilen(tage, optionen.zeigeLeereTage).map((zeile) => (zeile.art === "tag"
    ? tagHtml(zeile.tag)
    : `<div class="cal-lauf${zeile.wochenende ? " cal-wochenende-lauf" : ""}">${zeile.tage.map(tagHtml).join("")}</div>`
  )).join("");
}

const CAL_STANDARD = {
  month_offset: 0,
  navigation: true,
  show_empty_days: true,
  show_total: false,
  title: "",
  open_event_on_tap: true,
  edit_on_tap: true,
  read_only: false,
};

/** M69 (S9.3): a calendar colour lands in `style="background:…"`, so only a real CSS colour may pass.
 *  In the browser `CSS.supports` decides. Without `CSS` (Node tests, very old engines) a strict
 *  syntax check is the fallback: hex, a bare colour keyword, rgb()/hsl() with numbers only, or
 *  var(--name). It can reject an exotic valid colour (that one falls back to the palette), but it
 *  never lets `;`, `:`, `url(` or quotes through, which is the safe direction. */
function calFarbeGueltig(wert) {
  if (typeof wert !== "string" || !wert.trim() || /[;{}<>"'\\]/.test(wert)) return false;
  if (typeof CSS !== "undefined" && CSS && typeof CSS.supports === "function") return CSS.supports("color", wert);
  return /^(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s\/+-]*(?:deg)?[0-9.,%\s\/+-]*\)|var\(--[a-z0-9_-]+\))$/i.test(wert.trim());
}

function calNormalisiereKonfig(config) {
  const roh = Array.isArray(config && config.entities) ? config.entities : [];
  const entities = roh.map((eintrag, i) => {
    const objekt = typeof eintrag === "string" ? { entity: eintrag } : { ...eintrag };
    // KEIN `label`: Bis v0.7.0 wurde es normalisiert und nirgends gezeichnet.
    // Es gab keinen Ort dafuer — eine Legende hat die Karte nicht, und bei
    // einem einzigen Kalender wird nicht einmal der Farbpunkt gezeichnet.
    // Eine Option, die nur normalisiert wird, verspricht eine Wirkung, die
    // es nicht gibt. Deshalb entfernt statt nachgebaut.
    return {
      entity: objekt.entity,
      color: calFarbeGueltig(objekt.color) ? objekt.color : calPalette[i % calPalette.length],
    };
  }).filter((e) => Boolean(e.entity));
  return { ...CAL_STANDARD, ...config, entities };
}

/**
 * Wie viele der gelieferten Termine NICHT in der Liste stehen: geliefert minus
 * tatsaechlich platziert, abgelesen an der Tagesschleife selbst.
 *
 * Vorher bildete diese Funktion die Auslassbedingung von
 * `calGruppiereNachTag` ein ZWEITES Mal nach und zaehlte nur den unlesbaren
 * Start. Alles, was die Tagesschleife aus einem anderen Grund fallen laesst —
 * ein Termin ganz ausserhalb des gezeigten Monats etwa —, erschien in keiner
 * Hinweiszeile. Zwei Nachbildungen derselben Bedingung laufen frueher oder
 * spaeter auseinander; eine Differenz kann das nicht.
 *
 * `tage` ist das Ergebnis von `calGruppiereNachTag`. Ein mehrtaegiger Termin
 * liegt dort als DASSELBE Objekt in mehreren Tageslisten — das Set zaehlt ihn
 * deshalb einmal. Das setzt voraus, dass die gelieferte Liste keine zwei
 * Verweise auf dasselbe Objekt enthaelt; `_lade()` legt fuer jeden Termin eine
 * eigene flache Kopie an.
 */
function calZaehleNichtGezeigt(termine, tage) {
  const platziert = new Set();
  for (const tag of tage || []) {
    for (const termin of tag.termine) platziert.add(termin);
  }
  return Math.max(0, (termine || []).length - platziert.size);
}

/**
 * Der Text der Hinweiszeile. Steht ausserhalb der Klasse, weil `_render()` ein
 * Dokument braucht und unter Node nicht pruefbar waere — die Aussage selbst
 * soll aber belegbar sein, nicht nur der Weg dorthin.
 * Ohne Fehler und ohne uebersprungene Termine ist das Ergebnis leer; die
 * Zeile entfaellt dann ganz.
 */
function calHinweisText(fehler, nichtGezeigt, texte) {
  const t = texte || TEXTE_BUSCH_CALENDAR_CARD.de.texte;
  const teile = [];
  if (fehler && fehler.length) {
    teile.push(buschFuellen(t.nichtErreichbar, { liste: fehler.join(", ") }));
  }
  if (nichtGezeigt > 0) {
    // Der Wortlaut nennt den GEMEINSAMEN Grund, nicht mehr nur einen von
    // mehreren: die Zahl kommt aus der Differenz und deckt jeden Termin ab,
    // fuer den die Tagesschleife keinen Platz im gezeigten Monat hatte.
    teile.push(
      nichtGezeigt === 1
        ? t.einerOhneTag
        : buschFuellen(t.mehrereOhneTag, { n: nichtGezeigt })
    );
  }
  return teile.join(" · ");
}

/* Busch HA UI 0.1.0: touch targets, themed header and responsive rows. */
const CAL_STIL = `
  /* M26: secondary text that stays >= 4.5:1 also on the weekend surface and the today tint. */
  busch-calendar-card { display:block; height:100%; min-height:0; min-width:0;
    --cal-zweit-text:color-mix(in srgb, var(--secondary-text-color) 70%, var(--primary-text-color)); }
  busch-calendar-card > ha-card { display:flex; flex-direction:column; height:100%; min-height:0; overflow:hidden; box-sizing:border-box; }
  busch-calendar-card[data-preview], busch-calendar-card[data-preview] > ha-card { max-height:60vh; }
  busch-calendar-card .cal-body { display:flex; flex-direction:column; flex:1; min-height:0; }
  busch-calendar-card .cal-body > * { flex-shrink:0; }
  busch-calendar-card .cal-body > .cal-liste { flex:1 1 auto; min-height:0; overflow:auto; }

  /* M25: month name left, then Today and the two arrows as buttons with a surface. When the full
     month name and the controls do not fit one line (320 px), the controls wrap below it, right-aligned:
     the month keeps its flex basis auto, so the line breaks before the name would be shortened. */
  .cal-kopf { display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center;
    gap:var(--ha-space-2, 8px);
    padding:var(--ha-space-3, 12px) var(--ha-space-4, 16px) var(--ha-space-2, 8px); }
  .cal-nav { display:flex; flex:0 0 auto; gap:var(--ha-space-2, 8px); min-width:0; }
  .cal-monat { flex:1 1 auto; font-size:var(--ha-font-size-l, 16px); font-weight:var(--ha-font-weight-bold, 600);
    color:var(--primary-text-color); min-width:0;
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  /* Zum \`user-select: none\` an dieser Stelle und an \`.cal-termin\`:
     Beschwerde des Nutzers — „wieso wird der betreff dann immer markiert lass
     das". Beide Flaechen sind KLICKFLAECHEN; wer darauf klickt, will oeffnen
     bzw. blaettern und nicht markieren. Ein zweiter Klick machte den Text
     stattdessen blau.

     NUR die Klickflaechen, nicht die ganze Karte: Monatsname, Kartentitel,
     Datumsspalte und Fusszeile bleiben markierbar — dort klickt niemand
     versehentlich, und wer sich „25,7 h" herauskopieren will, soll das
     koennen.

     \`-webkit-user-select\` bleibt Pflicht: die Home-Assistant-App auf iOS ist
     WebKit, und dort gilt bis heute nur die praefigierte Form. \`-moz-\` und
     \`-ms-\` stehen bewusst NICHT da — Firefox versteht die schlichte Form seit
     69, und der alte Edge spielt hier keine Rolle. */
  /* M62: the arrows and Today are the shared .busch-btn (secondary, 44 px); size and glyph here. */
  .cal-pfeil { flex:0 0 auto; width:44px; height:44px; padding:0; font-size:var(--ha-font-size-xl, 20px); line-height:1;
    cursor:pointer; -webkit-user-select:none; user-select:none; }
  .cal-pfeil:hover { background:var(--secondary-background-color, transparent); }
  .cal-heute-knopf { width:auto; padding:0 var(--ha-space-3, 12px); font-size:inherit;
    min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  /* M25/W14.5: the month name opens the month picker; a quiet button with a 44 px target. */
  .cal-monat-knopf { display:block; min-height:44px; margin:0; padding:0 var(--ha-space-2, 8px);
    margin-inline-start:calc(-1 * var(--ha-space-2, 8px)); border:none; background:none;
    border-radius:var(--ha-card-border-radius, 12px); font-family:inherit; text-align:start;
    cursor:pointer; box-sizing:border-box; }
  .cal-monat-knopf::after { content:" ▾"; content:" ▾" / ""; color:var(--secondary-text-color); font-size:var(--ha-font-size-s, 12px); }
  .cal-monat-knopf:hover { background:var(--secondary-background-color, transparent); }
  .cal-monat-knopf:focus-visible { outline:2px solid ${BuschUI.tokens.focusColor}; outline-offset:2px; }
  /* Month picker: overlays the card itself (the card is its scrim), so it stays inside the card
     rectangle. Anatomy as the schedule dialogs: title with close X on the left, Cancel at the bottom
     right; on a phone it fills the card. */
  .cal-wahl-offen { position:relative; min-height:420px; }
  .cal-wahl { position:absolute; inset:0; z-index:2; display:flex; align-items:flex-start;
    justify-content:center; padding:var(--ha-space-2, 8px); box-sizing:border-box; overflow:auto;
    background:var(--mdc-dialog-scrim-color, rgba(0, 0, 0, 0.32)); }
  .cal-wahl[hidden] { display:none; }
  .cal-wahl-dlg { width:100%; max-width:360px; box-sizing:border-box; padding:0;
    background:var(--card-background-color, #fff); color:var(--primary-text-color);
    border-radius:var(--ha-card-border-radius, 12px); box-shadow:0 8px 24px rgba(0, 0, 0, 0.3); }
  @media (max-width: 450px) {
    .cal-wahl { padding:0; }
    .cal-wahl-dlg { max-width:none; min-height:100%; border-radius:0; box-shadow:none;
      display:flex; flex-direction:column; }
    .cal-wahl-dlg .cal-wahl-aktionen { margin-top:auto; }
  }
  /* M28: head, title, content and foot come from the shared dialog skeleton (BuschUI.styles). */
  .cal-wahl-x { flex:0 0 auto; display:inline-grid; place-items:center; width:44px; height:44px;
    padding:0; border:none; border-radius:50%; background:none; cursor:pointer;
    color:var(--secondary-text-color); font:inherit; }
  .cal-wahl-x:hover { background:var(--divider-color); }
  .cal-wahl-x:focus-visible { outline:2px solid ${BuschUI.tokens.focusColor}; outline-offset:2px; }
  .cal-wahl-jahr { display:flex; align-items:center; gap:var(--ha-space-2, 8px);
    margin-bottom:var(--ha-space-3, 12px); }
  .cal-wahl-jahrzahl { flex:1 1 auto; text-align:center; font-weight:var(--ha-font-weight-bold, 600);
    font-variant-numeric:tabular-nums; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .cal-wahl-raster { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--ha-space-2, 8px); }
  .cal-wahl-monat { min-height:44px; min-width:0; padding:0 var(--ha-space-1, 4px); box-sizing:border-box;
    border:1px solid var(--divider-color); border-radius:var(--ha-card-border-radius, 12px);
    background:var(--card-background-color, #fff); color:var(--primary-text-color); font:inherit;
    cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .cal-wahl-monat:hover { background:var(--secondary-background-color, transparent); }
  .cal-wahl-monat:focus-visible { outline:2px solid ${BuschUI.tokens.focusColor}; outline-offset:2px; }
  /* The current month (today) bold in the accent colour; the shown month as a filled, framed chip. */
  .cal-wahl-jetzt { color:color-mix(in srgb, var(--primary-color) 50%, var(--primary-text-color)); font-weight:var(--ha-font-weight-bold, 600); }
  .cal-wahl-monat[aria-current="true"] { border:2px solid var(--primary-color);
    background:color-mix(in srgb, var(--primary-color) 16%, var(--card-background-color, #fff));
    font-weight:var(--ha-font-weight-bold, 600); }
  .cal-wahl-aktionen { margin-top:var(--ha-space-2, 8px); }
  /* M62: Cancel is the shared .busch-btn (secondary); only the label clipping stays here. */
  .cal-wahl-aktionen button { min-height:44px; min-width:64px; font-size:var(--ha-font-size-m, 14px);
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .cal-wahl-aktionen .busch-btn:hover { background:var(--secondary-background-color, transparent); }
  /* Der Kartentitel ist einzeilig und wird GEKUERZT, nicht umgebrochen
     (Regel 1, letzter Punkt). */
  /* M61: the title text is BuschUI.header level 1 (size, weight, one line with ellipsis). */
  .cal-titel-zeile { padding:var(--ha-space-3, 12px) var(--ha-space-4, 16px) 0; min-width:0; }
  .cal-liste { padding:0 var(--ha-space-2, 8px) var(--ha-space-2, 8px); }
  /* M25: fixed date column, events beside it on the same baseline. */
  .cal-tag { display:grid; grid-template-columns:64px minmax(0, 1fr); column-gap:var(--ha-space-3, 12px);
    align-items:baseline; padding:0 var(--ha-space-2, 8px); border-radius:var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
    border-bottom:1px solid var(--divider-color); }
  /* Consecutive empty days of one kind share one line; each day is a small chip. */
  .cal-lauf { display:flex; flex-wrap:wrap; gap:var(--ha-space-1, 4px) var(--ha-space-2, 8px); padding:var(--ha-space-1, 4px) 0;
    border-bottom:1px solid var(--divider-color); }
  .cal-lauf .cal-tag { display:flex; padding:calc(var(--ha-space-1, 4px) / 2) var(--ha-space-2, 8px); border-bottom:none;
    border-radius:var(--busch-radius-inner, var(--ha-border-radius-md, 8px)); }
  .cal-liste > :last-child { border-bottom:none; }
  /* Weekend: surface plus a rim, so it also reads in a dark theme. */
  .cal-wochenende { background:var(--secondary-background-color);
    box-shadow:inset 0 0 0 1px var(--divider-color); }
  /* Today as in the schedule card: tint, accent bar, bold date. */
  .cal-heute { background:color-mix(in srgb, var(--primary-color) 12%, var(--card-background-color, #fff));
    box-shadow:inset 3px 0 0 var(--primary-color); }
  .cal-heute .cal-wt, .cal-heute .cal-nr { color:color-mix(in srgb, var(--primary-color) 50%, var(--primary-text-color)); }
  .cal-datum { display:flex; gap:var(--ha-space-2, 8px); min-width:0;
    align-items:baseline;
    color:var(--cal-zweit-text); font-variant-numeric:tabular-nums; }
  .cal-wt, .cal-nr { overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
    min-width:0; }
  .cal-nr { font-weight:var(--ha-font-weight-bold, 600); color:var(--primary-text-color); }
  .cal-inhalt { flex:1; min-width:0; }
  .cal-termin { display:flex; gap:var(--ha-space-2, 8px); align-items:center; min-height:44px; padding:calc(var(--ha-space-1, 4px) / 2) 0;
    cursor:pointer; -webkit-user-select:none; user-select:none; }
  /* Die leeren Tage tragen \`cursor: default\` und sind nicht klickbar — die
     Regel darueber gilt trotzdem auch fuer sie, und zwar bewusst: ihr Inhalt
     ist \`<div class="cal-termin cal-nichts"></div>\`, also LEER. Es gibt dort
     nichts zu markieren, die Regel kann dort folglich nichts wegnehmen. Eine
     Ausnahme (\`user-select: text\`) waere eine zweite Stelle, die dasselbe
     regelt, ohne etwas zu bewirken — und die eines Tages auseinanderlaeuft. */
  .cal-leer { cursor:default; }
  /* M23: tapped row while HA's dialog loads. A dashed frame, not only a colour change (R17); no opacity, so time
     and title keep 4.5:1 (run karten-20261124-120007: dimmed to 2.28:1 on the weekend surface). */
  .cal-termin-wartet { cursor:progress; outline:2px dashed color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color));
    outline-offset:-2px; border-radius:var(--busch-radius-inner, var(--ha-border-radius-md, 8px));
    padding-inline:var(--ha-space-2, 8px); margin-inline:calc(-1 * var(--ha-space-2, 8px)); }
  /* #1320 (WCAG 1.4.11): the dot carries the calendar's colour (any colour, also from the config); a ring in
     the secondary text colour keeps it 3:1 on the card (palette orange/green were 2.6/2.9:1 on white). */
  .cal-punkt { width:8px; height:8px; border-radius:50%; flex:none;
    box-sizing:border-box; border:1px solid var(--secondary-text-color);
    align-self:center; }
  /* Die Zeitspalte SCHRUMPFT NICHT (flex:0 0 auto) — der Titel daneben tut es
     und wird gekuerzt. Ohne min-width:0 am Titel waeche der Flexkasten ueber
     seinen Elternteil hinaus, statt zu kuerzen (Regel 1). */
  .cal-zeit { color:var(--cal-zweit-text); font-variant-numeric:tabular-nums;
    flex:0 0 auto; min-width:0;
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .cal-ganztags { padding:0 var(--ha-space-2, 8px); border-radius:var(--ha-border-radius-pill, 9999px); line-height:1.6;
    background:var(--secondary-background-color); box-shadow:inset 0 0 0 1px var(--divider-color); }
  .cal-titel { color:var(--primary-text-color); flex:1 1 auto; min-width:0;
    overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  /* Linksbuendig mit festem Abstand, NICHT ueber die Breite verteilt.
     Gemessen: Mit \`space-between\` sassen bei zwei Werten "3 Tage" und
     "25,7 h" in den gegenueberliegenden Ecken, 436 px Leerraum dazwischen —
     und das ist der Regelfall, weil "1 ganztaegig" nur erscheint, wenn es im
     Monat einen ganztaegigen Termin gab. Die Zeile sprang also, je nachdem ob
     Urlaub drin war. Mit \`gap\` steht sie ruhig und liest sich als eine
     Angabe, ohne dass ein Trennzeichen noetig waere. */
  .cal-fuss { display:flex; flex-wrap:wrap; justify-content:flex-start; gap:var(--ha-space-6, 24px);
    padding:var(--ha-space-3, 12px) var(--ha-space-4, 16px);
    border-top:1px solid var(--divider-color); color:var(--secondary-text-color); }
  .cal-fuss span { min-width:0; overflow:hidden; text-overflow:ellipsis;
    white-space:nowrap; }
  /* M62: partial data is the shared warning notice (icon, frame), not red body text. */
  .cal-hinweis { margin:var(--ha-space-2, 8px) var(--ha-space-4, 16px) var(--ha-space-3, 12px); overflow-wrap:anywhere; }
  .cal-leermeldung { overflow-wrap:anywhere; min-width:0; }
`;

/* ────────────────────────────────────────────────────────────────────────────
 * Der Termin-Dialog von Home Assistant
 *
 * Bis v0.8.0 oeffnete ein Klick auf eine Terminzeile nur den Info-Dialog der
 * Kalender-ENTITAET, weil es keinen bekannten Weg zum Dialog des einzelnen
 * Termins gab. Es gibt einen, und er ist am ausgelieferten Frontend belegt
 * (Home Assistant 2026.8.3).
 *
 * Wie HA selbst den Dialog oeffnet
 * (`src/panels/calendar/show-dialog-calendar-event-detail.ts`):
 *
 *     fireEvent(element, "show-dialog", {
 *       dialogTag: "dialog-calendar-event-detail",
 *       dialogImport: () => import("./dialog-calendar-event-detail"),
 *       dialogParams,
 *     });
 *
 * Das Ereignis koennen wir selbst feuern — `dialogImport` aber nicht bauen:
 * es ist eine Closure ueber einen bundle-internen Import, an den eine fremde
 * Karte nicht herankommt. `window.loadCardHelpers()` gibt ihn nicht her.
 *
 * DER AUSWEG: HA sein eigenes Kalenderelement bauen lassen, dessen
 * Klickbehandlung auf einer NICHT EINGEHAENGTEN Sonde aufrufen und den Import
 * aus dem dabei gefeuerten Ereignis abgreifen. Die Sonde haengt in keinem
 * Dokument — ihr Ereignis erreicht niemanden ausser unserem eigenen Lauscher,
 * es oeffnet also nichts und stoert nichts.
 *
 * Belegt am ausgelieferten Bundle: `_handleEventClick(e){…}` steht dort
 * unverkuerzt, ebenso `i.eventClick=e=>this._handleEventClick(e)` und die
 * Zeichenketten `ha-full-calendar` und `dialog-calendar-event-detail`.
 *
 * WAS DARAN NICHT BEWIESEN IST: dass der Weg zur Laufzeit greift. Unter Node
 * gibt es HAs Frontend nicht, und eine Attrappe, die `_handleEventClick`
 * nachbaut, wuerde nur belegen, dass die Attrappe funktioniert. Deshalb ist
 * jeder einzelne Schritt abgefangen und faellt auf den Entitaets-Dialog
 * zurueck. Ein toter Klick darf dabei NIE herauskommen.
 * ────────────────────────────────────────────────────────────────────────── */

const CAL_DIALOG_TAG = "dialog-calendar-event-detail";
/**
 * HAs EDITOR — der mit den Eingabefeldern, nicht der mit den Knoepfen.
 * Vertrag am ausgelieferten Buendel: `{ calendarId?, selectedDate?, entry?,
 * canDelete?, updated }`. Pflicht ist genau EIN Feld: `updated`. Es wird nach
 * jedem Erfolg unbedingt abgewartet (`await this._params.updated()`); fehlt
 * es, wirft der Dialog nach dem Speichern.
 *
 * `canEdit` gibt es hier NICHT: der Editor prueft die Aenderungsberechtigung
 * nirgends. Das muss die Karte selbst tun — siehe `calStufeWaehlen`.
 */
const CAL_EDITOR_DIALOG_TAG = "dialog-calendar-event-editor";

/** Die drei Stufen, von oben nach unten. Jede faellt auf die naechste. */
const CAL_STUFE_EDITOR = "editor";
const CAL_STUFE_ANSICHT = "ansicht";
const CAL_STUFE_ENTITAET = "entitaet";
const CAL_STUFEN = [CAL_STUFE_EDITOR, CAL_STUFE_ANSICHT, CAL_STUFE_ENTITAET];

/** Bitmaske von `supported_features` der Kalender-Entitaet:
 *  1 = anlegen (braucht die Karte nicht), 2 = loeschen, 4 = aendern. */
const CAL_MERKMAL_LOESCHEN = 2;
const CAL_MERKMAL_AENDERN = 4;

/** Wie lange auf die Definition von `ha-full-calendar` gewartet wird. */
const CAL_SONDE_ZEITGRENZE = 5000;

/** Beide abgegriffenen Ladefunktionen, sobald sie einmal da sind. */
let calDialogImporte = { ansicht: null, editor: null };
/**
 * Der EINE Versuch, sie zu holen — als Zusage gemerkt, nicht als Ergebnis.
 * Damit laufen zwei schnelle Klicks nicht in zwei Sonden, und ein
 * gescheiterter Versuch wird nicht bei jedem weiteren Klick wiederholt:
 * gescheitert ist gescheitert, und der Rueckfall ist dann der Dauerzustand.
 */
let calDialogVersuch = null;

/** Wartet auf `customElements.whenDefined`, aber nicht ewig. */
function calWarteAufElement(name) {
  return Promise.race([
    customElements.whenDefined(name),
    new Promise((_, ablehnen) =>
      setTimeout(() => ablehnen(new Error(`${name} wurde nicht definiert`)), CAL_SONDE_ZEITGRENZE)
    ),
  ]);
}

/**
 * Holt Home Assistants eigene Ladefunktionen fuer BEIDE Termin-Dialoge —
 * einmal. Ergebnis ist stets ein Objekt `{ ansicht, editor }`, dessen Felder
 * die Funktion oder `null` sind; sie wirft nie.
 *
 * Warum eine einzige Sonde fuer beide: Ansichts- und Editor-Ladefunktion
 * liegen im SELBEN Teilstueck des Frontends. Nacheinander
 * `_handleEventClick(...)` und `_createEvent()` auf derselben Instanz
 * aufzurufen holt beide; unterschieden wird am `dialogTag`.
 *
 * Und warum ueberhaupt: Ein einmal geoeffneter Ansichtsdialog registriert den
 * Editor NICHT mit — sein Ladeauftrag zieht das Editor-Modul nicht nach. Ohne
 * abgegriffene Ladefunktion bringt ein Ereignis mit dem Editor-Namen gar
 * nichts.
 */
function calHoleDialogImporte(hass, entityId) {
  if (calDialogVersuch) return calDialogVersuch;
  calDialogVersuch = (async () => {
    const leer = { ansicht: null, editor: null };
    try {
      if (typeof window === "undefined" || typeof window.loadCardHelpers !== "function") return leer;
      const helfer = await BuschUI.ha.cardHelpers();
      if (!helfer || typeof helfer.createCardElement !== "function") return leer;

      // Der EINZIGE Zweck: HA laedt beim Bauen der eingebauten Kalenderkarte
      // das Buendel nach, in dem `ha-full-calendar` definiert wird. Die Karte
      // selbst wird weggeworfen, sie haengt nirgends. Scheitert das Bauen,
      // gehen wir trotzdem weiter — das Element kann laengst definiert sein.
      try {
        await helfer.createCardElement({ type: "calendar", entities: [entityId] });
      } catch (fehler) {
        /* Weiter: vielleicht ist `ha-full-calendar` schon da. */
      }

      if (typeof customElements === "undefined" || typeof customElements.whenDefined !== "function") {
        return leer;
      }
      await calWarteAufElement("ha-full-calendar");

      const sonde = document.createElement("ha-full-calendar");
      if (!sonde || typeof sonde._handleEventClick !== "function") return leer;
      sonde.hass = hass;

      const abgegriffen = { ansicht: null, editor: null };
      sonde.addEventListener("show-dialog", (ereignis) => {
        const einzel = ereignis && ereignis.detail;
        if (!einzel || typeof einzel.dialogImport !== "function") return;
        if (einzel.dialogTag === CAL_DIALOG_TAG) abgegriffen.ansicht = einzel.dialogImport;
        if (einzel.dialogTag === CAL_EDITOR_DIALOG_TAG) abgegriffen.editor = einzel.dialogImport;
      });

      // Beide Aufrufe EINZELN abgefangen: wirft der eine, soll der andere
      // trotzdem noch liefern. Vorher haette ein Fehlschlag beide gekostet.
      try {
        // Eine leere `eventData` reicht: HA baut daraus die Dialogparameter,
        // die wir ohnehin verwerfen — geholt wird allein `dialogImport`.
        sonde._handleEventClick({ event: { extendedProps: { calendar: entityId, eventData: {} } } });
      } catch (fehler) {
        /* Ansicht bleibt aus; vielleicht kommt wenigstens der Editor. */
      }

      try {
        // DIE FALLE, und sie ist scharf: `_createEvent` liest bei
        // `_activeView === "dayGridMonth"` — dem Standardwert — die Eigenschaft
        // `this.calendar.view`. Auf einer NICHT EINGEHAENGTEN Sonde gibt es
        // `this.calendar` nicht; die Sonde wuerde also werfen, BEVOR sie feuert,
        // und wir bekaemen nichts. `"listWeek"` trifft keinen der drei Zweige.
        //
        // Hergeleitet aus dem ausgelieferten Buendel, NICHT gemessen — unter
        // Node gibt es HAs Frontend nicht. Die Zeile kostet nichts und ist die
        // einzige Absicherung gegen einen Fehlschlag, den niemand sieht.
        sonde._activeView = "listWeek";
        if (typeof sonde._createEvent === "function") sonde._createEvent();
      } catch (fehler) {
        /* Editor bleibt aus; die Ansicht steht dann als Stufe 2 bereit. */
      }

      calDialogImporte = abgegriffen;
      return calDialogImporte;
    } catch (fehler) {
      console.warn(
        "busch-calendar-card: Home Assistants Termin-Dialoge liessen sich nicht "
        + "erreichen — der Klick oeffnet weiter den Kalender-Dialog. Grund: "
        + (fehler && fehler.message ? fehler.message : fehler)
      );
      return { ansicht: null, editor: null };
    }
  })();
  return calDialogVersuch;
}

/**
 * Die Rohform aus `calendars/…` in die flache Form, die HA intern benutzt
 * (`src/data/calendar.ts`). `uid` und `recurrence_id` sind dabei das
 * Entscheidende: ohne sie sind Aendern und Loeschen im Dialog kaputt. Sie
 * werden deshalb DURCHGEREICHT, nicht auf `""` normalisiert — ein leerer
 * String waere eine Kennung, die es nicht gibt.
 *
 * Ohne lesbaren Start gibt es keine Form, sondern `null`: derselbe Massstab,
 * den auch die Tagesschleife anlegt.
 */
function calNormalisiereTermin(termin) {
  if (!termin || typeof termin !== "object") return null;
  const start = termin.start || {};
  const ende = termin.end || {};
  const dtstart = start.dateTime || start.date || "";
  if (!dtstart) return null;
  return {
    summary: termin.summary || "",
    dtstart,
    dtend: ende.dateTime || ende.date || "",
    description: termin.description || "",
    location: termin.location || "",
    uid: termin.uid || undefined,
    recurrence_id: termin.recurrence_id || undefined,
    rrule: termin.rrule || undefined,
  };
}

/**
 * Was der Dialog darf, steht in der ENTITAET, nicht in unserer Annahme.
 * `calendar.arbeitszeiten` hat in der Anlage des Nutzers `7` — alles erlaubt.
 * Eine unbekannte oder fehlende Maske heisst „nichts erlaubt": ein zu
 * grosszuegiges Raten zeigte einen Speichern-Knopf, der beim Druck scheitert.
 */
function calBerechtigungen(zustand) {
  const roh = zustand && zustand.attributes ? zustand.attributes.supported_features : 0;
  const merkmale = Number(roh);
  const maske = Number.isFinite(merkmale) ? merkmale : 0;
  return {
    canEdit: Boolean(maske & CAL_MERKMAL_AENDERN),
    canDelete: Boolean(maske & CAL_MERKMAL_LOESCHEN),
  };
}

/**
 * Vom angeklickten `dataset` zurueck zum geladenen Termin.
 *
 * `data-idx` ist der schnelle Weg, `data-uid` und `data-entity` sind die
 * GEGENPROBE: passt der Termin am Index nicht zur Zeile, ist die Liste
 * zwischenzeitlich neu geladen worden, und der Index zeigt woanders hin. Dann
 * wird gesucht statt gegriffen — sonst oeffnete der Klick den falschen Termin,
 * und zwar lautlos.
 */
function calTerminAusZeile(termine, datensatz) {
  const liste = Array.isArray(termine) ? termine : [];
  if (!datensatz) return null;
  const uid = datensatz.uid || "";
  const entity = datensatz.entity || "";
  const passt = (t) => Boolean(t) && (t.uid || "") === uid && (t._entity || "") === entity;

  // NICHT `Number(datensatz.idx)` allein: `Number("")` ist 0, und ein leeres
  // `data-idx` — das die Zeile bekommt, wenn kein Index gesetzt ist — zeigte
  // damit auf den ERSTEN Termin. Bei einer Serie, deren Vorkommen alle
  // dieselbe `uid` tragen, haette die Gegenprobe das nicht gefangen: sie passt
  // ja. Gemessen an genau dieser Stelle.
  const roh = datensatz.idx;
  const i = roh === "" || roh === undefined || roh === null ? NaN : Number(roh);
  if (Number.isInteger(i) && i >= 0 && i < liste.length && passt(liste[i])) return liste[i];

  const treffer = liste.filter(passt);
  if (treffer.length === 0) return null;
  if (treffer.length === 1) return treffer[0];
  // Mehrere Vorkommen derselben Kennung: eine Serie. Die Wiederholung
  // entscheidet — und wenn auch die nicht trennt, das erste Vorkommen.
  const rid = datensatz.rid || "";
  return treffer.find((t) => (t.recurrence_id || "") === rid) || treffer[0];
}

/**
 * Die Parameter, die `dialog-calendar-event-detail` erwartet.
 * `updated` haengt die Karte selbst an — es ist das einzige Feld, das eine
 * Bindung an die laufende Instanz braucht.
 *
 * Ohne `uid` gibt es KEINE Parameter: der Dialog liesse sich zwar oeffnen,
 * aber Aendern und Loeschen liefen ins Leere. Dann ist der Entitaets-Dialog
 * die ehrlichere Antwort.
 */
function calDialogParameter(entityId, termin, farbe, zustand, nurLesen) {
  const eintrag = calNormalisiereTermin(termin);
  if (!eintrag || !eintrag.uid) return null;
  // `read_only` der Karte: die Ansicht ohne Bearbeiten- und Loeschen-Knopf.
  const rechte = nurLesen ? { canEdit: false, canDelete: false } : calBerechtigungen(zustand);
  return {
    calendarId: entityId,
    entry: eintrag,
    color: farbe,
    canEdit: rechte.canEdit,
    canDelete: rechte.canDelete,
  };
}

/**
 * Die Parameter fuer `dialog-calendar-event-editor`.
 *
 * Absichtlich OHNE `canEdit`: der Editor kennt das Feld nicht. Es dort
 * hineinzuschreiben waere ein Versprechen, das niemand einloest. Und
 * absichtlich OHNE die Serien- und Rechtepruefung — die steht an genau EINER
 * Stelle, in `calStufeWaehlen`. Dieselbe Bedingung zweimal nachzubilden lief
 * in diesem Repo schon einmal auseinander.
 *
 * `updated` haengt die Karte an; es ist das einzige Pflichtfeld des Vertrags
 * und das einzige, das eine Bindung an die laufende Instanz braucht.
 */
function calEditorParameter(entityId, termin, zustand) {
  const eintrag = calNormalisiereTermin(termin);
  if (!eintrag || !eintrag.uid) return null;
  return {
    calendarId: entityId,
    entry: eintrag,
    canDelete: calBerechtigungen(zustand).canDelete,
  };
}

/**
 * DER SERIENSCHUTZ.
 *
 * Fehlt bei einem wiederkehrenden Termin die Instanzkennung `recurrence_id`,
 * aendert der Editor STILLSCHWEIGEND die ganze Serie: er sendet dann einen
 * leeren String, und der bedeutet „alle Vorkommen". Der Nutzer bekommt keine
 * Rueckfrage, weil die Rueckfrage genau an dieser Kennung haengt.
 *
 * Ob Home Assistant fuer gewoehnliche Instanzen einer Serie ueberhaupt eine
 * eigene Kennung liefert, ist UNBELEGT — offener Punkt seit der letzten Runde.
 * Solange das so ist, wird der Editor fuer diesen Fall nicht geoeffnet,
 * sondern der Ansichtsdialog: der hat einen Bearbeiten-Knopf und stellt die
 * Rueckfrage korrekt.
 *
 * Ein stillschweigend geaenderter Serientermin ist ein Datenverlust, den
 * niemand bemerkt, bis es zu spaet ist. Deshalb faellt die Entscheidung hier
 * zugunsten der langsameren, aber ehrlichen Stufe.
 */
function calAendertGanzeSerie(eintrag) {
  if (!eintrag) return false;
  return Boolean(eintrag.rrule) && !eintrag.recurrence_id;
}

/**
 * Welche Stufe ein Klick oeffnet — die ganze Entscheidung an einer Stelle,
 * ohne DOM und damit pruefbar.
 *
 * `lage` = `{ editOnTap, hatEditorImport, hatAnsichtImport, rechte, eintrag }`.
 *
 * Der Editor prueft die Aenderungsberechtigung NICHT selbst; ist Bit 4 der
 * Merkmale nicht gesetzt, zeigte er Eingabefelder fuer einen Kalender, der die
 * Aenderung hinterher ablehnt. Deshalb prueft die Karte.
 */
function calStufeWaehlen(lage) {
  const l = lage || {};
  const eintrag = l.eintrag || null;
  const rechte = l.rechte || {};
  // Beide Dialoge brauchen `uid`: ohne sie liefen Speichern und Loeschen ins
  // Leere. Dann ist der Entitaets-Dialog die ehrlichere Antwort.
  if (!eintrag || !eintrag.uid) return CAL_STUFE_ENTITAET;
  const editorMoeglich =
    l.editOnTap !== false &&
    Boolean(l.hatEditorImport) &&
    Boolean(rechte.canEdit) &&
    !calAendertGanzeSerie(eintrag);
  if (editorMoeglich) return CAL_STUFE_EDITOR;
  if (l.hatAnsichtImport) return CAL_STUFE_ANSICHT;
  return CAL_STUFE_ENTITAET;
}

/**
 * Die Stufe und alles, was darunter liegt — die Reihenfolge, in der die Karte
 * es versucht, wenn eine Stufe zur Laufzeit wirft. Endet IMMER am
 * Entitaets-Dialog: ein toter Klick darf nie herauskommen.
 */
function calStufenFolge(stufe) {
  const i = CAL_STUFEN.indexOf(stufe);
  return i < 0 ? [CAL_STUFE_ENTITAET] : CAL_STUFEN.slice(i);
}

/* M39 (#1283, #1326): where the calendar card gets its events, and one
 * module-wide share for all its instances.
 *
 * Subscription: `calendar/event/subscribe` with `entity_id`, `start`, `end`
 * (HA core 2026.11.1, calendar/__init__.py `handle_calendar_event_subscribe`;
 * read right on the entity). The first event `{ events }` goes to the new
 * subscriber at once; later ones follow each state write of the calendar,
 * debounced by HA (calendar/entity.py). `events: null` means HA could not
 * read the calendar. One subscription per connection, calendar and shown
 * month, shared by all cards showing that month; a month change or the last
 * card leaving ends it. The socket library does not resubscribe it
 * (`resubscribe: false`); on `ready` every subscription starts anew and its
 * first event is the full month again.
 *
 * REST (`calendars/<entity>`) is the fallback: an HA without the command, an
 * error, `events: null`, or no first event within 15 s. For a calendar on
 * REST the old reloads stay: on becoming visible, every 15 minutes while
 * visible, at local midnight and after an own edit through HA's dialog. A
 * hidden tab fetches nothing; becoming visible catches up. A subscribed
 * calendar polls nothing; midnight and becoming visible only re-read the
 * subscription, or move it when the month changed.
 *
 * REST cache: `(entity, start, end)` -> `{ stamp, at, promise }`. `stamp` is
 * the calendar's `last_changed`; a different one is a miss. A load asks for
 * an entry no older than `maxAlter`, so two cards share one fetch: a running
 * fetch is shared as its promise, a finished one as its result. */
const CAL_ABO_WARTEN_MS = 15000;
const calAboRegister = new WeakMap();
// Connections whose HA answered `unknown_command`; cleared on `ready` (HA may have been updated).
const calOhneAbo = new WeakSet();

function calOhneAboMerken(verbindung) {
  if (calOhneAbo.has(verbindung)) return;
  calOhneAbo.add(verbindung);
  const beiBereit = () => {
    calOhneAbo.delete(verbindung);
    verbindung.removeEventListener?.("ready", beiBereit);
  };
  verbindung.addEventListener?.("ready", beiBereit);
}

/** One event of `CalendarEvent.as_dict()` (plain start/end strings, `all_day`) in the REST form the card reads. */
function calAusAbo(termin) {
  if (!termin || typeof termin !== "object") return termin;
  const ganzerTag = termin.all_day === true ||
    (termin.all_day === undefined && typeof termin.start === "string" && termin.start.length === 10);
  const form = (wert) => (typeof wert === "string" ? (ganzerTag ? { date: wert } : { dateTime: wert }) : wert);
  const { all_day: _ganz, ...rest } = termin;
  return { ...rest, start: form(termin.start), end: form(termin.end) };
}

class BuschCalendarFeed {
  constructor(register, entity, start, ende, schluessel) {
    this.register = register;
    this.entity = entity;
    this.start = start;
    this.ende = ende;
    this.schluessel = schluessel;
    this.hoerer = new Set();
    this.generation = 0;
    this.starten();
  }

  starten() {
    const generation = ++this.generation;
    this.beenden();
    this.termine = null;
    this.fehlgeschlagen = false;
    this.geliefert = false;
    this.verspaetet = false;
    // After a reconnect no load waits: the cards re-read when the new first event is there.
    this.neuGestartet = generation > 1;
    this.bereit = new Promise((resolve) => { this._bereit = resolve; });
    const verbindung = this.register.verbindung;
    Promise.resolve()
      .then(() => verbindung.subscribeMessage((nachricht) => {
        if (generation === this.generation) this.annehmen(nachricht);
      }, {
        type: "calendar/event/subscribe",
        entity_id: this.entity,
        start: this.start.toISOString(),
        end: this.ende.toISOString(),
      }, { resubscribe: false }))
      .then((abmelden) => {
        if (generation === this.generation) this._abmelden = abmelden;
        else Promise.resolve().then(abmelden).catch(() => {});
      }, (fehler) => {
        if (generation !== this.generation) return;
        // Older HA: later months and calendars go to REST at once (until the next `ready`).
        if (fehler?.code === "unknown_command") calOhneAboMerken(verbindung);
        this.fehlgeschlagen = true;
        this._bereit(null);
        // Waiting loads take REST themselves; only cards that saw events before re-read.
        if (this.geliefert || this.verspaetet || this.neuGestartet) this.melden();
      });
  }

  beenden() {
    const abmelden = this._abmelden;
    this._abmelden = null;
    if (abmelden) Promise.resolve().then(abmelden).catch(() => {});
  }

  annehmen(nachricht) {
    const roh = nachricht?.events;
    const erstes = !this.geliefert;
    this.termine = Array.isArray(roh) ? roh.map(calAusAbo) : null;
    this.fehlgeschlagen = !this.termine;
    this.geliefert = true;
    this._bereit(this.termine);
    // The first event serves the waiting loads; a card re-reads for later pushes, or when it gave up waiting.
    if (!erstes || this.verspaetet || this.neuGestartet) this.melden();
  }

  melden() {
    for (const hoerer of [...this.hoerer]) {
      try { hoerer(this); } catch (error) { console.warn("busch-calendar-card: feed listener failed", error?.name); }
    }
  }

  /** The events once there; null for REST (error, `events: null`, older HA, no first event within `ms`). */
  holen(ms = CAL_ABO_WARTEN_MS) {
    if (this.termine) return Promise.resolve(this.termine);
    if (this.fehlgeschlagen) return Promise.resolve(null);
    let zeitgeber;
    const spaet = new Promise((resolve) => {
      zeitgeber = setTimeout(() => { this.verspaetet = true; resolve(null); }, ms);
    });
    return Promise.race([this.bereit, spaet]).finally(() => clearTimeout(zeitgeber));
  }

  verlassen(hoerer) {
    this.hoerer.delete(hoerer);
    if (this.hoerer.size) return;
    this.generation++;
    this.beenden();
    this.register.feeds.delete(this.schluessel);
    if (!this.register.feeds.size) {
      this.register.verbindung.removeEventListener?.("ready", this.register.beiBereit);
      calAboRegister.delete(this.register.verbindung);
    }
  }
}

/** The shared subscription for one calendar and window, joined with `hoerer(feed)`; null without one. */
function calAboBeitreten(hass, entity, start, ende, hoerer) {
  const verbindung = hass?.connection;
  if (!verbindung || typeof verbindung !== "object" || typeof verbindung.subscribeMessage !== "function") return null;
  if (calOhneAbo.has(verbindung)) return null;
  let register = calAboRegister.get(verbindung);
  if (!register) {
    register = { verbindung, feeds: new Map() };
    register.beiBereit = () => {
      for (const feed of register.feeds.values()) feed.starten();
    };
    verbindung.addEventListener?.("ready", register.beiBereit);
    calAboRegister.set(verbindung, register);
  }
  const schluessel = `${entity}|${start.toISOString()}|${ende.toISOString()}`;
  let feed = register.feeds.get(schluessel);
  if (!feed) register.feeds.set(schluessel, feed = new BuschCalendarFeed(register, entity, start, ende, schluessel));
  feed.hoerer.add(hoerer);
  return feed;
}

const CAL_TAKT_MS = 15 * 60 * 1000;
const CAL_TEILEN_MS = 2000;
const CAL_CACHE_MAX = 100;
// One cache per HA connection (the hass object stands in without one): another connection's events never count.
const calTermineCaches = new WeakMap();

function calVerborgen() {
  return typeof document !== "undefined" && !!document && document.hidden === true;
}

/** Milliseconds to one second past the next local midnight. */
function calBisMitternacht(jetzt) {
  const naechste = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1, 0, 0, 1, 0);
  return Math.max(1000, naechste.getTime() - jetzt.getTime());
}

/** The events of one calendar in one window, shared between card instances. */
function calTermineHolen(hass, entity, start, ende, stempel, maxAlter) {
  const verbindung = hass.connection && typeof hass.connection === "object" ? hass.connection : hass;
  let calTermineCache = calTermineCaches.get(verbindung);
  if (!calTermineCache) calTermineCaches.set(verbindung, calTermineCache = new Map());
  const schluessel = `${entity}|${start.toISOString()}|${ende.toISOString()}`;
  const jetzt = Date.now();
  const treffer = calTermineCache.get(schluessel);
  if (treffer && treffer.stempel === stempel && jetzt - treffer.at < maxAlter) return treffer.promise;
  const promise = Promise.resolve(hass.callApi(
    "GET",
    `calendars/${entity}?start=${encodeURIComponent(start.toISOString())}` +
      `&end=${encodeURIComponent(ende.toISOString())}`
  ));
  const eintrag = { stempel, at: jetzt, promise };
  calTermineCache.delete(schluessel);
  calTermineCache.set(schluessel, eintrag);
  while (calTermineCache.size > CAL_CACHE_MAX) calTermineCache.delete(calTermineCache.keys().next().value);
  // A failed fetch is not kept: the next load tries again.
  promise.catch(() => {
    if (calTermineCache.get(schluessel) === eintrag) calTermineCache.delete(schluessel);
  });
  return promise;
}

/** M25: own history entry of the month picker; counter for unique title ids in the light DOM. */
const CAL_WAHL_VERLAUF = "busch-calendar-card:monat";
let calWahlZaehler = 0;

class BuschCalendarCard extends HTMLElement {
  set preview(value) { this._preview=!!value; this.toggleAttribute('data-preview',this._preview); }
  get preview() { return !!this._preview; }
  set editMode(value) { this.preview=value; }
  get editMode() { return this.preview; }

  static getConfigElement() {
    return document.createElement("busch-calendar-card-editor");
  }

  static getStubConfig(hass) {
    const ersterKalender = hass ? buschStubIndex(hass).first.get("calendar") : undefined;
    return {
      type: "custom:busch-calendar-card",
      entities: ersterKalender ? [ersterKalender] : [],
      month_offset: 0,
    };
  }

  setConfig(config) {
    const nextConfig = calNormalisiereKonfig(config);
    if (this._config && buschCoreKey(this._config) === buschCoreKey(nextConfig)) return;
    const sameSource = this._config && this._config.month_offset === nextConfig.month_offset &&
      buschCoreKey(this._config.entities) === buschCoreKey(nextConfig.entities);
    this._config = nextConfig;
    // Der Blaetterzustand lebt nur im Speicher. Ein Klick auf einen Pfeil
    // schreibt NICHTS in die Konfiguration zurueck — sonst aenderte ein Blick
    // in den Vormonat das Dashboard fuer alle.
    if (!sameSource) {
      this._versatzLaufend = this._config.month_offset;
      this._tage = null;
    }
    this._fehler = [];
    this._nichtGezeigt = 0;
    this._render();
    if (sameSource) return;
    // Schuetzt gegen die dauerhaft haengende Ladeanzeige: Ein zweiter Aufruf
    // aus dem Editor (Ueberschrift, Monatsversatz, Schalter) setzt `_tage`
    // wieder auf null, und `_ladeWennVeraendert()` loest NICHT nach — sein
    // Stempel haengt allein an der Entitaetsliste und deren Aenderungszeit,
    // und die ist unveraendert. Ohne diese Zeile bliebe die Karte auf
    // „Wird geladen …" stehen. Kreisen kann es nicht: `_lade()` ruft
    // `setConfig` nirgends auf.
    if (this._hass) this._lade();
  }

  set hass(hass) {
    const ersterAufruf = !this._hass;
    this._hass = hass;
    if (ersterAufruf) this._lade();
    else this._ladeWennVeraendert();
  }

  connectedCallback() {
    if (!this._beiSichtbarkeit) {
      this._beiSichtbarkeit = () => {
        if (calVerborgen()) return;
        this._letzterStempel = this._stempel();
        this._lade(CAL_TEILEN_MS);
      };
    }
    document.addEventListener("visibilitychange", this._beiSichtbarkeit);
    clearInterval(this._takt);
    this._takt = setInterval(() => {
      // Only calendars on REST are polled; a subscribed one gets its changes pushed.
      if (!calVerborgen() && this._brauchtTakt()) this._lade(CAL_TAKT_MS);
    }, CAL_TAKT_MS);
    this._mitternachtStellen();
    // Back in the DOM (view switch): from the cache when fresh, else fetched.
    if (this._hass && this._config && !calVerborgen()) this._lade();
  }

  disconnectedCallback() {
    if (this._beiSichtbarkeit) document.removeEventListener("visibilitychange", this._beiSichtbarkeit);
    clearInterval(this._takt);
    clearTimeout(this._mitternacht);
    this._takt = null;
    this._mitternacht = null;
    this._abosVerlassen(new Set());
    // Leaving the page with the picker open: hide it and drop the listener. dialogHistory only
    // spends its own entry when it is on top, so this never leaves the dashboard.
    if (this._wahl && !this._wahl.el.hidden) this._wahlSchliessen();
  }

  _mitternachtStellen() {
    clearTimeout(this._mitternacht);
    this._mitternacht = setTimeout(() => {
      this._mitternachtStellen();
      if (!calVerborgen()) this._lade(CAL_TEILEN_MS);
    }, calBisMitternacht(new Date()));
  }

  /** A calendar of the shown month without a live subscription (REST fallback). */
  _brauchtTakt() {
    if (!this._config || !this._config.entities.length) return false;
    const abos = this._abos || new Map();
    return this._config.entities.some((e) => {
      const feed = [...abos.values()].find((kandidat) => kandidat.entity === e.entity);
      return !feed || !feed.termine;
    });
  }

  /** Ends the subscriptions this card holds outside `behalten` (keys). */
  _abosVerlassen(behalten) {
    if (!this._abos) return;
    for (const [schluessel, feed] of this._abos) {
      if (behalten.has(schluessel) && feed.register.verbindung === this._hass?.connection) continue;
      feed.verlassen(this._aboHoerer);
      this._abos.delete(schluessel);
    }
  }

  /** The subscription of one calendar for the shown window; null for REST. */
  _abo(entity, start, ende) {
    if (!this._abos) this._abos = new Map();
    if (!this._aboHoerer) {
      // A push or a failed subscription re-reads: subscribed calendars from memory, the others by REST.
      this._aboHoerer = () => { if (this.isConnected !== false) this._lade(CAL_TEILEN_MS); };
    }
    const schluessel = `${entity}|${start.toISOString()}|${ende.toISOString()}`;
    const vorhanden = this._abos.get(schluessel);
    if (vorhanden) return vorhanden;
    const feed = calAboBeitreten(this._hass, entity, start, ende, this._aboHoerer);
    if (feed) this._abos.set(schluessel, feed);
    return feed;
  }

  /** After an edit through HA's dialog: past the cache, the result then serves the other cards too. */
  _nachEigenerAenderung() {
    return this._lade(0);
  }

  /** M25: from the rendered lines (50 px per unit): an event row 1 px border plus 48 px per event, a shared line of
   *  empty days 33 px, head 64 px (+31 with a title), footer 40 px, list padding 8 px.
   *  Before the first load the old estimate stays. */
  getCardSize() {
    if (!this._config) return 6;
    if (!Array.isArray(this._tage)) return this._config.show_empty_days ? 12 : 6;
    let px = 64 + 8 + (this._config.title ? 31 : 0) + (this._config.show_total ? 40 : 0);
    for (const zeile of calZeilen(this._tage, this._config.show_empty_days)) {
      px += zeile.art === "tag" ? 1 + 48 * zeile.tag.termine.length : 33;
    }
    return Math.max(2, Math.ceil(px / 50));
  }

  /** Spalten in Vielfachen von 3 (Regel 3). Eine Monatsliste braucht Hoehe,
   *  aber keine volle Breite — halbe Breite ist das Mindestmass. */
  getGridOptions() {
    return { columns: 12, rows: 8, min_columns: 6, min_rows: 4 };
  }

  /** Der Textabschnitt der geltenden Sprache. */
  get _texte() {
    return buschTexte(TEXTE_BUSCH_CALENDAR_CARD, this._hass).texte;
  }

  _stempel() {
    return this._config.entities
      .map((e) => {
        const zustand = this._hass.states[e.entity];
        return zustand ? `${e.entity}:${zustand.last_changed}` : `${e.entity}:fehlt`;
      })
      .join("|");
  }

  _ladeWennVeraendert() {
    if (!this._config || !this._hass) return;
    // Hidden: nothing now, becoming visible loads anyway.
    if (calVerborgen()) return;
    const stempel = this._stempel();
    if (stempel !== this._letzterStempel) {
      this._letzterStempel = stempel;
      this._lade();
    }
  }

  /** `maxAlter`: how old a cached result may be, in ms (0 = always fetch). */
  async _lade(maxAlter = CAL_TAKT_MS) {
    if (!this._hass || !this._config) return;
    const { start, ende } = calMonatsGrenzen(new Date(), this._versatzLaufend);
    // Ein monoton steigender Zaehler, KEINE Marke aus Monat und Kalenderanzahl.
    // Wer vor und gleich wieder zurueck blaettert, holt zweimal dasselbe
    // Fenster: eine inhaltliche Marke waere dann doppelt, und eine verspaetete
    // alte Antwort haette die frische kommentarlos ueberschrieben. Mit dem
    // Zaehler gewinnt immer die zuletzt gestartete Anfrage, egal welchen Monat
    // sie holt. Er wird NIE zurueckgesetzt, auch nicht in `setConfig` — sonst
    // traefe eine noch laufende alte Ladung wieder ihre eigene Nummer.
    this._ladeZaehler = (this._ladeZaehler || 0) + 1;
    const meineLadung = this._ladeZaehler;

    if (this._config.entities.length === 0) {
      this._abosVerlassen(new Set());
      this._tage = [];
      this._alleTermine = [];
      this._fehler = [];
      this._nichtGezeigt = 0;
      this._render();
      return;
    }

    // Month change: the subscriptions of the old window end here, before the new ones start.
    this._abosVerlassen(new Set(this._config.entities.map((e) =>
      `${e.entity}|${start.toISOString()}|${ende.toISOString()}`)));
    const hass = this._hass;
    const anfragen = this._config.entities.map((e) => {
      const zustand = hass.states && hass.states[e.entity];
      const stempel = zustand ? String(zustand.last_changed) : "fehlt";
      const rest = () => calTermineHolen(hass, e.entity, start, ende, stempel, maxAlter);
      const feed = this._abo(e.entity, start, ende);
      return feed ? feed.holen().then((termine) => termine || rest()) : rest();
    });
    const ergebnisse = await Promise.allSettled(anfragen);
    // Eine neuere Ladung ist gestartet — diese Antwort ist ueberholt.
    if (this._ladeZaehler !== meineLadung) return;

    const alle = [];
    const fehler = [];
    ergebnisse.forEach((r, i) => {
      const eintrag = this._config.entities[i];
      if (r.status === "fulfilled" && Array.isArray(r.value)) {
        for (const termin of r.value) {
          // Flache Kopie, kein Feld am Original: ein mehrtaegiger Termin liegt
          // als DASSELBE Objekt in mehreren Tageslisten — wer daran schreibt,
          // trifft alle seine Tage.
          // `_idx` ist der Platz in genau dieser Liste; die Terminzeile traegt
          // ihn als `data-idx`, damit der Klick den Termin wiederfindet.
          alle.push({ ...termin, _entity: eintrag.entity, _idx: alle.length });
        }
      } else {
        fehler.push(eintrag.entity);
      }
    });

    this._alleTermine = alle;
    this._tage = calGruppiereNachTag(alle, start, ende);
    this._fehler = fehler;
    this._nichtGezeigt = calZaehleNichtGezeigt(alle, this._tage);
    this._render();
  }

  /** M25: the Today button. Back to the running month; already there, nothing happens. */
  _zumAktuellenMonat() {
    if (this._versatzLaufend === 0) return;
    this._blaettern(-this._versatzLaufend);
  }

  _blaettern(schritt) {
    this._versatzLaufend += schritt;
    // `_tage` wird BEWUSST nicht geleert: die alte Liste bleibt stehen, bis
    // die neue da ist. Sonst blitzt zwischen zwei Monaten „Wird geladen …" auf.
    // Blaettern ist ein ausdruecklicher Wunsch: immer frisch, am Cache vorbei.
    this._lade(0);
    this._render();
  }

  /* ── M25/W14.5: month picker ───────────────────────────────────────────
   * The month name opens a picker with the twelve months of one year and
   * year arrows. A choice jumps there (only in this view, like the arrows);
   * Escape, Cancel, the close X, a click on the scrim and Back close it
   * without a change. Focus returns to the month name.
   *
   * It lies over the card itself (inside ha-card, outside the body that each
   * render rewrites), so new data while it is open does not close it. M28:
   * history and focus through the shared BuschUI.dialogHistory and
   * BuschUI.focusTrap, the anatomy through the shared dialog skeleton classes
   * (head with the X on the left, content, foot with Cancel). */

  _wahlBauen() {
    const t = this._texte;
    const el = (tag, klasse, text) => {
      const e = document.createElement(tag);
      if (klasse) e.className = klasse;
      if (text !== undefined) e.textContent = text;
      return e;
    };
    calWahlZaehler += 1;
    const titelId = `busch-cal-wahl-${calWahlZaehler}`;
    const huelle = el("div", "cal-wahl");
    huelle.hidden = true;
    huelle.setAttribute("role", "dialog");
    huelle.setAttribute("aria-modal", "true");
    huelle.setAttribute("aria-labelledby", titelId);
    const dlg = el("div", "cal-wahl-dlg");
    const kopf = el("div", "cal-wahl-kopf busch-dialog-head");
    const x = el("button", "cal-wahl-x busch-dialog-close");
    x.type = "button";
    x.dataset.wahl = "abbrechen";
    const icon = el("ha-icon");
    icon.setAttribute("icon", "mdi:close");
    x.append(icon);
    const titel = el("h2", "busch-dialog-title");
    titel.id = titelId;
    kopf.append(x, titel);
    const inhalt = el("div", "cal-wahl-inhalt busch-dialog-content");
    const jahr = el("div", "cal-wahl-jahr");
    const zurueck = el("button", "cal-pfeil busch-btn", "‹");
    const vor = el("button", "cal-pfeil busch-btn", "›");
    zurueck.dataset.variant = "secondary";
    vor.dataset.variant = "secondary";
    zurueck.dataset.jahr = "-1";
    vor.dataset.jahr = "1";
    const jahrzahl = el("span", "cal-wahl-jahrzahl");
    jahrzahl.setAttribute("aria-live", "polite");
    jahr.append(zurueck, jahrzahl, vor);
    const raster = el("div", "cal-wahl-raster");
    raster.setAttribute("role", "group");
    const monate = [];
    for (let m = 0; m < 12; m++) {
      const b = el("button", "cal-wahl-monat");
      b.type = "button";
      b.dataset.monat = String(m);
      monate.push(b);
      raster.append(b);
    }
    const aktionen = el("div", "cal-wahl-aktionen busch-dialog-foot");
    const abbrechen = el("button", "busch-btn");
    abbrechen.type = "button";
    abbrechen.dataset.variant = "secondary";
    abbrechen.dataset.wahl = "abbrechen";
    aktionen.append(abbrechen);
    inhalt.append(jahr, raster);
    dlg.append(kopf, inhalt, aktionen);
    huelle.append(dlg);
    for (const b of [zurueck, vor]) b.type = "button";

    huelle.addEventListener("click", (ereignis) => {
      // The overlay itself is the scrim: a click beside the panel closes without a change.
      if (ereignis.target === huelle) {
        this._wahlSchliessen();
        return;
      }
      const knopf = ereignis.target.closest("button");
      if (!knopf || !huelle.contains(knopf)) return;
      if (knopf.dataset.wahl === "abbrechen") this._wahlSchliessen();
      else if (knopf.dataset.jahr) {
        this._wahl.jahr += Number(knopf.dataset.jahr);
        this._wahlZeichnen();
      } else if (knopf.dataset.monat !== undefined) this._wahlNehmen(Number(knopf.dataset.monat));
    });
    huelle.addEventListener("keydown", (ereignis) => {
      if (ereignis.key === "Escape") {
        ereignis.preventDefault();
        ereignis.stopPropagation();
        this._wahlSchliessen();
        return;
      }
      const i = monate.indexOf(ereignis.target);
      if (i < 0) return;
      const schritt = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[ereignis.key];
      let ziel = null;
      if (schritt !== undefined) ziel = Math.min(11, Math.max(0, i + schritt));
      else if (ereignis.key === "Home") ziel = 0;
      else if (ereignis.key === "End") ziel = 11;
      if (ziel === null) return;
      ereignis.preventDefault();
      monate[ziel].focus();
    });
    this._karte.appendChild(huelle);
    this._wahl = { el: huelle, titel, jahrzahl, zurueck, vor, raster, monate, x, abbrechen, jahr: 0, verlauf: null, falle: null };
  }

  /** Texts and marks of the picker for `this._wahl.jahr` (language may have changed since building). */
  _wahlZeichnen() {
    const w = this._wahl, t = this._texte;
    const locale = (this._hass && this._hass.locale && this._hass.locale.language) || "de-DE";
    const gezeigt = calMonatsGrenzen(new Date(), this._versatzLaufend).start;
    const jetzt = new Date();
    w.titel.textContent = t.monatWaehlen;
    w.x.setAttribute("aria-label", t.schliessen);
    w.x.title = t.schliessen;
    w.abbrechen.textContent = t.abbrechen;
    w.zurueck.setAttribute("aria-label", t.vorigesJahr);
    w.zurueck.title = t.vorigesJahr;
    w.vor.setAttribute("aria-label", t.naechstesJahr);
    w.vor.title = t.naechstesJahr;
    w.jahrzahl.textContent = String(w.jahr);
    w.raster.setAttribute("aria-label", buschFuellen(t.monateIm, { jahr: w.jahr }));
    w.monate.forEach((b, m) => {
      const datum = new Date(w.jahr, m, 1);
      b.textContent = datum.toLocaleDateString(locale, { month: "short" });
      b.setAttribute("aria-label", calMonatsName(datum, locale));
      b.classList.toggle("cal-wahl-jetzt", w.jahr === jetzt.getFullYear() && m === jetzt.getMonth());
      if (w.jahr === gezeigt.getFullYear() && m === gezeigt.getMonth()) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }

  _wahlOeffnen() {
    if (!this._karte || (this._wahl && !this._wahl.el.hidden)) return;
    if (!this._wahl) this._wahlBauen();
    const w = this._wahl;
    const gezeigt = calMonatsGrenzen(new Date(), this._versatzLaufend).start;
    w.jahr = gezeigt.getFullYear();
    this._wahlZeichnen();
    w.el.hidden = false;
    this._karte.classList.add("cal-wahl-offen");
    this._koerper.querySelector(".cal-monat-knopf")?.setAttribute("aria-expanded", "true");
    // Tab and Shift+Tab stay inside; the shown month gets the focus.
    w.falle = BuschUI.focusTrap(w.el, { initial: w.monate[gezeigt.getMonth()] || w.monate[0] });
    if (typeof history === "undefined") return;
    try {
      // Preserve host history keys and HA's opensDialog convention, as the schedule dialogs do.
      history.replaceState({ ...history.state, opensDialog: true }, "");
    } catch (fehler) { /* private mode: Escape, Cancel and the scrim still work */ }
    w.verlauf = BuschUI.dialogHistory({ name: CAL_WAHL_VERLAUF, onClose: () => { w.verlauf = null; this._wahlZu(); } });
  }

  /** Closes the picker and spends exactly the own history entry. */
  _wahlSchliessen() {
    const w = this._wahl;
    if (!w || w.el.hidden) return;
    const verlauf = w.verlauf;
    w.verlauf = null;
    verlauf?.close();
    this._wahlZu();
  }

  /** Hides the picker without touching history; focus back on the month name. */
  _wahlZu() {
    const w = this._wahl;
    if (!w) return;
    w.falle?.release({ returnFocus: false });
    w.falle = null;
    w.el.hidden = true;
    this._karte.classList.remove("cal-wahl-offen");
    const knopf = this._koerper && this._koerper.querySelector(".cal-monat-knopf");
    if (knopf) {
      knopf.setAttribute("aria-expanded", "false");
      if (this.isConnected) knopf.focus({ preventScroll: true });
    }
  }

  /** A month was chosen: jump there (nothing when it is the shown one), then close. */
  _wahlNehmen(monat) {
    const jetzt = new Date();
    const ziel = (this._wahl.jahr - jetzt.getFullYear()) * 12 + (monat - jetzt.getMonth());
    if (ziel !== this._versatzLaufend) this._blaettern(ziel - this._versatzLaufend);
    this._wahlSchliessen();
  }

  /**
   * Ein Klick auf eine Terminzeile oeffnet Home Assistants eigenen
   * Termin-EDITOR — den mit den Eingabefeldern. Wie die Karte an dessen
   * Ladefunktion kommt, steht ausfuehrlich bei `calHoleDialogImporte`.
   *
   * DREI STUFEN, jede faellt auf die naechste:
   *
   *   1. Editor (`dialog-calendar-event-editor`) — direkt in die Felder.
   *   2. Ansicht (`dialog-calendar-event-detail`) — der Stand von v0.8.1,
   *      mit Knoepfen zum Bearbeiten und Loeschen darin.
   *   3. Entitaet (`hass-more-info`) — der Stand bis v0.8.0.
   *
   * WELCHE Stufe entschieden wird, steht in `calStufeWaehlen`. Hier steht nur,
   * was danach passiert — und dass jede Stufe EINZELN abgefangen ist: wirft
   * das Oeffnen, wird die naechste versucht. Ein Klick, der gar nichts tut,
   * waere das Schlechteste von allem; der Nutzer saehe nicht, ob die Karte
   * kaputt ist oder er danebengetippt hat.
   *
   * Diese Methode wirft nie und lehnt nie ab; die aufrufende Klickbehandlung
   * wartet nicht auf sie.
   */
  async _oeffneTermin(datensatz) {
    const entity = (datensatz && datensatz.entity) || "";
    if (!this._config.open_event_on_tap || !entity) return;

    let stufen = [CAL_STUFE_ENTITAET];
    let parameter = null;
    let editorParameter = null;
    let importe = { ansicht: null, editor: null };
    try {
      const termin = calTerminAusZeile(this._alleTermine, datensatz);
      const eintrag = this._config.entities.find((e) => e.entity === entity);
      const zustand = this._hass && this._hass.states ? this._hass.states[entity] : null;
      parameter = calDialogParameter(
        entity,
        termin,
        eintrag ? eintrag.color : calPalette[0],
        zustand,
        this._config.read_only === true
      );
      // Die Rohform, NICHT `parameter.entry`: das ist bereits normalisiert,
      // und `calEditorParameter` normalisiert selbst. Zweimal normalisieren
      // ergaebe `null`, weil die flache Form kein `start`-Objekt mehr hat.
      // Bei `read_only` gibt es gar keinen Editor — auch nicht als Rueckfall.
      editorParameter = this._config.read_only === true
        ? null
        : calEditorParameter(entity, termin, zustand);
      if (parameter) {
        importe = await calHoleDialogImporte(this._hass, entity);
        stufen = calStufenFolge(
          calStufeWaehlen({
            editOnTap: this._config.edit_on_tap !== false,
            hatEditorImport: Boolean(importe.editor),
            hatAnsichtImport: Boolean(importe.ansicht),
            rechte: { canEdit: parameter.canEdit, canDelete: parameter.canDelete },
            eintrag: parameter.entry,
          })
        );
      }
    } catch (fehler) {
      console.warn(
        "busch-calendar-card: Stufe liess sich nicht bestimmen, es bleibt beim "
        + "Kalender-Dialog. Grund: " + (fehler && fehler.message ? fehler.message : fehler)
      );
    }

    for (const stufe of stufen) {
      try {
        if (stufe === CAL_STUFE_EDITOR && editorParameter && importe.editor) {
          this._zeigeDialog(CAL_EDITOR_DIALOG_TAG, importe.editor, {
            ...editorParameter,
            // `updated` ist das EINZIGE Pflichtfeld des Vertrags: HA wartet es
            // nach jedem Erfolg unbedingt ab. Fehlt es, wirft der Dialog nach
            // dem Speichern.
            updated: () => this._nachEigenerAenderung(),
          });
          return;
        }
        if (stufe === CAL_STUFE_ANSICHT && parameter && importe.ansicht) {
          this._zeigeDialog(CAL_DIALOG_TAG, importe.ansicht, {
            ...parameter,
            updated: () => this._nachEigenerAenderung(),
          });
          return;
        }
        if (stufe === CAL_STUFE_ENTITAET) {
          this._oeffneEntitaet(entity);
          return;
        }
      } catch (fehler) {
        console.warn(
          `busch-calendar-card: Stufe „${stufe}" liess sich nicht oeffnen, `
          + "es geht eine Stufe tiefer. Grund: "
          + (fehler && fehler.message ? fehler.message : fehler)
        );
      }
    }
  }

  /**
   * Ein `show-dialog` an HAs Dialogverwaltung.
   *
   * `addHistory: true` ist der dokumentierte Weg, die Zurueck-Taste an einen
   * HA-Dialog zu binden: `src/dialogs/make-dialog-manager.ts` fuehrt das Feld
   * in `ShowDialogParams` und legt bei `true` beim Oeffnen
   * `history.pushState({ dialog: dialogTag }, '')` an und ruft beim Schliessen
   * `history.back()`. Genau das verlangt Regel 2 aus `docs/ui-regeln.md`.
   *
   * Es WEGZULASSEN waere die Annahme, HAs Vorgabe sei `true`. Ist sie es,
   * aendert die Zeile nichts; ist sie es nicht, verliesse die Zurueck-Taste
   * das Dashboard. Deshalb steht es hier ausdruecklich.
   */
  _zeigeDialog(tag, laden, parameter) {
    this.dispatchEvent(
      new CustomEvent("show-dialog", {
        detail: {
          dialogTag: tag,
          dialogImport: laden,
          dialogParams: parameter,
          addHistory: true,
        },
        bubbles: true,
        composed: true,
      })
    );
  }

  /** Der Rueckfall: HAs Info-Dialog der Kalender-Entitaet. */
  _oeffneEntitaet(entity) {
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId: entity },
        bubbles: true,
        composed: true,
      })
    );
  }

  _render() {
    if (!this._config) return;
    // M25: the month name (data-schritt="monat") keeps its focus like the arrows and Today.
    const focusStep = this._koerper?.contains(document.activeElement)
      ? document.activeElement.closest?.("[data-schritt]")?.dataset.schritt
      : null;
    const listScrollTop = this._koerper?.querySelector(".cal-liste")?.scrollTop || 0;
    const pageScroll = { x: window.scrollX, y: window.scrollY };
    const t = this._texte;
    const locale = (this._hass && this._hass.locale && this._hass.locale.language) || "de-DE";
    const { start, ende } = calMonatsGrenzen(new Date(), this._versatzLaufend);

    if (!this._karte) {
      this._karte = document.createElement("ha-card");
      const stil = document.createElement("style");
      stil.textContent = BuschUI.cardStyles + CAL_STIL;
      this._karte.appendChild(stil);
      this._koerper = document.createElement("div");
      this._koerper.className = "cal-body";
      this._karte.appendChild(this._koerper);
      this.appendChild(this._karte);

      this._koerper.addEventListener("click", (ereignis) => {
        if (ereignis.target.closest(".cal-monat-knopf")) {
          this._wahlOeffnen();
          return;
        }
        const pfeil = ereignis.target.closest(".cal-pfeil");
        if (pfeil) {
          if (pfeil.dataset.schritt === "heute") this._zumAktuellenMonat();
          else this._blaettern(Number(pfeil.dataset.schritt));
          return;
        }
        const zeile = ereignis.target.closest(".cal-termin");
        if (zeile && zeile.dataset.uid) {
          // M23: one dialog at a time; a second tap while it loads does nothing.
          if (this._terminWartet) return;
          if (!this._config.open_event_on_tap || !zeile.dataset.entity) return;
          const d = zeile.dataset;
          this._terminWartet = { entity: d.entity || "", idx: d.idx || "", uid: d.uid || "", rid: d.rid || "" };
          // Feedback in the same tick as the tap, until the dialog has been requested.
          zeile.classList.add("cal-termin-wartet");
          zeile.setAttribute("aria-busy", "true");
          // Ohne `await`: die Klickbehandlung ist synchron, und
          // `_oeffneTermin` lehnt nie ab.
          this._oeffneTermin({ ...d }).finally(() => {
            this._terminWartet = null;
            for (const el of [zeile, ...this._koerper.querySelectorAll(".cal-termin-wartet")]) {
              el.classList.remove("cal-termin-wartet");
              el.removeAttribute("aria-busy");
            }
          });
        }
      });
    }

    const farben = {};
    for (const e of this._config.entities) farben[e.entity] = e.color;

    const kopf =
      (this._config.title
        ? `<div class="cal-titel-zeile"><div class="cal-titel-text">${calEscape(this._config.title)}</div></div>`
        : "") +
      `<div class="cal-kopf">` +
      (this._config.navigation
        ? `<button class="cal-monat cal-monat-knopf" data-schritt="monat" aria-haspopup="dialog" aria-expanded="${this._wahl && !this._wahl.el.hidden ? "true" : "false"}" title="${calEscape(t.monatWaehlen)}">${calEscape(calMonatsName(start, locale))}</button>`
        : `<span class="cal-monat">${calEscape(calMonatsName(start, locale))}</span>`) +
      (this._config.navigation
        ? `<div class="cal-nav"><button class="cal-pfeil busch-btn" data-variant="secondary" data-schritt="-1" aria-label="${calEscape(t.vorigerMonat)}" title="${calEscape(t.vorigerMonat)}">‹</button>` +
          `<button class="cal-pfeil cal-heute-knopf busch-btn" data-variant="secondary" data-schritt="heute" aria-label="${calEscape(t.zumAktuellenMonat)}" title="${calEscape(t.zumAktuellenMonat)}">${calEscape(t.heute)}</button>` +
          `<button class="cal-pfeil busch-btn" data-variant="secondary" data-schritt="1" aria-label="${calEscape(t.naechsterMonat)}" title="${calEscape(t.naechsterMonat)}">›</button></div>`
        : "") +
      `</div>`;

    // M27: loading, empty and error share one state block in one live region that outlives
    // the innerHTML rebuild (the placeholder is swapped for it below).
    let rumpf;
    let zustand = null;
    const allesFehlt = (this._fehler || []).length > 0 && (this._fehler || []).length >= this._config.entities.length;
    if (this._config.entities.length === 0) {
      zustand = { kind: "empty", icon: "mdi:calendar-blank-outline", title: t.keinKalender };
    } else if (this._tage === null) {
      zustand = { kind: "loading", title: t.laden };
    } else {
      const liste = calListeHtml(this._tage, {
        zeigeLeereTage: this._config.show_empty_days,
        locale,
        farben,
        texte: t,
        mehrereKalender: this._config.entities.length > 1,
        wartend: this._terminWartet,
      });
      if (liste) rumpf = `<div class="cal-liste">${liste}</div>`;
      else if (allesFehlt) zustand = { kind: "error", title: buschFuellen(t.nichtErreichbar, { liste: this._fehler.join(", ") }) };
      else zustand = { kind: "empty", icon: "mdi:calendar-check-outline", title: t.keineTermine };
    }
    this._zustand ||= buschZustandsRegion(document.createElement("div"), "cal-leermeldung");
    buschZustand(this._zustand, zustand);
    rumpf = `<div class="cal-zustand-platz"></div>` + (zustand ? "" : rumpf);

    let fuss = "";
    if (this._config.show_total && this._tage) {
      // MIT den Monatsgrenzen: eine Summe, die schneiden kann, aber
      // ungeschnitten aufgerufen wird, ist so falsch wie eine, die es nicht kann.
      const s = calSummeStunden(this._alleTermine || [], start, ende);
      const teile = [
        buschFuellen(t.tage, { n: s.tageMitTermin }),
        buschFuellen(t.stunden, { n: calFormatStunden(s.stunden, locale) }),
      ];
      if (s.ganztags) teile.push(buschFuellen(t.summeGanztags, { n: s.ganztags }));
      // Ein Span JE WERT, linksbuendig mit festem `gap` im Stil. KEIN Trenner
      // dazwischen: auf dem Bildschirm trennt sie der Raum.
      //
      // Wer den Fuss misst, liest die Spans EINZELN (`.cal-fuss span`).
      // `textContent` des Kastens klebt sie zu „6 Tage25,7 h1 ganztägig"
      // zusammen — das ist ein Messproblem, kein Darstellungsproblem. Es wurde
      // in v0.7.1 kurzzeitig andersherum geloest (ein Span mit Mittelpunkten),
      // und damit war `space-between` toter Code und die Zeile klebte links.
      // Die Messung passt sich der Darstellung an, nicht umgekehrt.
      fuss = `<div class="cal-fuss">${teile.map((t) => `<span>${calEscape(t)}</span>`).join("")}</div>`;
    }

    const hinweisText = calHinweisText(zustand?.kind === "error" ? [] : this._fehler || [], this._nichtGezeigt || 0, t);
    const hinweis = hinweisText
      ? `<div class="cal-hinweis busch-notice" data-tone="warning" role="status"><ha-icon class="busch-notice-icon" icon="mdi:alert-outline" aria-hidden="true"></ha-icon><div class="busch-notice-text">${calEscape(hinweisText)}</div></div>`
      : "";

    this._koerper.innerHTML = kopf + rumpf + fuss + hinweis;
    const titelZeile = this._koerper.querySelector(".cal-titel-zeile");
    if (titelZeile) BuschUI.header({ node: titelZeile, titleNode: titelZeile.firstElementChild, level: 1 });
    const platz = this._koerper.querySelector(".cal-zustand-platz");
    if (platz) platz.parentNode.replaceChild(this._zustand, platz);
    const list = this._koerper.querySelector(".cal-liste");
    if (list) list.scrollTop = listScrollTop;
    if (focusStep !== null && focusStep !== undefined) {
      this._koerper.querySelector(`[data-schritt="${focusStep}"]`)?.focus({ preventScroll: true });
    }
    if (window.scrollX !== pageScroll.x || window.scrollY !== pageScroll.y) {
      window.scrollTo(pageScroll.x, pageScroll.y);
    }
    this._planeDialogVorab();
  }

  /**
   * M23: after the first render with events, warm HA's dialog loaders once while the browser is idle
   * (fallback 2 s), so the first tap does not wait for the calendar bundle. `calHoleDialogImporte`
   * itself runs only once per page.
   */
  _planeDialogVorab() {
    if (this._dialogVorab || !this._config.open_event_on_tap) return;
    const termin = (this._alleTermine || []).find((e) => e && e._entity);
    if (!termin) return;
    this._dialogVorab = true;
    const los = () => { calHoleDialogImporte(this._hass, termin._entity); };
    if (typeof requestIdleCallback === "function") requestIdleCallback(los);
    else if (typeof setTimeout === "function") setTimeout(los, 2000);
  }
}

/* ────────────────────────────────────────────────────────────────────────────
 * Editor der Kalenderkarte.
 *
 * Jede Option aus Abschnitt 5 der Spec steht im Schema — keine existiert nur
 * in YAML. Die Farben je Kalender stehen bewusst NICHT im `ha-form`-Schema:
 * sie haengen an den Eintraegen von `entities`, und der Entitaetsselektor
 * kennt nur flache Zeichenketten. Sie bekommen deshalb ein eigenes Feld
 * darunter, das erst ab dem zweiten Kalender erscheint (ein Punkt, der immer
 * dieselbe Farbe hat, traegt keine Information).
 * ────────────────────────────────────────────────────────────────────────── */

const SCHEMA_BUSCH_CALENDAR_CARD = [
  { name: "title", selector: { text: {} } },
  {
    name: "entities",
    selector: { entity: { domain: "calendar", multiple: true } },
  },
  {
    name: "month_offset",
    selector: { number: { min: -24, max: 24, step: 1, mode: "box" } },
  },
  {
    type: "grid",
    schema: [
      { name: "navigation", selector: { boolean: {} } },
      { name: "show_empty_days", selector: { boolean: {} } },
      { name: "show_total", selector: { boolean: {} } },
      { name: "open_event_on_tap", selector: { boolean: {} } },
      { name: "edit_on_tap", selector: { boolean: {} } },
      { name: "read_only", selector: { boolean: {} } },
    ],
  },
];

const TEXTE_BUSCH_CALENDAR_CARD = {
  de: {
    name: "Busch Kalender",
    description: "Zeigt Termine eines oder mehrerer Kalender als Monatsliste zum Blättern.",
    labels: {
      title: "Überschrift",
      entities: "Kalender",
      month_offset: "Monatsversatz",
      navigation: "Pfeile zum Blättern",
      show_empty_days: "Leere Tage zeigen",
      show_total: "Summe in der Fußzeile",
      open_event_on_tap: "Klick öffnet den Termin",
      edit_on_tap: "Klick öffnet den Editor",
      read_only: "Nur lesen",
    },
    helpers: {
      title: "Zeile über dem Monatsnamen. Leer lässt sie ganz weg. Vorgabe: leer.",
      entities: "Die Kalender, deren Termine die Karte zeigt. Ab dem zweiten erscheint darunter je ein Farbfeld. Vorgabe: keiner.",
      month_offset: "0 zeigt den laufenden Monat, -1 den Vormonat, 1 den nächsten. Vorgabe 0.",
      navigation: "Setzt Pfeile und einen Heute-Knopf neben den Monatsnamen, ein Klick auf den Monatsnamen öffnet die Monatsauswahl. Geblättert wird nur in dieser Ansicht, das Dashboard bleibt unverändert. Vorgabe an.",
      show_empty_days: "An steht jeder Tag des Monats in der Liste, auch ohne Termin. Vorgabe an.",
      show_total: "Zeigt unter der Liste Tage mit Terminen, Stunden und ganztägige Termine des gezeigten Monats. Vorgabe aus.",
      open_event_on_tap: "An öffnet ein Klick auf eine Terminzeile den Termin-Dialog von Home Assistant. Vorgabe an.",
      edit_on_tap: "An öffnet der Klick gleich den Editor mit den Eingabefeldern, aus die Ansicht mit den Knöpfen. Bei einem Serientermin ohne eigene Kennung bleibt es immer bei der Ansicht. Vorgabe an.",
      read_only: "An öffnet ein Klick nur die Ansicht des Termins, ohne Bearbeiten und Löschen, etwa gegen versehentliche Änderungen am Handy. Vorgabe aus.",
    },
    texte: {
      ganztags: "ganztägig",
      ohneTitel: "(ohne Titel)",
      keinKalender: "Kein Kalender gewählt. Im Karteneditor einen auswählen.",
      laden: "Wird geladen …",
      keineTermine: "Keine Termine in diesem Monat.",
      nichtErreichbar: "Nicht erreichbar: {liste}",
      einerOhneTag: "1 Termin ohne Tag im gezeigten Monat, nicht angezeigt.",
      mehrereOhneTag: "{n} Termine ohne Tag im gezeigten Monat, nicht angezeigt.",
      tage: "{n} Tage",
      stunden: "{n} h",
      summeGanztags: "{n} ganztägig",
      vorigerMonat: "Voriger Monat",
      naechsterMonat: "Nächster Monat",
      heute: "Heute",
      zumAktuellenMonat: "Zum aktuellen Monat",
      monatWaehlen: "Monat wählen",
      vorigesJahr: "Voriges Jahr",
      naechstesJahr: "Nächstes Jahr",
      monateIm: "Monate {jahr}",
      abbrechen: "Abbrechen",
      schliessen: "Schließen",
      farben: "Farben",
    },
  },
  en: {
    name: "Busch calendar",
    description: "Shows events of one or more calendars as a month list you can page through.",
    labels: {
      title: "Heading",
      entities: "Calendars",
      month_offset: "Month offset",
      navigation: "Paging arrows",
      show_empty_days: "Show empty days",
      show_total: "Total in the footer",
      open_event_on_tap: "Tap opens the event",
      edit_on_tap: "Tap opens the editor",
      read_only: "Read only",
    },
    helpers: {
      title: "A line above the month name. Empty leaves it out entirely. Default: empty.",
      entities: "The calendars whose events this card shows. From the second one on, a colour field appears below. Default: none.",
      month_offset: "0 shows the current month, -1 the previous one, 1 the next. Default 0.",
      navigation: "Puts arrows and a Today button next to the month name, a tap on the month name opens the month picker. Paging affects this view only, the dashboard stays unchanged. Default on.",
      show_empty_days: "On, every day of the month is listed, even without an event. Default on.",
      show_total: "Shows days with events, hours and all-day events of the shown month below the list. Default off.",
      open_event_on_tap: "On, a tap on an event row opens Home Assistant's event dialog. Default on.",
      edit_on_tap: "On, the tap goes straight to the editor with the input fields, off to the view with the buttons. For a recurring event without its own id it always stays on the view. Default on.",
      read_only: "On, a tap only opens the event view, without edit and delete, for example against accidental changes on a phone. Default off.",
    },
    texte: {
      ganztags: "all day",
      ohneTitel: "(untitled)",
      keinKalender: "No calendar chosen. Pick one in the card editor.",
      laden: "Loading …",
      keineTermine: "No events this month.",
      nichtErreichbar: "Unreachable: {liste}",
      einerOhneTag: "1 event has no day in the month shown and is not listed.",
      mehrereOhneTag: "{n} events have no day in the month shown and are not listed.",
      tage: "{n} days",
      stunden: "{n} h",
      summeGanztags: "{n} all day",
      vorigerMonat: "Previous month",
      naechsterMonat: "Next month",
      heute: "Today",
      zumAktuellenMonat: "Go to the current month",
      monatWaehlen: "Choose month",
      vorigesJahr: "Previous year",
      naechstesJahr: "Next year",
      monateIm: "Months of {jahr}",
      abbrechen: "Cancel",
      schliessen: "Close",
      farben: "Colours",
    },
  },
};

class BuschCalendarCardEditor extends BuschEditorBase {
  setConfig(config) {
    if (!this._acceptConfig({ ...CAL_STANDARD, ...config })) return;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  /** Der Entitaetsselektor liefert Zeichenketten. Eigene Farben, die schon
   *  gesetzt waren, muessen dabei erhalten bleiben. */
  _verschmelzeEntities(neueListe) {
    const alt = new Map();
    for (const e of this._config.entities || []) {
      if (typeof e === "object" && e.entity) alt.set(e.entity, e);
    }
    return (neueListe || []).map((id) => (alt.has(id) ? alt.get(id) : id));
  }

  _render() {
    if (!this._hass || !this._config) return;

    if (!this._form) {
      this._form = BuschUI.ha.form();
      this._form.addEventListener("value-changed", (ereignis) => {
        ereignis.stopPropagation();
        const werte = { ...ereignis.detail.value };
        if (Object.hasOwn(werte, "entities")) werte.entities = this._verschmelzeEntities(werte.entities);
        this._publishConfig({ ...this._config, ...werte });
        this._renderFarben();
      });
      this.appendChild(this._form);

      this._farbFeld = document.createElement("div");
      this._farbFeld.style.padding = "var(--ha-space-2, 8px) 0 0";
      this.appendChild(this._farbFeld);
    }
    // M48: schema and label functions once per language, data once per config; a foreign update only passes hass.
    const sprache = buschSprache(this._hass);
    if (this._formSprache !== sprache) {
      this._formSprache = sprache;
      const texte = buschTexte(TEXTE_BUSCH_CALENDAR_CARD, this._hass);
      this._texte = texte.texte;
      this._form.schema = buschSchemaMitTexten(SCHEMA_BUSCH_CALENDAR_CARD, texte);
      this._form.computeLabel = (schema) => texte.labels[schema.name] || schema.name;
      this._form.computeHelper = (schema) => texte.helpers[schema.name] || "";
    }

    this._form.hass = this._hass;
    if (this._formDaten !== this._config) {
      this._formDaten = this._config;
      // ha-form erwartet flache Zeichenketten im Entitaetsselektor.
      this._form.data = {
        ...this._config,
        entities: (this._config.entities || []).map((e) =>
          typeof e === "string" ? e : e.entity
        ),
      };
    }
    this._renderFarben();
  }

  _renderFarben() {
    const normal = calNormalisiereKonfig(this._config);
    // M48: rebuild the colour fields only when config, language or a calendar name changed,
    // so an open colour picker survives foreign updates.
    const farbStempel = [this._formSprache, ...normal.entities.map((e) => e.entity + "\u0000" + e.color + "\u0000" + (this._hass.states[e.entity]?.attributes?.friendly_name || ""))].join("\u0001");
    if (farbStempel === this._farbStempel) return;
    this._farbStempel = farbStempel;
    if (normal.entities.length < 2) {
      this._farbFeld.innerHTML = "";
      return;
    }
    const farbenTitel = (this._texte || TEXTE_BUSCH_CALENDAR_CARD.de.texte).farben;
    this._farbFeld.innerHTML =
      `<div style="font-weight:var(--ha-font-weight-bold, 600);margin:var(--ha-space-2, 8px) 0 var(--ha-space-1, 4px)">${calEscape(farbenTitel)}</div>` +
      normal.entities
        .map((e) => {
          const name =
            (this._hass.states[e.entity] &&
              this._hass.states[e.entity].attributes.friendly_name) ||
            e.entity;
          return (
            `<label style="display:flex;align-items:center;gap:var(--ha-space-2, 8px);padding:var(--ha-space-1, 4px) 0;min-height:44px">` +
            `<input type="color" data-entity="${calEscape(e.entity)}" value="${calEscape(e.color)}">` +
            `<span>${calEscape(name)}</span></label>`
          );
        })
        .join("");

    for (const feld of this._farbFeld.querySelectorAll("input[type=color]")) {
      feld.addEventListener("input", (ereignis) => {
        const id = ereignis.target.dataset.entity;
        const liste = calNormalisiereKonfig(this._config).entities;
        const index = liste.findIndex((entry) => entry.entity === id);
        if (index < 0) return;
        this._publishConfig(buschEditorUpdatePath(
          { ...this._config, entities: liste }, ["entities", index, "color"], ereignis.target.value
        ));
      });
    }
  }
}

/* Der Kartenwaehler liest `name` und `description` beim LADEN der Datei —
 * da gibt es noch keinen `hass`. Die Sprache kommt hier deshalb aus
 * `navigator.language`; `buschTexte` ohne zweites Argument macht genau das
 * (docs/ui-regeln.md, Regel 3). */
const waehlerZeitplan = buschTexte(TEXTE_BUSCH_SCHEDULE_CARD);

/* M42: BuschUI.register defines an element only without a definition and adds the picker
 * entry once per type, so a second copy of this module (two resource URLs, a cache
 * parameter) neither throws NotSupportedError nor duplicates the entry. */
BuschUI.register("busch-schedule-card", BuschScheduleCard, {
  type: "busch-schedule-card",
  name: waehlerZeitplan.name,
  description: waehlerZeitplan.description,
  preview: false,
  documentationURL: "https://github.com/luukkii123/ha-busch-cards",
});
BuschUI.register("busch-schedule-card-editor", BuschScheduleCardEditor);


/* ═══════════════════════════════════════════════════════════════════════════
 * BEGIN VENDOR — Leaflet 1.9.4 (BSD-2-Clause), unverändert eingebettet.
 *
 * Nur die Bibliothek, ohne CSS und Marker-Bilder: Diese Datei zeichnet keine
 * eigene Karte. Sie haengt lediglich eine Rasterebene an eine Karte, die Home
 * Assistant schon aufgebaut hat — dessen Leaflet-CSS ist dann bereits geladen.
 *
 * Warum ueberhaupt eingebettet: Zeichnet Home Assistant seine Grundkarte als
 * Vektorkarte, gibt es keine Rasterebene, deren URL man tauschen koennte. Dann
 * braucht es eine eigene — und dafuer eine `L.TileLayer`-Klasse. Die ist aus
 * dem Kartenobjekt heraus nicht erreichbar: Leaflet-Klassen verweisen nicht
 * aufeinander, und HAs Leaflet liegt in einem Modul ohne globalen Namen.
 *
 * ERST BEI BEDARF geladen, ueber `leafletLaden()` weiter unten — und nur,
 * wenn nicht schon ein Leaflet auf der Seite liegt. Details dort.
 * ═══════════════════════════════════════════════════════════════════════════ */

function leafletLaden() {
  // ERST BEI BEDARF, nicht beim Laden der Datei. Zwei Gruende:
  //
  // 1. Leaflets UMD greift sofort auf `window.requestAnimationFrame`,
  //    `navigator.userAgent` und das echte DOM zu. Die Testsandbox in
  //    `tests/laden.js` stellt davon nur einen Bruchteil — beim Laden auf
  //    oberster Ebene brach dort jeder Test ab.
  // 2. Die 147 kB werden nur ausgewertet, wenn wirklich eine Vektor-Grundkarte
  //    ersetzt werden muss. Wer nur den Zeitplan oder den Kalender benutzt,
  //    zahlt nichts dafuer.
  //
  // Liegt bereits ein Leaflet auf der Seite (etwa aus `ha-localtrack-cards`),
  // wird dessen Instanz mitbenutzt: zwei Kopien derselben Bibliothek an einem
  // Kartenobjekt sind unnoetig und eine Fehlerquelle.
  if (typeof window === "undefined") return null;
  if (window.L) return window.L;
  if (leafletLaden._versucht) return null;
  leafletLaden._versucht = true;
  try {
/* Upstream leaflet.js 1.9.4 (unpkg), only the trailing sourceMappingURL line removed.
 * Hash = sha256 of the bytes between the BEGIN and END lines. Checked by CI and
 * tests/vendor.test.js; update together with ha-localtrack-cards (same hash). */
/* BEGIN VENDOR leaflet 1.9.4 sha256:dc71f8a6880bc3ca1bd9fa8dc5f1af48c702dc510b0a78240a07c5feed7ce935 */
/* @preserve
 * Leaflet 1.9.4, a JS library for interactive maps. https://leafletjs.com
 * (c) 2010-2023 Vladimir Agafonkin, (c) 2010-2011 CloudMade
 */
!function(t,e){"object"==typeof exports&&"undefined"!=typeof module?e(exports):"function"==typeof define&&define.amd?define(["exports"],e):e((t="undefined"!=typeof globalThis?globalThis:t||self).leaflet={})}(this,function(t){"use strict";function l(t){for(var e,i,n=1,o=arguments.length;n<o;n++)for(e in i=arguments[n])t[e]=i[e];return t}var R=Object.create||function(t){return N.prototype=t,new N};function N(){}function a(t,e){var i,n=Array.prototype.slice;return t.bind?t.bind.apply(t,n.call(arguments,1)):(i=n.call(arguments,2),function(){return t.apply(e,i.length?i.concat(n.call(arguments)):arguments)})}var D=0;function h(t){return"_leaflet_id"in t||(t._leaflet_id=++D),t._leaflet_id}function j(t,e,i){var n,o,s=function(){n=!1,o&&(r.apply(i,o),o=!1)},r=function(){n?o=arguments:(t.apply(i,arguments),setTimeout(s,e),n=!0)};return r}function H(t,e,i){var n=e[1],e=e[0],o=n-e;return t===n&&i?t:((t-e)%o+o)%o+e}function u(){return!1}function i(t,e){return!1===e?t:(e=Math.pow(10,void 0===e?6:e),Math.round(t*e)/e)}function W(t){return t.trim?t.trim():t.replace(/^\s+|\s+$/g,"")}function F(t){return W(t).split(/\s+/)}function c(t,e){for(var i in Object.prototype.hasOwnProperty.call(t,"options")||(t.options=t.options?R(t.options):{}),e)t.options[i]=e[i];return t.options}function U(t,e,i){var n,o=[];for(n in t)o.push(encodeURIComponent(i?n.toUpperCase():n)+"="+encodeURIComponent(t[n]));return(e&&-1!==e.indexOf("?")?"&":"?")+o.join("&")}var V=/\{ *([\w_ -]+) *\}/g;function q(t,i){return t.replace(V,function(t,e){e=i[e];if(void 0===e)throw new Error("No value provided for variable "+t);return e="function"==typeof e?e(i):e})}var d=Array.isArray||function(t){return"[object Array]"===Object.prototype.toString.call(t)};function G(t,e){for(var i=0;i<t.length;i++)if(t[i]===e)return i;return-1}var K="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";function Y(t){return window["webkit"+t]||window["moz"+t]||window["ms"+t]}var X=0;function J(t){var e=+new Date,i=Math.max(0,16-(e-X));return X=e+i,window.setTimeout(t,i)}var $=window.requestAnimationFrame||Y("RequestAnimationFrame")||J,Q=window.cancelAnimationFrame||Y("CancelAnimationFrame")||Y("CancelRequestAnimationFrame")||function(t){window.clearTimeout(t)};function x(t,e,i){if(!i||$!==J)return $.call(window,a(t,e));t.call(e)}function r(t){t&&Q.call(window,t)}var tt={__proto__:null,extend:l,create:R,bind:a,get lastId(){return D},stamp:h,throttle:j,wrapNum:H,falseFn:u,formatNum:i,trim:W,splitWords:F,setOptions:c,getParamString:U,template:q,isArray:d,indexOf:G,emptyImageUrl:K,requestFn:$,cancelFn:Q,requestAnimFrame:x,cancelAnimFrame:r};function et(){}et.extend=function(t){function e(){c(this),this.initialize&&this.initialize.apply(this,arguments),this.callInitHooks()}var i,n=e.__super__=this.prototype,o=R(n);for(i in(o.constructor=e).prototype=o,this)Object.prototype.hasOwnProperty.call(this,i)&&"prototype"!==i&&"__super__"!==i&&(e[i]=this[i]);if(t.statics&&l(e,t.statics),t.includes){var s=t.includes;if("undefined"!=typeof L&&L&&L.Mixin){s=d(s)?s:[s];for(var r=0;r<s.length;r++)s[r]===L.Mixin.Events&&console.warn("Deprecated include of L.Mixin.Events: this property will be removed in future releases, please inherit from L.Evented instead.",(new Error).stack)}l.apply(null,[o].concat(t.includes))}return l(o,t),delete o.statics,delete o.includes,o.options&&(o.options=n.options?R(n.options):{},l(o.options,t.options)),o._initHooks=[],o.callInitHooks=function(){if(!this._initHooksCalled){n.callInitHooks&&n.callInitHooks.call(this),this._initHooksCalled=!0;for(var t=0,e=o._initHooks.length;t<e;t++)o._initHooks[t].call(this)}},e},et.include=function(t){var e=this.prototype.options;return l(this.prototype,t),t.options&&(this.prototype.options=e,this.mergeOptions(t.options)),this},et.mergeOptions=function(t){return l(this.prototype.options,t),this},et.addInitHook=function(t){var e=Array.prototype.slice.call(arguments,1),i="function"==typeof t?t:function(){this[t].apply(this,e)};return this.prototype._initHooks=this.prototype._initHooks||[],this.prototype._initHooks.push(i),this};var e={on:function(t,e,i){if("object"==typeof t)for(var n in t)this._on(n,t[n],e);else for(var o=0,s=(t=F(t)).length;o<s;o++)this._on(t[o],e,i);return this},off:function(t,e,i){if(arguments.length)if("object"==typeof t)for(var n in t)this._off(n,t[n],e);else{t=F(t);for(var o=1===arguments.length,s=0,r=t.length;s<r;s++)o?this._off(t[s]):this._off(t[s],e,i)}else delete this._events;return this},_on:function(t,e,i,n){"function"!=typeof e?console.warn("wrong listener type: "+typeof e):!1===this._listens(t,e,i)&&(e={fn:e,ctx:i=i===this?void 0:i},n&&(e.once=!0),this._events=this._events||{},this._events[t]=this._events[t]||[],this._events[t].push(e))},_off:function(t,e,i){var n,o,s;if(this._events&&(n=this._events[t]))if(1===arguments.length){if(this._firingCount)for(o=0,s=n.length;o<s;o++)n[o].fn=u;delete this._events[t]}else"function"!=typeof e?console.warn("wrong listener type: "+typeof e):!1!==(e=this._listens(t,e,i))&&(i=n[e],this._firingCount&&(i.fn=u,this._events[t]=n=n.slice()),n.splice(e,1))},fire:function(t,e,i){if(this.listens(t,i)){var n=l({},e,{type:t,target:this,sourceTarget:e&&e.sourceTarget||this});if(this._events){var o=this._events[t];if(o){this._firingCount=this._firingCount+1||1;for(var s=0,r=o.length;s<r;s++){var a=o[s],h=a.fn;a.once&&this.off(t,h,a.ctx),h.call(a.ctx||this,n)}this._firingCount--}}i&&this._propagateEvent(n)}return this},listens:function(t,e,i,n){"string"!=typeof t&&console.warn('"string" type argument expected');var o=e,s=("function"!=typeof e&&(n=!!e,i=o=void 0),this._events&&this._events[t]);if(s&&s.length&&!1!==this._listens(t,o,i))return!0;if(n)for(var r in this._eventParents)if(this._eventParents[r].listens(t,e,i,n))return!0;return!1},_listens:function(t,e,i){if(this._events){var n=this._events[t]||[];if(!e)return!!n.length;i===this&&(i=void 0);for(var o=0,s=n.length;o<s;o++)if(n[o].fn===e&&n[o].ctx===i)return o}return!1},once:function(t,e,i){if("object"==typeof t)for(var n in t)this._on(n,t[n],e,!0);else for(var o=0,s=(t=F(t)).length;o<s;o++)this._on(t[o],e,i,!0);return this},addEventParent:function(t){return this._eventParents=this._eventParents||{},this._eventParents[h(t)]=t,this},removeEventParent:function(t){return this._eventParents&&delete this._eventParents[h(t)],this},_propagateEvent:function(t){for(var e in this._eventParents)this._eventParents[e].fire(t.type,l({layer:t.target,propagatedFrom:t.target},t),!0)}},it=(e.addEventListener=e.on,e.removeEventListener=e.clearAllEventListeners=e.off,e.addOneTimeEventListener=e.once,e.fireEvent=e.fire,e.hasEventListeners=e.listens,et.extend(e));function p(t,e,i){this.x=i?Math.round(t):t,this.y=i?Math.round(e):e}var nt=Math.trunc||function(t){return 0<t?Math.floor(t):Math.ceil(t)};function m(t,e,i){return t instanceof p?t:d(t)?new p(t[0],t[1]):null==t?t:"object"==typeof t&&"x"in t&&"y"in t?new p(t.x,t.y):new p(t,e,i)}function f(t,e){if(t)for(var i=e?[t,e]:t,n=0,o=i.length;n<o;n++)this.extend(i[n])}function _(t,e){return!t||t instanceof f?t:new f(t,e)}function s(t,e){if(t)for(var i=e?[t,e]:t,n=0,o=i.length;n<o;n++)this.extend(i[n])}function g(t,e){return t instanceof s?t:new s(t,e)}function v(t,e,i){if(isNaN(t)||isNaN(e))throw new Error("Invalid LatLng object: ("+t+", "+e+")");this.lat=+t,this.lng=+e,void 0!==i&&(this.alt=+i)}function w(t,e,i){return t instanceof v?t:d(t)&&"object"!=typeof t[0]?3===t.length?new v(t[0],t[1],t[2]):2===t.length?new v(t[0],t[1]):null:null==t?t:"object"==typeof t&&"lat"in t?new v(t.lat,"lng"in t?t.lng:t.lon,t.alt):void 0===e?null:new v(t,e,i)}p.prototype={clone:function(){return new p(this.x,this.y)},add:function(t){return this.clone()._add(m(t))},_add:function(t){return this.x+=t.x,this.y+=t.y,this},subtract:function(t){return this.clone()._subtract(m(t))},_subtract:function(t){return this.x-=t.x,this.y-=t.y,this},divideBy:function(t){return this.clone()._divideBy(t)},_divideBy:function(t){return this.x/=t,this.y/=t,this},multiplyBy:function(t){return this.clone()._multiplyBy(t)},_multiplyBy:function(t){return this.x*=t,this.y*=t,this},scaleBy:function(t){return new p(this.x*t.x,this.y*t.y)},unscaleBy:function(t){return new p(this.x/t.x,this.y/t.y)},round:function(){return this.clone()._round()},_round:function(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this},floor:function(){return this.clone()._floor()},_floor:function(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this},ceil:function(){return this.clone()._ceil()},_ceil:function(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this},trunc:function(){return this.clone()._trunc()},_trunc:function(){return this.x=nt(this.x),this.y=nt(this.y),this},distanceTo:function(t){var e=(t=m(t)).x-this.x,t=t.y-this.y;return Math.sqrt(e*e+t*t)},equals:function(t){return(t=m(t)).x===this.x&&t.y===this.y},contains:function(t){return t=m(t),Math.abs(t.x)<=Math.abs(this.x)&&Math.abs(t.y)<=Math.abs(this.y)},toString:function(){return"Point("+i(this.x)+", "+i(this.y)+")"}},f.prototype={extend:function(t){var e,i;if(t){if(t instanceof p||"number"==typeof t[0]||"x"in t)e=i=m(t);else if(e=(t=_(t)).min,i=t.max,!e||!i)return this;this.min||this.max?(this.min.x=Math.min(e.x,this.min.x),this.max.x=Math.max(i.x,this.max.x),this.min.y=Math.min(e.y,this.min.y),this.max.y=Math.max(i.y,this.max.y)):(this.min=e.clone(),this.max=i.clone())}return this},getCenter:function(t){return m((this.min.x+this.max.x)/2,(this.min.y+this.max.y)/2,t)},getBottomLeft:function(){return m(this.min.x,this.max.y)},getTopRight:function(){return m(this.max.x,this.min.y)},getTopLeft:function(){return this.min},getBottomRight:function(){return this.max},getSize:function(){return this.max.subtract(this.min)},contains:function(t){var e,i;return(t=("number"==typeof t[0]||t instanceof p?m:_)(t))instanceof f?(e=t.min,i=t.max):e=i=t,e.x>=this.min.x&&i.x<=this.max.x&&e.y>=this.min.y&&i.y<=this.max.y},intersects:function(t){t=_(t);var e=this.min,i=this.max,n=t.min,t=t.max,o=t.x>=e.x&&n.x<=i.x,t=t.y>=e.y&&n.y<=i.y;return o&&t},overlaps:function(t){t=_(t);var e=this.min,i=this.max,n=t.min,t=t.max,o=t.x>e.x&&n.x<i.x,t=t.y>e.y&&n.y<i.y;return o&&t},isValid:function(){return!(!this.min||!this.max)},pad:function(t){var e=this.min,i=this.max,n=Math.abs(e.x-i.x)*t,t=Math.abs(e.y-i.y)*t;return _(m(e.x-n,e.y-t),m(i.x+n,i.y+t))},equals:function(t){return!!t&&(t=_(t),this.min.equals(t.getTopLeft())&&this.max.equals(t.getBottomRight()))}},s.prototype={extend:function(t){var e,i,n=this._southWest,o=this._northEast;if(t instanceof v)i=e=t;else{if(!(t instanceof s))return t?this.extend(w(t)||g(t)):this;if(e=t._southWest,i=t._northEast,!e||!i)return this}return n||o?(n.lat=Math.min(e.lat,n.lat),n.lng=Math.min(e.lng,n.lng),o.lat=Math.max(i.lat,o.lat),o.lng=Math.max(i.lng,o.lng)):(this._southWest=new v(e.lat,e.lng),this._northEast=new v(i.lat,i.lng)),this},pad:function(t){var e=this._southWest,i=this._northEast,n=Math.abs(e.lat-i.lat)*t,t=Math.abs(e.lng-i.lng)*t;return new s(new v(e.lat-n,e.lng-t),new v(i.lat+n,i.lng+t))},getCenter:function(){return new v((this._southWest.lat+this._northEast.lat)/2,(this._southWest.lng+this._northEast.lng)/2)},getSouthWest:function(){return this._southWest},getNorthEast:function(){return this._northEast},getNorthWest:function(){return new v(this.getNorth(),this.getWest())},getSouthEast:function(){return new v(this.getSouth(),this.getEast())},getWest:function(){return this._southWest.lng},getSouth:function(){return this._southWest.lat},getEast:function(){return this._northEast.lng},getNorth:function(){return this._northEast.lat},contains:function(t){t=("number"==typeof t[0]||t instanceof v||"lat"in t?w:g)(t);var e,i,n=this._southWest,o=this._northEast;return t instanceof s?(e=t.getSouthWest(),i=t.getNorthEast()):e=i=t,e.lat>=n.lat&&i.lat<=o.lat&&e.lng>=n.lng&&i.lng<=o.lng},intersects:function(t){t=g(t);var e=this._southWest,i=this._northEast,n=t.getSouthWest(),t=t.getNorthEast(),o=t.lat>=e.lat&&n.lat<=i.lat,t=t.lng>=e.lng&&n.lng<=i.lng;return o&&t},overlaps:function(t){t=g(t);var e=this._southWest,i=this._northEast,n=t.getSouthWest(),t=t.getNorthEast(),o=t.lat>e.lat&&n.lat<i.lat,t=t.lng>e.lng&&n.lng<i.lng;return o&&t},toBBoxString:function(){return[this.getWest(),this.getSouth(),this.getEast(),this.getNorth()].join(",")},equals:function(t,e){return!!t&&(t=g(t),this._southWest.equals(t.getSouthWest(),e)&&this._northEast.equals(t.getNorthEast(),e))},isValid:function(){return!(!this._southWest||!this._northEast)}};var ot={latLngToPoint:function(t,e){t=this.projection.project(t),e=this.scale(e);return this.transformation._transform(t,e)},pointToLatLng:function(t,e){e=this.scale(e),t=this.transformation.untransform(t,e);return this.projection.unproject(t)},project:function(t){return this.projection.project(t)},unproject:function(t){return this.projection.unproject(t)},scale:function(t){return 256*Math.pow(2,t)},zoom:function(t){return Math.log(t/256)/Math.LN2},getProjectedBounds:function(t){var e;return this.infinite?null:(e=this.projection.bounds,t=this.scale(t),new f(this.transformation.transform(e.min,t),this.transformation.transform(e.max,t)))},infinite:!(v.prototype={equals:function(t,e){return!!t&&(t=w(t),Math.max(Math.abs(this.lat-t.lat),Math.abs(this.lng-t.lng))<=(void 0===e?1e-9:e))},toString:function(t){return"LatLng("+i(this.lat,t)+", "+i(this.lng,t)+")"},distanceTo:function(t){return st.distance(this,w(t))},wrap:function(){return st.wrapLatLng(this)},toBounds:function(t){var t=180*t/40075017,e=t/Math.cos(Math.PI/180*this.lat);return g([this.lat-t,this.lng-e],[this.lat+t,this.lng+e])},clone:function(){return new v(this.lat,this.lng,this.alt)}}),wrapLatLng:function(t){var e=this.wrapLng?H(t.lng,this.wrapLng,!0):t.lng;return new v(this.wrapLat?H(t.lat,this.wrapLat,!0):t.lat,e,t.alt)},wrapLatLngBounds:function(t){var e=t.getCenter(),i=this.wrapLatLng(e),n=e.lat-i.lat,e=e.lng-i.lng;return 0==n&&0==e?t:(i=t.getSouthWest(),t=t.getNorthEast(),new s(new v(i.lat-n,i.lng-e),new v(t.lat-n,t.lng-e)))}},st=l({},ot,{wrapLng:[-180,180],R:6371e3,distance:function(t,e){var i=Math.PI/180,n=t.lat*i,o=e.lat*i,s=Math.sin((e.lat-t.lat)*i/2),e=Math.sin((e.lng-t.lng)*i/2),t=s*s+Math.cos(n)*Math.cos(o)*e*e,i=2*Math.atan2(Math.sqrt(t),Math.sqrt(1-t));return this.R*i}}),rt=6378137,rt={R:rt,MAX_LATITUDE:85.0511287798,project:function(t){var e=Math.PI/180,i=this.MAX_LATITUDE,i=Math.max(Math.min(i,t.lat),-i),i=Math.sin(i*e);return new p(this.R*t.lng*e,this.R*Math.log((1+i)/(1-i))/2)},unproject:function(t){var e=180/Math.PI;return new v((2*Math.atan(Math.exp(t.y/this.R))-Math.PI/2)*e,t.x*e/this.R)},bounds:new f([-(rt=rt*Math.PI),-rt],[rt,rt])};function at(t,e,i,n){d(t)?(this._a=t[0],this._b=t[1],this._c=t[2],this._d=t[3]):(this._a=t,this._b=e,this._c=i,this._d=n)}function ht(t,e,i,n){return new at(t,e,i,n)}at.prototype={transform:function(t,e){return this._transform(t.clone(),e)},_transform:function(t,e){return t.x=(e=e||1)*(this._a*t.x+this._b),t.y=e*(this._c*t.y+this._d),t},untransform:function(t,e){return new p((t.x/(e=e||1)-this._b)/this._a,(t.y/e-this._d)/this._c)}};var lt=l({},st,{code:"EPSG:3857",projection:rt,transformation:ht(lt=.5/(Math.PI*rt.R),.5,-lt,.5)}),ut=l({},lt,{code:"EPSG:900913"});function ct(t){return document.createElementNS("http://www.w3.org/2000/svg",t)}function dt(t,e){for(var i,n,o,s,r="",a=0,h=t.length;a<h;a++){for(i=0,n=(o=t[a]).length;i<n;i++)r+=(i?"L":"M")+(s=o[i]).x+" "+s.y;r+=e?b.svg?"z":"x":""}return r||"M0 0"}var _t=document.documentElement.style,pt="ActiveXObject"in window,mt=pt&&!document.addEventListener,n="msLaunchUri"in navigator&&!("documentMode"in document),ft=y("webkit"),gt=y("android"),vt=y("android 2")||y("android 3"),yt=parseInt(/WebKit\/([0-9]+)|$/.exec(navigator.userAgent)[1],10),yt=gt&&y("Google")&&yt<537&&!("AudioNode"in window),xt=!!window.opera,wt=!n&&y("chrome"),bt=y("gecko")&&!ft&&!xt&&!pt,Pt=!wt&&y("safari"),Lt=y("phantom"),o="OTransition"in _t,Tt=0===navigator.platform.indexOf("Win"),Mt=pt&&"transition"in _t,zt="WebKitCSSMatrix"in window&&"m11"in new window.WebKitCSSMatrix&&!vt,_t="MozPerspective"in _t,Ct=!window.L_DISABLE_3D&&(Mt||zt||_t)&&!o&&!Lt,Zt="undefined"!=typeof orientation||y("mobile"),St=Zt&&ft,Et=Zt&&zt,kt=!window.PointerEvent&&window.MSPointerEvent,Ot=!(!window.PointerEvent&&!kt),At="ontouchstart"in window||!!window.TouchEvent,Bt=!window.L_NO_TOUCH&&(At||Ot),It=Zt&&xt,Rt=Zt&&bt,Nt=1<(window.devicePixelRatio||window.screen.deviceXDPI/window.screen.logicalXDPI),Dt=function(){var t=!1;try{var e=Object.defineProperty({},"passive",{get:function(){t=!0}});window.addEventListener("testPassiveEventSupport",u,e),window.removeEventListener("testPassiveEventSupport",u,e)}catch(t){}return t}(),jt=!!document.createElement("canvas").getContext,Ht=!(!document.createElementNS||!ct("svg").createSVGRect),Wt=!!Ht&&((Wt=document.createElement("div")).innerHTML="<svg/>","http://www.w3.org/2000/svg"===(Wt.firstChild&&Wt.firstChild.namespaceURI));function y(t){return 0<=navigator.userAgent.toLowerCase().indexOf(t)}var b={ie:pt,ielt9:mt,edge:n,webkit:ft,android:gt,android23:vt,androidStock:yt,opera:xt,chrome:wt,gecko:bt,safari:Pt,phantom:Lt,opera12:o,win:Tt,ie3d:Mt,webkit3d:zt,gecko3d:_t,any3d:Ct,mobile:Zt,mobileWebkit:St,mobileWebkit3d:Et,msPointer:kt,pointer:Ot,touch:Bt,touchNative:At,mobileOpera:It,mobileGecko:Rt,retina:Nt,passiveEvents:Dt,canvas:jt,svg:Ht,vml:!Ht&&function(){try{var t=document.createElement("div"),e=(t.innerHTML='<v:shape adj="1"/>',t.firstChild);return e.style.behavior="url(#default#VML)",e&&"object"==typeof e.adj}catch(t){return!1}}(),inlineSvg:Wt,mac:0===navigator.platform.indexOf("Mac"),linux:0===navigator.platform.indexOf("Linux")},Ft=b.msPointer?"MSPointerDown":"pointerdown",Ut=b.msPointer?"MSPointerMove":"pointermove",Vt=b.msPointer?"MSPointerUp":"pointerup",qt=b.msPointer?"MSPointerCancel":"pointercancel",Gt={touchstart:Ft,touchmove:Ut,touchend:Vt,touchcancel:qt},Kt={touchstart:function(t,e){e.MSPOINTER_TYPE_TOUCH&&e.pointerType===e.MSPOINTER_TYPE_TOUCH&&O(e);ee(t,e)},touchmove:ee,touchend:ee,touchcancel:ee},Yt={},Xt=!1;function Jt(t,e,i){return"touchstart"!==e||Xt||(document.addEventListener(Ft,$t,!0),document.addEventListener(Ut,Qt,!0),document.addEventListener(Vt,te,!0),document.addEventListener(qt,te,!0),Xt=!0),Kt[e]?(i=Kt[e].bind(this,i),t.addEventListener(Gt[e],i,!1),i):(console.warn("wrong event specified:",e),u)}function $t(t){Yt[t.pointerId]=t}function Qt(t){Yt[t.pointerId]&&(Yt[t.pointerId]=t)}function te(t){delete Yt[t.pointerId]}function ee(t,e){if(e.pointerType!==(e.MSPOINTER_TYPE_MOUSE||"mouse")){for(var i in e.touches=[],Yt)e.touches.push(Yt[i]);e.changedTouches=[e],t(e)}}var ie=200;function ne(t,i){t.addEventListener("dblclick",i);var n,o=0;function e(t){var e;1!==t.detail?n=t.detail:"mouse"===t.pointerType||t.sourceCapabilities&&!t.sourceCapabilities.firesTouchEvents||((e=Ne(t)).some(function(t){return t instanceof HTMLLabelElement&&t.attributes.for})&&!e.some(function(t){return t instanceof HTMLInputElement||t instanceof HTMLSelectElement})||((e=Date.now())-o<=ie?2===++n&&i(function(t){var e,i,n={};for(i in t)e=t[i],n[i]=e&&e.bind?e.bind(t):e;return(t=n).type="dblclick",n.detail=2,n.isTrusted=!1,n._simulated=!0,n}(t)):n=1,o=e))}return t.addEventListener("click",e),{dblclick:i,simDblclick:e}}var oe,se,re,ae,he,le,ue=we(["transform","webkitTransform","OTransform","MozTransform","msTransform"]),ce=we(["webkitTransition","transition","OTransition","MozTransition","msTransition"]),de="webkitTransition"===ce||"OTransition"===ce?ce+"End":"transitionend";function _e(t){return"string"==typeof t?document.getElementById(t):t}function pe(t,e){var i=t.style[e]||t.currentStyle&&t.currentStyle[e];return"auto"===(i=i&&"auto"!==i||!document.defaultView?i:(t=document.defaultView.getComputedStyle(t,null))?t[e]:null)?null:i}function P(t,e,i){t=document.createElement(t);return t.className=e||"",i&&i.appendChild(t),t}function T(t){var e=t.parentNode;e&&e.removeChild(t)}function me(t){for(;t.firstChild;)t.removeChild(t.firstChild)}function fe(t){var e=t.parentNode;e&&e.lastChild!==t&&e.appendChild(t)}function ge(t){var e=t.parentNode;e&&e.firstChild!==t&&e.insertBefore(t,e.firstChild)}function ve(t,e){return void 0!==t.classList?t.classList.contains(e):0<(t=xe(t)).length&&new RegExp("(^|\\s)"+e+"(\\s|$)").test(t)}function M(t,e){var i;if(void 0!==t.classList)for(var n=F(e),o=0,s=n.length;o<s;o++)t.classList.add(n[o]);else ve(t,e)||ye(t,((i=xe(t))?i+" ":"")+e)}function z(t,e){void 0!==t.classList?t.classList.remove(e):ye(t,W((" "+xe(t)+" ").replace(" "+e+" "," ")))}function ye(t,e){void 0===t.className.baseVal?t.className=e:t.className.baseVal=e}function xe(t){return void 0===(t=t.correspondingElement?t.correspondingElement:t).className.baseVal?t.className:t.className.baseVal}function C(t,e){if("opacity"in t.style)t.style.opacity=e;else if("filter"in t.style){var i=!1,n="DXImageTransform.Microsoft.Alpha";try{i=t.filters.item(n)}catch(t){if(1===e)return}e=Math.round(100*e),i?(i.Enabled=100!==e,i.Opacity=e):t.style.filter+=" progid:"+n+"(opacity="+e+")"}}function we(t){for(var e=document.documentElement.style,i=0;i<t.length;i++)if(t[i]in e)return t[i];return!1}function be(t,e,i){e=e||new p(0,0);t.style[ue]=(b.ie3d?"translate("+e.x+"px,"+e.y+"px)":"translate3d("+e.x+"px,"+e.y+"px,0)")+(i?" scale("+i+")":"")}function Z(t,e){t._leaflet_pos=e,b.any3d?be(t,e):(t.style.left=e.x+"px",t.style.top=e.y+"px")}function Pe(t){return t._leaflet_pos||new p(0,0)}function Le(){S(window,"dragstart",O)}function Te(){k(window,"dragstart",O)}function Me(t){for(;-1===t.tabIndex;)t=t.parentNode;t.style&&(ze(),le=(he=t).style.outlineStyle,t.style.outlineStyle="none",S(window,"keydown",ze))}function ze(){he&&(he.style.outlineStyle=le,le=he=void 0,k(window,"keydown",ze))}function Ce(t){for(;!((t=t.parentNode).offsetWidth&&t.offsetHeight||t===document.body););return t}function Ze(t){var e=t.getBoundingClientRect();return{x:e.width/t.offsetWidth||1,y:e.height/t.offsetHeight||1,boundingClientRect:e}}ae="onselectstart"in document?(re=function(){S(window,"selectstart",O)},function(){k(window,"selectstart",O)}):(se=we(["userSelect","WebkitUserSelect","OUserSelect","MozUserSelect","msUserSelect"]),re=function(){var t;se&&(t=document.documentElement.style,oe=t[se],t[se]="none")},function(){se&&(document.documentElement.style[se]=oe,oe=void 0)});pt={__proto__:null,TRANSFORM:ue,TRANSITION:ce,TRANSITION_END:de,get:_e,getStyle:pe,create:P,remove:T,empty:me,toFront:fe,toBack:ge,hasClass:ve,addClass:M,removeClass:z,setClass:ye,getClass:xe,setOpacity:C,testProp:we,setTransform:be,setPosition:Z,getPosition:Pe,get disableTextSelection(){return re},get enableTextSelection(){return ae},disableImageDrag:Le,enableImageDrag:Te,preventOutline:Me,restoreOutline:ze,getSizedParentNode:Ce,getScale:Ze};function S(t,e,i,n){if(e&&"object"==typeof e)for(var o in e)ke(t,o,e[o],i);else for(var s=0,r=(e=F(e)).length;s<r;s++)ke(t,e[s],i,n);return this}var E="_leaflet_events";function k(t,e,i,n){if(1===arguments.length)Se(t),delete t[E];else if(e&&"object"==typeof e)for(var o in e)Oe(t,o,e[o],i);else if(e=F(e),2===arguments.length)Se(t,function(t){return-1!==G(e,t)});else for(var s=0,r=e.length;s<r;s++)Oe(t,e[s],i,n);return this}function Se(t,e){for(var i in t[E]){var n=i.split(/\d/)[0];e&&!e(n)||Oe(t,n,null,null,i)}}var Ee={mouseenter:"mouseover",mouseleave:"mouseout",wheel:!("onwheel"in window)&&"mousewheel"};function ke(e,t,i,n){var o,s,r=t+h(i)+(n?"_"+h(n):"");e[E]&&e[E][r]||(s=o=function(t){return i.call(n||e,t||window.event)},!b.touchNative&&b.pointer&&0===t.indexOf("touch")?o=Jt(e,t,o):b.touch&&"dblclick"===t?o=ne(e,o):"addEventListener"in e?"touchstart"===t||"touchmove"===t||"wheel"===t||"mousewheel"===t?e.addEventListener(Ee[t]||t,o,!!b.passiveEvents&&{passive:!1}):"mouseenter"===t||"mouseleave"===t?e.addEventListener(Ee[t],o=function(t){t=t||window.event,We(e,t)&&s(t)},!1):e.addEventListener(t,s,!1):e.attachEvent("on"+t,o),e[E]=e[E]||{},e[E][r]=o)}function Oe(t,e,i,n,o){o=o||e+h(i)+(n?"_"+h(n):"");var s,r,i=t[E]&&t[E][o];i&&(!b.touchNative&&b.pointer&&0===e.indexOf("touch")?(n=t,r=i,Gt[s=e]?n.removeEventListener(Gt[s],r,!1):console.warn("wrong event specified:",s)):b.touch&&"dblclick"===e?(n=i,(r=t).removeEventListener("dblclick",n.dblclick),r.removeEventListener("click",n.simDblclick)):"removeEventListener"in t?t.removeEventListener(Ee[e]||e,i,!1):t.detachEvent("on"+e,i),t[E][o]=null)}function Ae(t){return t.stopPropagation?t.stopPropagation():t.originalEvent?t.originalEvent._stopped=!0:t.cancelBubble=!0,this}function Be(t){return ke(t,"wheel",Ae),this}function Ie(t){return S(t,"mousedown touchstart dblclick contextmenu",Ae),t._leaflet_disable_click=!0,this}function O(t){return t.preventDefault?t.preventDefault():t.returnValue=!1,this}function Re(t){return O(t),Ae(t),this}function Ne(t){if(t.composedPath)return t.composedPath();for(var e=[],i=t.target;i;)e.push(i),i=i.parentNode;return e}function De(t,e){var i,n;return e?(n=(i=Ze(e)).boundingClientRect,new p((t.clientX-n.left)/i.x-e.clientLeft,(t.clientY-n.top)/i.y-e.clientTop)):new p(t.clientX,t.clientY)}var je=b.linux&&b.chrome?window.devicePixelRatio:b.mac?3*window.devicePixelRatio:0<window.devicePixelRatio?2*window.devicePixelRatio:1;function He(t){return b.edge?t.wheelDeltaY/2:t.deltaY&&0===t.deltaMode?-t.deltaY/je:t.deltaY&&1===t.deltaMode?20*-t.deltaY:t.deltaY&&2===t.deltaMode?60*-t.deltaY:t.deltaX||t.deltaZ?0:t.wheelDelta?(t.wheelDeltaY||t.wheelDelta)/2:t.detail&&Math.abs(t.detail)<32765?20*-t.detail:t.detail?t.detail/-32765*60:0}function We(t,e){var i=e.relatedTarget;if(!i)return!0;try{for(;i&&i!==t;)i=i.parentNode}catch(t){return!1}return i!==t}var mt={__proto__:null,on:S,off:k,stopPropagation:Ae,disableScrollPropagation:Be,disableClickPropagation:Ie,preventDefault:O,stop:Re,getPropagationPath:Ne,getMousePosition:De,getWheelDelta:He,isExternalTarget:We,addListener:S,removeListener:k},Fe=it.extend({run:function(t,e,i,n){this.stop(),this._el=t,this._inProgress=!0,this._duration=i||.25,this._easeOutPower=1/Math.max(n||.5,.2),this._startPos=Pe(t),this._offset=e.subtract(this._startPos),this._startTime=+new Date,this.fire("start"),this._animate()},stop:function(){this._inProgress&&(this._step(!0),this._complete())},_animate:function(){this._animId=x(this._animate,this),this._step()},_step:function(t){var e=+new Date-this._startTime,i=1e3*this._duration;e<i?this._runFrame(this._easeOut(e/i),t):(this._runFrame(1),this._complete())},_runFrame:function(t,e){t=this._startPos.add(this._offset.multiplyBy(t));e&&t._round(),Z(this._el,t),this.fire("step")},_complete:function(){r(this._animId),this._inProgress=!1,this.fire("end")},_easeOut:function(t){return 1-Math.pow(1-t,this._easeOutPower)}}),A=it.extend({options:{crs:lt,center:void 0,zoom:void 0,minZoom:void 0,maxZoom:void 0,layers:[],maxBounds:void 0,renderer:void 0,zoomAnimation:!0,zoomAnimationThreshold:4,fadeAnimation:!0,markerZoomAnimation:!0,transform3DLimit:8388608,zoomSnap:1,zoomDelta:1,trackResize:!0},initialize:function(t,e){e=c(this,e),this._handlers=[],this._layers={},this._zoomBoundLayers={},this._sizeChanged=!0,this._initContainer(t),this._initLayout(),this._onResize=a(this._onResize,this),this._initEvents(),e.maxBounds&&this.setMaxBounds(e.maxBounds),void 0!==e.zoom&&(this._zoom=this._limitZoom(e.zoom)),e.center&&void 0!==e.zoom&&this.setView(w(e.center),e.zoom,{reset:!0}),this.callInitHooks(),this._zoomAnimated=ce&&b.any3d&&!b.mobileOpera&&this.options.zoomAnimation,this._zoomAnimated&&(this._createAnimProxy(),S(this._proxy,de,this._catchTransitionEnd,this)),this._addLayers(this.options.layers)},setView:function(t,e,i){if((e=void 0===e?this._zoom:this._limitZoom(e),t=this._limitCenter(w(t),e,this.options.maxBounds),i=i||{},this._stop(),this._loaded&&!i.reset&&!0!==i)&&(void 0!==i.animate&&(i.zoom=l({animate:i.animate},i.zoom),i.pan=l({animate:i.animate,duration:i.duration},i.pan)),this._zoom!==e?this._tryAnimatedZoom&&this._tryAnimatedZoom(t,e,i.zoom):this._tryAnimatedPan(t,i.pan)))return clearTimeout(this._sizeTimer),this;return this._resetView(t,e,i.pan&&i.pan.noMoveStart),this},setZoom:function(t,e){return this._loaded?this.setView(this.getCenter(),t,{zoom:e}):(this._zoom=t,this)},zoomIn:function(t,e){return t=t||(b.any3d?this.options.zoomDelta:1),this.setZoom(this._zoom+t,e)},zoomOut:function(t,e){return t=t||(b.any3d?this.options.zoomDelta:1),this.setZoom(this._zoom-t,e)},setZoomAround:function(t,e,i){var n=this.getZoomScale(e),o=this.getSize().divideBy(2),t=(t instanceof p?t:this.latLngToContainerPoint(t)).subtract(o).multiplyBy(1-1/n),n=this.containerPointToLatLng(o.add(t));return this.setView(n,e,{zoom:i})},_getBoundsCenterZoom:function(t,e){e=e||{},t=t.getBounds?t.getBounds():g(t);var i=m(e.paddingTopLeft||e.padding||[0,0]),n=m(e.paddingBottomRight||e.padding||[0,0]),o=this.getBoundsZoom(t,!1,i.add(n));return(o="number"==typeof e.maxZoom?Math.min(e.maxZoom,o):o)===1/0?{center:t.getCenter(),zoom:o}:(e=n.subtract(i).divideBy(2),n=this.project(t.getSouthWest(),o),i=this.project(t.getNorthEast(),o),{center:this.unproject(n.add(i).divideBy(2).add(e),o),zoom:o})},fitBounds:function(t,e){if((t=g(t)).isValid())return t=this._getBoundsCenterZoom(t,e),this.setView(t.center,t.zoom,e);throw new Error("Bounds are not valid.")},fitWorld:function(t){return this.fitBounds([[-90,-180],[90,180]],t)},panTo:function(t,e){return this.setView(t,this._zoom,{pan:e})},panBy:function(t,e){var i;return e=e||{},(t=m(t).round()).x||t.y?(!0===e.animate||this.getSize().contains(t)?(this._panAnim||(this._panAnim=new Fe,this._panAnim.on({step:this._onPanTransitionStep,end:this._onPanTransitionEnd},this)),e.noMoveStart||this.fire("movestart"),!1!==e.animate?(M(this._mapPane,"leaflet-pan-anim"),i=this._getMapPanePos().subtract(t).round(),this._panAnim.run(this._mapPane,i,e.duration||.25,e.easeLinearity)):(this._rawPanBy(t),this.fire("move").fire("moveend"))):this._resetView(this.unproject(this.project(this.getCenter()).add(t)),this.getZoom()),this):this.fire("moveend")},flyTo:function(n,o,t){if(!1===(t=t||{}).animate||!b.any3d)return this.setView(n,o,t);this._stop();var s=this.project(this.getCenter()),r=this.project(n),e=this.getSize(),a=this._zoom,h=(n=w(n),o=void 0===o?a:o,Math.max(e.x,e.y)),i=h*this.getZoomScale(a,o),l=r.distanceTo(s)||1,u=1.42,c=u*u;function d(t){t=(i*i-h*h+(t?-1:1)*c*c*l*l)/(2*(t?i:h)*c*l),t=Math.sqrt(t*t+1)-t;return t<1e-9?-18:Math.log(t)}function _(t){return(Math.exp(t)-Math.exp(-t))/2}function p(t){return(Math.exp(t)+Math.exp(-t))/2}var m=d(0);function f(t){return h*(p(m)*(_(t=m+u*t)/p(t))-_(m))/c}var g=Date.now(),v=(d(1)-m)/u,y=t.duration?1e3*t.duration:1e3*v*.8;return this._moveStart(!0,t.noMoveStart),function t(){var e=(Date.now()-g)/y,i=(1-Math.pow(1-e,1.5))*v;e<=1?(this._flyToFrame=x(t,this),this._move(this.unproject(s.add(r.subtract(s).multiplyBy(f(i)/l)),a),this.getScaleZoom(h/(e=i,h*(p(m)/p(m+u*e))),a),{flyTo:!0})):this._move(n,o)._moveEnd(!0)}.call(this),this},flyToBounds:function(t,e){t=this._getBoundsCenterZoom(t,e);return this.flyTo(t.center,t.zoom,e)},setMaxBounds:function(t){return t=g(t),this.listens("moveend",this._panInsideMaxBounds)&&this.off("moveend",this._panInsideMaxBounds),t.isValid()?(this.options.maxBounds=t,this._loaded&&this._panInsideMaxBounds(),this.on("moveend",this._panInsideMaxBounds)):(this.options.maxBounds=null,this)},setMinZoom:function(t){var e=this.options.minZoom;return this.options.minZoom=t,this._loaded&&e!==t&&(this.fire("zoomlevelschange"),this.getZoom()<this.options.minZoom)?this.setZoom(t):this},setMaxZoom:function(t){var e=this.options.maxZoom;return this.options.maxZoom=t,this._loaded&&e!==t&&(this.fire("zoomlevelschange"),this.getZoom()>this.options.maxZoom)?this.setZoom(t):this},panInsideBounds:function(t,e){this._enforcingBounds=!0;var i=this.getCenter(),t=this._limitCenter(i,this._zoom,g(t));return i.equals(t)||this.panTo(t,e),this._enforcingBounds=!1,this},panInside:function(t,e){var i=m((e=e||{}).paddingTopLeft||e.padding||[0,0]),n=m(e.paddingBottomRight||e.padding||[0,0]),o=this.project(this.getCenter()),t=this.project(t),s=this.getPixelBounds(),i=_([s.min.add(i),s.max.subtract(n)]),s=i.getSize();return i.contains(t)||(this._enforcingBounds=!0,n=t.subtract(i.getCenter()),i=i.extend(t).getSize().subtract(s),o.x+=n.x<0?-i.x:i.x,o.y+=n.y<0?-i.y:i.y,this.panTo(this.unproject(o),e),this._enforcingBounds=!1),this},invalidateSize:function(t){if(!this._loaded)return this;t=l({animate:!1,pan:!0},!0===t?{animate:!0}:t);var e=this.getSize(),i=(this._sizeChanged=!0,this._lastCenter=null,this.getSize()),n=e.divideBy(2).round(),o=i.divideBy(2).round(),n=n.subtract(o);return n.x||n.y?(t.animate&&t.pan?this.panBy(n):(t.pan&&this._rawPanBy(n),this.fire("move"),t.debounceMoveend?(clearTimeout(this._sizeTimer),this._sizeTimer=setTimeout(a(this.fire,this,"moveend"),200)):this.fire("moveend")),this.fire("resize",{oldSize:e,newSize:i})):this},stop:function(){return this.setZoom(this._limitZoom(this._zoom)),this.options.zoomSnap||this.fire("viewreset"),this._stop()},locate:function(t){var e,i;return t=this._locateOptions=l({timeout:1e4,watch:!1},t),"geolocation"in navigator?(e=a(this._handleGeolocationResponse,this),i=a(this._handleGeolocationError,this),t.watch?this._locationWatchId=navigator.geolocation.watchPosition(e,i,t):navigator.geolocation.getCurrentPosition(e,i,t)):this._handleGeolocationError({code:0,message:"Geolocation not supported."}),this},stopLocate:function(){return navigator.geolocation&&navigator.geolocation.clearWatch&&navigator.geolocation.clearWatch(this._locationWatchId),this._locateOptions&&(this._locateOptions.setView=!1),this},_handleGeolocationError:function(t){var e;this._container._leaflet_id&&(e=t.code,t=t.message||(1===e?"permission denied":2===e?"position unavailable":"timeout"),this._locateOptions.setView&&!this._loaded&&this.fitWorld(),this.fire("locationerror",{code:e,message:"Geolocation error: "+t+"."}))},_handleGeolocationResponse:function(t){if(this._container._leaflet_id){var e,i,n=new v(t.coords.latitude,t.coords.longitude),o=n.toBounds(2*t.coords.accuracy),s=this._locateOptions,r=(s.setView&&(e=this.getBoundsZoom(o),this.setView(n,s.maxZoom?Math.min(e,s.maxZoom):e)),{latlng:n,bounds:o,timestamp:t.timestamp});for(i in t.coords)"number"==typeof t.coords[i]&&(r[i]=t.coords[i]);this.fire("locationfound",r)}},addHandler:function(t,e){return e&&(e=this[t]=new e(this),this._handlers.push(e),this.options[t]&&e.enable()),this},remove:function(){if(this._initEvents(!0),this.options.maxBounds&&this.off("moveend",this._panInsideMaxBounds),this._containerId!==this._container._leaflet_id)throw new Error("Map container is being reused by another instance");try{delete this._container._leaflet_id,delete this._containerId}catch(t){this._container._leaflet_id=void 0,this._containerId=void 0}for(var t in void 0!==this._locationWatchId&&this.stopLocate(),this._stop(),T(this._mapPane),this._clearControlPos&&this._clearControlPos(),this._resizeRequest&&(r(this._resizeRequest),this._resizeRequest=null),this._clearHandlers(),this._loaded&&this.fire("unload"),this._layers)this._layers[t].remove();for(t in this._panes)T(this._panes[t]);return this._layers=[],this._panes=[],delete this._mapPane,delete this._renderer,this},createPane:function(t,e){e=P("div","leaflet-pane"+(t?" leaflet-"+t.replace("Pane","")+"-pane":""),e||this._mapPane);return t&&(this._panes[t]=e),e},getCenter:function(){return this._checkIfLoaded(),this._lastCenter&&!this._moved()?this._lastCenter.clone():this.layerPointToLatLng(this._getCenterLayerPoint())},getZoom:function(){return this._zoom},getBounds:function(){var t=this.getPixelBounds();return new s(this.unproject(t.getBottomLeft()),this.unproject(t.getTopRight()))},getMinZoom:function(){return void 0===this.options.minZoom?this._layersMinZoom||0:this.options.minZoom},getMaxZoom:function(){return void 0===this.options.maxZoom?void 0===this._layersMaxZoom?1/0:this._layersMaxZoom:this.options.maxZoom},getBoundsZoom:function(t,e,i){t=g(t),i=m(i||[0,0]);var n=this.getZoom()||0,o=this.getMinZoom(),s=this.getMaxZoom(),r=t.getNorthWest(),t=t.getSouthEast(),i=this.getSize().subtract(i),t=_(this.project(t,n),this.project(r,n)).getSize(),r=b.any3d?this.options.zoomSnap:1,a=i.x/t.x,i=i.y/t.y,t=e?Math.max(a,i):Math.min(a,i),n=this.getScaleZoom(t,n);return r&&(n=Math.round(n/(r/100))*(r/100),n=e?Math.ceil(n/r)*r:Math.floor(n/r)*r),Math.max(o,Math.min(s,n))},getSize:function(){return this._size&&!this._sizeChanged||(this._size=new p(this._container.clientWidth||0,this._container.clientHeight||0),this._sizeChanged=!1),this._size.clone()},getPixelBounds:function(t,e){t=this._getTopLeftPoint(t,e);return new f(t,t.add(this.getSize()))},getPixelOrigin:function(){return this._checkIfLoaded(),this._pixelOrigin},getPixelWorldBounds:function(t){return this.options.crs.getProjectedBounds(void 0===t?this.getZoom():t)},getPane:function(t){return"string"==typeof t?this._panes[t]:t},getPanes:function(){return this._panes},getContainer:function(){return this._container},getZoomScale:function(t,e){var i=this.options.crs;return e=void 0===e?this._zoom:e,i.scale(t)/i.scale(e)},getScaleZoom:function(t,e){var i=this.options.crs,t=(e=void 0===e?this._zoom:e,i.zoom(t*i.scale(e)));return isNaN(t)?1/0:t},project:function(t,e){return e=void 0===e?this._zoom:e,this.options.crs.latLngToPoint(w(t),e)},unproject:function(t,e){return e=void 0===e?this._zoom:e,this.options.crs.pointToLatLng(m(t),e)},layerPointToLatLng:function(t){t=m(t).add(this.getPixelOrigin());return this.unproject(t)},latLngToLayerPoint:function(t){return this.project(w(t))._round()._subtract(this.getPixelOrigin())},wrapLatLng:function(t){return this.options.crs.wrapLatLng(w(t))},wrapLatLngBounds:function(t){return this.options.crs.wrapLatLngBounds(g(t))},distance:function(t,e){return this.options.crs.distance(w(t),w(e))},containerPointToLayerPoint:function(t){return m(t).subtract(this._getMapPanePos())},layerPointToContainerPoint:function(t){return m(t).add(this._getMapPanePos())},containerPointToLatLng:function(t){t=this.containerPointToLayerPoint(m(t));return this.layerPointToLatLng(t)},latLngToContainerPoint:function(t){return this.layerPointToContainerPoint(this.latLngToLayerPoint(w(t)))},mouseEventToContainerPoint:function(t){return De(t,this._container)},mouseEventToLayerPoint:function(t){return this.containerPointToLayerPoint(this.mouseEventToContainerPoint(t))},mouseEventToLatLng:function(t){return this.layerPointToLatLng(this.mouseEventToLayerPoint(t))},_initContainer:function(t){t=this._container=_e(t);if(!t)throw new Error("Map container not found.");if(t._leaflet_id)throw new Error("Map container is already initialized.");S(t,"scroll",this._onScroll,this),this._containerId=h(t)},_initLayout:function(){var t=this._container,e=(this._fadeAnimated=this.options.fadeAnimation&&b.any3d,M(t,"leaflet-container"+(b.touch?" leaflet-touch":"")+(b.retina?" leaflet-retina":"")+(b.ielt9?" leaflet-oldie":"")+(b.safari?" leaflet-safari":"")+(this._fadeAnimated?" leaflet-fade-anim":"")),pe(t,"position"));"absolute"!==e&&"relative"!==e&&"fixed"!==e&&"sticky"!==e&&(t.style.position="relative"),this._initPanes(),this._initControlPos&&this._initControlPos()},_initPanes:function(){var t=this._panes={};this._paneRenderers={},this._mapPane=this.createPane("mapPane",this._container),Z(this._mapPane,new p(0,0)),this.createPane("tilePane"),this.createPane("overlayPane"),this.createPane("shadowPane"),this.createPane("markerPane"),this.createPane("tooltipPane"),this.createPane("popupPane"),this.options.markerZoomAnimation||(M(t.markerPane,"leaflet-zoom-hide"),M(t.shadowPane,"leaflet-zoom-hide"))},_resetView:function(t,e,i){Z(this._mapPane,new p(0,0));var n=!this._loaded,o=(this._loaded=!0,e=this._limitZoom(e),this.fire("viewprereset"),this._zoom!==e);this._moveStart(o,i)._move(t,e)._moveEnd(o),this.fire("viewreset"),n&&this.fire("load")},_moveStart:function(t,e){return t&&this.fire("zoomstart"),e||this.fire("movestart"),this},_move:function(t,e,i,n){void 0===e&&(e=this._zoom);var o=this._zoom!==e;return this._zoom=e,this._lastCenter=t,this._pixelOrigin=this._getNewPixelOrigin(t),n?i&&i.pinch&&this.fire("zoom",i):((o||i&&i.pinch)&&this.fire("zoom",i),this.fire("move",i)),this},_moveEnd:function(t){return t&&this.fire("zoomend"),this.fire("moveend")},_stop:function(){return r(this._flyToFrame),this._panAnim&&this._panAnim.stop(),this},_rawPanBy:function(t){Z(this._mapPane,this._getMapPanePos().subtract(t))},_getZoomSpan:function(){return this.getMaxZoom()-this.getMinZoom()},_panInsideMaxBounds:function(){this._enforcingBounds||this.panInsideBounds(this.options.maxBounds)},_checkIfLoaded:function(){if(!this._loaded)throw new Error("Set map center and zoom first.")},_initEvents:function(t){this._targets={};var e=t?k:S;e((this._targets[h(this._container)]=this)._container,"click dblclick mousedown mouseup mouseover mouseout mousemove contextmenu keypress keydown keyup",this._handleDOMEvent,this),this.options.trackResize&&e(window,"resize",this._onResize,this),b.any3d&&this.options.transform3DLimit&&(t?this.off:this.on).call(this,"moveend",this._onMoveEnd)},_onResize:function(){r(this._resizeRequest),this._resizeRequest=x(function(){this.invalidateSize({debounceMoveend:!0})},this)},_onScroll:function(){this._container.scrollTop=0,this._container.scrollLeft=0},_onMoveEnd:function(){var t=this._getMapPanePos();Math.max(Math.abs(t.x),Math.abs(t.y))>=this.options.transform3DLimit&&this._resetView(this.getCenter(),this.getZoom())},_findEventTargets:function(t,e){for(var i,n=[],o="mouseout"===e||"mouseover"===e,s=t.target||t.srcElement,r=!1;s;){if((i=this._targets[h(s)])&&("click"===e||"preclick"===e)&&this._draggableMoved(i)){r=!0;break}if(i&&i.listens(e,!0)){if(o&&!We(s,t))break;if(n.push(i),o)break}if(s===this._container)break;s=s.parentNode}return n=n.length||r||o||!this.listens(e,!0)?n:[this]},_isClickDisabled:function(t){for(;t&&t!==this._container;){if(t._leaflet_disable_click)return!0;t=t.parentNode}},_handleDOMEvent:function(t){var e,i=t.target||t.srcElement;!this._loaded||i._leaflet_disable_events||"click"===t.type&&this._isClickDisabled(i)||("mousedown"===(e=t.type)&&Me(i),this._fireDOMEvent(t,e))},_mouseEvents:["click","dblclick","mouseover","mouseout","contextmenu"],_fireDOMEvent:function(t,e,i){"click"===t.type&&((a=l({},t)).type="preclick",this._fireDOMEvent(a,a.type,i));var n=this._findEventTargets(t,e);if(i){for(var o=[],s=0;s<i.length;s++)i[s].listens(e,!0)&&o.push(i[s]);n=o.concat(n)}if(n.length){"contextmenu"===e&&O(t);var r,a=n[0],h={originalEvent:t};for("keypress"!==t.type&&"keydown"!==t.type&&"keyup"!==t.type&&(r=a.getLatLng&&(!a._radius||a._radius<=10),h.containerPoint=r?this.latLngToContainerPoint(a.getLatLng()):this.mouseEventToContainerPoint(t),h.layerPoint=this.containerPointToLayerPoint(h.containerPoint),h.latlng=r?a.getLatLng():this.layerPointToLatLng(h.layerPoint)),s=0;s<n.length;s++)if(n[s].fire(e,h,!0),h.originalEvent._stopped||!1===n[s].options.bubblingMouseEvents&&-1!==G(this._mouseEvents,e))return}},_draggableMoved:function(t){return(t=t.dragging&&t.dragging.enabled()?t:this).dragging&&t.dragging.moved()||this.boxZoom&&this.boxZoom.moved()},_clearHandlers:function(){for(var t=0,e=this._handlers.length;t<e;t++)this._handlers[t].disable()},whenReady:function(t,e){return this._loaded?t.call(e||this,{target:this}):this.on("load",t,e),this},_getMapPanePos:function(){return Pe(this._mapPane)||new p(0,0)},_moved:function(){var t=this._getMapPanePos();return t&&!t.equals([0,0])},_getTopLeftPoint:function(t,e){return(t&&void 0!==e?this._getNewPixelOrigin(t,e):this.getPixelOrigin()).subtract(this._getMapPanePos())},_getNewPixelOrigin:function(t,e){var i=this.getSize()._divideBy(2);return this.project(t,e)._subtract(i)._add(this._getMapPanePos())._round()},_latLngToNewLayerPoint:function(t,e,i){i=this._getNewPixelOrigin(i,e);return this.project(t,e)._subtract(i)},_latLngBoundsToNewLayerBounds:function(t,e,i){i=this._getNewPixelOrigin(i,e);return _([this.project(t.getSouthWest(),e)._subtract(i),this.project(t.getNorthWest(),e)._subtract(i),this.project(t.getSouthEast(),e)._subtract(i),this.project(t.getNorthEast(),e)._subtract(i)])},_getCenterLayerPoint:function(){return this.containerPointToLayerPoint(this.getSize()._divideBy(2))},_getCenterOffset:function(t){return this.latLngToLayerPoint(t).subtract(this._getCenterLayerPoint())},_limitCenter:function(t,e,i){var n,o;return!i||(n=this.project(t,e),o=this.getSize().divideBy(2),o=new f(n.subtract(o),n.add(o)),o=this._getBoundsOffset(o,i,e),Math.abs(o.x)<=1&&Math.abs(o.y)<=1)?t:this.unproject(n.add(o),e)},_limitOffset:function(t,e){var i;return e?(i=new f((i=this.getPixelBounds()).min.add(t),i.max.add(t)),t.add(this._getBoundsOffset(i,e))):t},_getBoundsOffset:function(t,e,i){e=_(this.project(e.getNorthEast(),i),this.project(e.getSouthWest(),i)),i=e.min.subtract(t.min),e=e.max.subtract(t.max);return new p(this._rebound(i.x,-e.x),this._rebound(i.y,-e.y))},_rebound:function(t,e){return 0<t+e?Math.round(t-e)/2:Math.max(0,Math.ceil(t))-Math.max(0,Math.floor(e))},_limitZoom:function(t){var e=this.getMinZoom(),i=this.getMaxZoom(),n=b.any3d?this.options.zoomSnap:1;return n&&(t=Math.round(t/n)*n),Math.max(e,Math.min(i,t))},_onPanTransitionStep:function(){this.fire("move")},_onPanTransitionEnd:function(){z(this._mapPane,"leaflet-pan-anim"),this.fire("moveend")},_tryAnimatedPan:function(t,e){t=this._getCenterOffset(t)._trunc();return!(!0!==(e&&e.animate)&&!this.getSize().contains(t))&&(this.panBy(t,e),!0)},_createAnimProxy:function(){var t=this._proxy=P("div","leaflet-proxy leaflet-zoom-animated");this._panes.mapPane.appendChild(t),this.on("zoomanim",function(t){var e=ue,i=this._proxy.style[e];be(this._proxy,this.project(t.center,t.zoom),this.getZoomScale(t.zoom,1)),i===this._proxy.style[e]&&this._animatingZoom&&this._onZoomTransitionEnd()},this),this.on("load moveend",this._animMoveEnd,this),this._on("unload",this._destroyAnimProxy,this)},_destroyAnimProxy:function(){T(this._proxy),this.off("load moveend",this._animMoveEnd,this),delete this._proxy},_animMoveEnd:function(){var t=this.getCenter(),e=this.getZoom();be(this._proxy,this.project(t,e),this.getZoomScale(e,1))},_catchTransitionEnd:function(t){this._animatingZoom&&0<=t.propertyName.indexOf("transform")&&this._onZoomTransitionEnd()},_nothingToAnimate:function(){return!this._container.getElementsByClassName("leaflet-zoom-animated").length},_tryAnimatedZoom:function(t,e,i){if(!this._animatingZoom){if(i=i||{},!this._zoomAnimated||!1===i.animate||this._nothingToAnimate()||Math.abs(e-this._zoom)>this.options.zoomAnimationThreshold)return!1;var n=this.getZoomScale(e),n=this._getCenterOffset(t)._divideBy(1-1/n);if(!0!==i.animate&&!this.getSize().contains(n))return!1;x(function(){this._moveStart(!0,i.noMoveStart||!1)._animateZoom(t,e,!0)},this)}return!0},_animateZoom:function(t,e,i,n){this._mapPane&&(i&&(this._animatingZoom=!0,this._animateToCenter=t,this._animateToZoom=e,M(this._mapPane,"leaflet-zoom-anim")),this.fire("zoomanim",{center:t,zoom:e,noUpdate:n}),this._tempFireZoomEvent||(this._tempFireZoomEvent=this._zoom!==this._animateToZoom),this._move(this._animateToCenter,this._animateToZoom,void 0,!0),setTimeout(a(this._onZoomTransitionEnd,this),250))},_onZoomTransitionEnd:function(){this._animatingZoom&&(this._mapPane&&z(this._mapPane,"leaflet-zoom-anim"),this._animatingZoom=!1,this._move(this._animateToCenter,this._animateToZoom,void 0,!0),this._tempFireZoomEvent&&this.fire("zoom"),delete this._tempFireZoomEvent,this.fire("move"),this._moveEnd(!0))}});function Ue(t){return new B(t)}var B=et.extend({options:{position:"topright"},initialize:function(t){c(this,t)},getPosition:function(){return this.options.position},setPosition:function(t){var e=this._map;return e&&e.removeControl(this),this.options.position=t,e&&e.addControl(this),this},getContainer:function(){return this._container},addTo:function(t){this.remove(),this._map=t;var e=this._container=this.onAdd(t),i=this.getPosition(),t=t._controlCorners[i];return M(e,"leaflet-control"),-1!==i.indexOf("bottom")?t.insertBefore(e,t.firstChild):t.appendChild(e),this._map.on("unload",this.remove,this),this},remove:function(){return this._map&&(T(this._container),this.onRemove&&this.onRemove(this._map),this._map.off("unload",this.remove,this),this._map=null),this},_refocusOnMap:function(t){this._map&&t&&0<t.screenX&&0<t.screenY&&this._map.getContainer().focus()}}),Ve=(A.include({addControl:function(t){return t.addTo(this),this},removeControl:function(t){return t.remove(),this},_initControlPos:function(){var i=this._controlCorners={},n="leaflet-",o=this._controlContainer=P("div",n+"control-container",this._container);function t(t,e){i[t+e]=P("div",n+t+" "+n+e,o)}t("top","left"),t("top","right"),t("bottom","left"),t("bottom","right")},_clearControlPos:function(){for(var t in this._controlCorners)T(this._controlCorners[t]);T(this._controlContainer),delete this._controlCorners,delete this._controlContainer}}),B.extend({options:{collapsed:!0,position:"topright",autoZIndex:!0,hideSingleBase:!1,sortLayers:!1,sortFunction:function(t,e,i,n){return i<n?-1:n<i?1:0}},initialize:function(t,e,i){for(var n in c(this,i),this._layerControlInputs=[],this._layers=[],this._lastZIndex=0,this._handlingClick=!1,this._preventClick=!1,t)this._addLayer(t[n],n);for(n in e)this._addLayer(e[n],n,!0)},onAdd:function(t){this._initLayout(),this._update(),(this._map=t).on("zoomend",this._checkDisabledLayers,this);for(var e=0;e<this._layers.length;e++)this._layers[e].layer.on("add remove",this._onLayerChange,this);return this._container},addTo:function(t){return B.prototype.addTo.call(this,t),this._expandIfNotCollapsed()},onRemove:function(){this._map.off("zoomend",this._checkDisabledLayers,this);for(var t=0;t<this._layers.length;t++)this._layers[t].layer.off("add remove",this._onLayerChange,this)},addBaseLayer:function(t,e){return this._addLayer(t,e),this._map?this._update():this},addOverlay:function(t,e){return this._addLayer(t,e,!0),this._map?this._update():this},removeLayer:function(t){t.off("add remove",this._onLayerChange,this);t=this._getLayer(h(t));return t&&this._layers.splice(this._layers.indexOf(t),1),this._map?this._update():this},expand:function(){M(this._container,"leaflet-control-layers-expanded"),this._section.style.height=null;var t=this._map.getSize().y-(this._container.offsetTop+50);return t<this._section.clientHeight?(M(this._section,"leaflet-control-layers-scrollbar"),this._section.style.height=t+"px"):z(this._section,"leaflet-control-layers-scrollbar"),this._checkDisabledLayers(),this},collapse:function(){return z(this._container,"leaflet-control-layers-expanded"),this},_initLayout:function(){var t="leaflet-control-layers",e=this._container=P("div",t),i=this.options.collapsed,n=(e.setAttribute("aria-haspopup",!0),Ie(e),Be(e),this._section=P("section",t+"-list")),o=(i&&(this._map.on("click",this.collapse,this),S(e,{mouseenter:this._expandSafely,mouseleave:this.collapse},this)),this._layersLink=P("a",t+"-toggle",e));o.href="#",o.title="Layers",o.setAttribute("role","button"),S(o,{keydown:function(t){13===t.keyCode&&this._expandSafely()},click:function(t){O(t),this._expandSafely()}},this),i||this.expand(),this._baseLayersList=P("div",t+"-base",n),this._separator=P("div",t+"-separator",n),this._overlaysList=P("div",t+"-overlays",n),e.appendChild(n)},_getLayer:function(t){for(var e=0;e<this._layers.length;e++)if(this._layers[e]&&h(this._layers[e].layer)===t)return this._layers[e]},_addLayer:function(t,e,i){this._map&&t.on("add remove",this._onLayerChange,this),this._layers.push({layer:t,name:e,overlay:i}),this.options.sortLayers&&this._layers.sort(a(function(t,e){return this.options.sortFunction(t.layer,e.layer,t.name,e.name)},this)),this.options.autoZIndex&&t.setZIndex&&(this._lastZIndex++,t.setZIndex(this._lastZIndex)),this._expandIfNotCollapsed()},_update:function(){if(this._container){me(this._baseLayersList),me(this._overlaysList),this._layerControlInputs=[];for(var t,e,i,n=0,o=0;o<this._layers.length;o++)i=this._layers[o],this._addItem(i),e=e||i.overlay,t=t||!i.overlay,n+=i.overlay?0:1;this.options.hideSingleBase&&(this._baseLayersList.style.display=(t=t&&1<n)?"":"none"),this._separator.style.display=e&&t?"":"none"}return this},_onLayerChange:function(t){this._handlingClick||this._update();var e=this._getLayer(h(t.target)),t=e.overlay?"add"===t.type?"overlayadd":"overlayremove":"add"===t.type?"baselayerchange":null;t&&this._map.fire(t,e)},_createRadioElement:function(t,e){t='<input type="radio" class="leaflet-control-layers-selector" name="'+t+'"'+(e?' checked="checked"':"")+"/>",e=document.createElement("div");return e.innerHTML=t,e.firstChild},_addItem:function(t){var e,i=document.createElement("label"),n=this._map.hasLayer(t.layer),n=(t.overlay?((e=document.createElement("input")).type="checkbox",e.className="leaflet-control-layers-selector",e.defaultChecked=n):e=this._createRadioElement("leaflet-base-layers_"+h(this),n),this._layerControlInputs.push(e),e.layerId=h(t.layer),S(e,"click",this._onInputClick,this),document.createElement("span")),o=(n.innerHTML=" "+t.name,document.createElement("span"));return i.appendChild(o),o.appendChild(e),o.appendChild(n),(t.overlay?this._overlaysList:this._baseLayersList).appendChild(i),this._checkDisabledLayers(),i},_onInputClick:function(){if(!this._preventClick){var t,e,i=this._layerControlInputs,n=[],o=[];this._handlingClick=!0;for(var s=i.length-1;0<=s;s--)t=i[s],e=this._getLayer(t.layerId).layer,t.checked?n.push(e):t.checked||o.push(e);for(s=0;s<o.length;s++)this._map.hasLayer(o[s])&&this._map.removeLayer(o[s]);for(s=0;s<n.length;s++)this._map.hasLayer(n[s])||this._map.addLayer(n[s]);this._handlingClick=!1,this._refocusOnMap()}},_checkDisabledLayers:function(){for(var t,e,i=this._layerControlInputs,n=this._map.getZoom(),o=i.length-1;0<=o;o--)t=i[o],e=this._getLayer(t.layerId).layer,t.disabled=void 0!==e.options.minZoom&&n<e.options.minZoom||void 0!==e.options.maxZoom&&n>e.options.maxZoom},_expandIfNotCollapsed:function(){return this._map&&!this.options.collapsed&&this.expand(),this},_expandSafely:function(){var t=this._section,e=(this._preventClick=!0,S(t,"click",O),this.expand(),this);setTimeout(function(){k(t,"click",O),e._preventClick=!1})}})),qe=B.extend({options:{position:"topleft",zoomInText:'<span aria-hidden="true">+</span>',zoomInTitle:"Zoom in",zoomOutText:'<span aria-hidden="true">&#x2212;</span>',zoomOutTitle:"Zoom out"},onAdd:function(t){var e="leaflet-control-zoom",i=P("div",e+" leaflet-bar"),n=this.options;return this._zoomInButton=this._createButton(n.zoomInText,n.zoomInTitle,e+"-in",i,this._zoomIn),this._zoomOutButton=this._createButton(n.zoomOutText,n.zoomOutTitle,e+"-out",i,this._zoomOut),this._updateDisabled(),t.on("zoomend zoomlevelschange",this._updateDisabled,this),i},onRemove:function(t){t.off("zoomend zoomlevelschange",this._updateDisabled,this)},disable:function(){return this._disabled=!0,this._updateDisabled(),this},enable:function(){return this._disabled=!1,this._updateDisabled(),this},_zoomIn:function(t){!this._disabled&&this._map._zoom<this._map.getMaxZoom()&&this._map.zoomIn(this._map.options.zoomDelta*(t.shiftKey?3:1))},_zoomOut:function(t){!this._disabled&&this._map._zoom>this._map.getMinZoom()&&this._map.zoomOut(this._map.options.zoomDelta*(t.shiftKey?3:1))},_createButton:function(t,e,i,n,o){i=P("a",i,n);return i.innerHTML=t,i.href="#",i.title=e,i.setAttribute("role","button"),i.setAttribute("aria-label",e),Ie(i),S(i,"click",Re),S(i,"click",o,this),S(i,"click",this._refocusOnMap,this),i},_updateDisabled:function(){var t=this._map,e="leaflet-disabled";z(this._zoomInButton,e),z(this._zoomOutButton,e),this._zoomInButton.setAttribute("aria-disabled","false"),this._zoomOutButton.setAttribute("aria-disabled","false"),!this._disabled&&t._zoom!==t.getMinZoom()||(M(this._zoomOutButton,e),this._zoomOutButton.setAttribute("aria-disabled","true")),!this._disabled&&t._zoom!==t.getMaxZoom()||(M(this._zoomInButton,e),this._zoomInButton.setAttribute("aria-disabled","true"))}}),Ge=(A.mergeOptions({zoomControl:!0}),A.addInitHook(function(){this.options.zoomControl&&(this.zoomControl=new qe,this.addControl(this.zoomControl))}),B.extend({options:{position:"bottomleft",maxWidth:100,metric:!0,imperial:!0},onAdd:function(t){var e="leaflet-control-scale",i=P("div",e),n=this.options;return this._addScales(n,e+"-line",i),t.on(n.updateWhenIdle?"moveend":"move",this._update,this),t.whenReady(this._update,this),i},onRemove:function(t){t.off(this.options.updateWhenIdle?"moveend":"move",this._update,this)},_addScales:function(t,e,i){t.metric&&(this._mScale=P("div",e,i)),t.imperial&&(this._iScale=P("div",e,i))},_update:function(){var t=this._map,e=t.getSize().y/2,t=t.distance(t.containerPointToLatLng([0,e]),t.containerPointToLatLng([this.options.maxWidth,e]));this._updateScales(t)},_updateScales:function(t){this.options.metric&&t&&this._updateMetric(t),this.options.imperial&&t&&this._updateImperial(t)},_updateMetric:function(t){var e=this._getRoundNum(t);this._updateScale(this._mScale,e<1e3?e+" m":e/1e3+" km",e/t)},_updateImperial:function(t){var e,i,t=3.2808399*t;5280<t?(i=this._getRoundNum(e=t/5280),this._updateScale(this._iScale,i+" mi",i/e)):(i=this._getRoundNum(t),this._updateScale(this._iScale,i+" ft",i/t))},_updateScale:function(t,e,i){t.style.width=Math.round(this.options.maxWidth*i)+"px",t.innerHTML=e},_getRoundNum:function(t){var e=Math.pow(10,(Math.floor(t)+"").length-1),t=t/e;return e*(t=10<=t?10:5<=t?5:3<=t?3:2<=t?2:1)}})),Ke=B.extend({options:{position:"bottomright",prefix:'<a href="https://leafletjs.com" title="A JavaScript library for interactive maps">'+(b.inlineSvg?'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="12" height="8" viewBox="0 0 12 8" class="leaflet-attribution-flag"><path fill="#4C7BE1" d="M0 0h12v4H0z"/><path fill="#FFD500" d="M0 4h12v3H0z"/><path fill="#E0BC00" d="M0 7h12v1H0z"/></svg> ':"")+"Leaflet</a>"},initialize:function(t){c(this,t),this._attributions={}},onAdd:function(t){for(var e in(t.attributionControl=this)._container=P("div","leaflet-control-attribution"),Ie(this._container),t._layers)t._layers[e].getAttribution&&this.addAttribution(t._layers[e].getAttribution());return this._update(),t.on("layeradd",this._addAttribution,this),this._container},onRemove:function(t){t.off("layeradd",this._addAttribution,this)},_addAttribution:function(t){t.layer.getAttribution&&(this.addAttribution(t.layer.getAttribution()),t.layer.once("remove",function(){this.removeAttribution(t.layer.getAttribution())},this))},setPrefix:function(t){return this.options.prefix=t,this._update(),this},addAttribution:function(t){return t&&(this._attributions[t]||(this._attributions[t]=0),this._attributions[t]++,this._update()),this},removeAttribution:function(t){return t&&this._attributions[t]&&(this._attributions[t]--,this._update()),this},_update:function(){if(this._map){var t,e=[];for(t in this._attributions)this._attributions[t]&&e.push(t);var i=[];this.options.prefix&&i.push(this.options.prefix),e.length&&i.push(e.join(", ")),this._container.innerHTML=i.join(' <span aria-hidden="true">|</span> ')}}}),n=(A.mergeOptions({attributionControl:!0}),A.addInitHook(function(){this.options.attributionControl&&(new Ke).addTo(this)}),B.Layers=Ve,B.Zoom=qe,B.Scale=Ge,B.Attribution=Ke,Ue.layers=function(t,e,i){return new Ve(t,e,i)},Ue.zoom=function(t){return new qe(t)},Ue.scale=function(t){return new Ge(t)},Ue.attribution=function(t){return new Ke(t)},et.extend({initialize:function(t){this._map=t},enable:function(){return this._enabled||(this._enabled=!0,this.addHooks()),this},disable:function(){return this._enabled&&(this._enabled=!1,this.removeHooks()),this},enabled:function(){return!!this._enabled}})),ft=(n.addTo=function(t,e){return t.addHandler(e,this),this},{Events:e}),Ye=b.touch?"touchstart mousedown":"mousedown",Xe=it.extend({options:{clickTolerance:3},initialize:function(t,e,i,n){c(this,n),this._element=t,this._dragStartTarget=e||t,this._preventOutline=i},enable:function(){this._enabled||(S(this._dragStartTarget,Ye,this._onDown,this),this._enabled=!0)},disable:function(){this._enabled&&(Xe._dragging===this&&this.finishDrag(!0),k(this._dragStartTarget,Ye,this._onDown,this),this._enabled=!1,this._moved=!1)},_onDown:function(t){var e,i;this._enabled&&(this._moved=!1,ve(this._element,"leaflet-zoom-anim")||(t.touches&&1!==t.touches.length?Xe._dragging===this&&this.finishDrag():Xe._dragging||t.shiftKey||1!==t.which&&1!==t.button&&!t.touches||((Xe._dragging=this)._preventOutline&&Me(this._element),Le(),re(),this._moving||(this.fire("down"),i=t.touches?t.touches[0]:t,e=Ce(this._element),this._startPoint=new p(i.clientX,i.clientY),this._startPos=Pe(this._element),this._parentScale=Ze(e),i="mousedown"===t.type,S(document,i?"mousemove":"touchmove",this._onMove,this),S(document,i?"mouseup":"touchend touchcancel",this._onUp,this)))))},_onMove:function(t){var e;this._enabled&&(t.touches&&1<t.touches.length?this._moved=!0:!(e=new p((e=t.touches&&1===t.touches.length?t.touches[0]:t).clientX,e.clientY)._subtract(this._startPoint)).x&&!e.y||Math.abs(e.x)+Math.abs(e.y)<this.options.clickTolerance||(e.x/=this._parentScale.x,e.y/=this._parentScale.y,O(t),this._moved||(this.fire("dragstart"),this._moved=!0,M(document.body,"leaflet-dragging"),this._lastTarget=t.target||t.srcElement,window.SVGElementInstance&&this._lastTarget instanceof window.SVGElementInstance&&(this._lastTarget=this._lastTarget.correspondingUseElement),M(this._lastTarget,"leaflet-drag-target")),this._newPos=this._startPos.add(e),this._moving=!0,this._lastEvent=t,this._updatePosition()))},_updatePosition:function(){var t={originalEvent:this._lastEvent};this.fire("predrag",t),Z(this._element,this._newPos),this.fire("drag",t)},_onUp:function(){this._enabled&&this.finishDrag()},finishDrag:function(t){z(document.body,"leaflet-dragging"),this._lastTarget&&(z(this._lastTarget,"leaflet-drag-target"),this._lastTarget=null),k(document,"mousemove touchmove",this._onMove,this),k(document,"mouseup touchend touchcancel",this._onUp,this),Te(),ae();var e=this._moved&&this._moving;this._moving=!1,Xe._dragging=!1,e&&this.fire("dragend",{noInertia:t,distance:this._newPos.distanceTo(this._startPos)})}});function Je(t,e,i){for(var n,o,s,r,a,h,l,u=[1,4,2,8],c=0,d=t.length;c<d;c++)t[c]._code=si(t[c],e);for(s=0;s<4;s++){for(h=u[s],n=[],c=0,o=(d=t.length)-1;c<d;o=c++)r=t[c],a=t[o],r._code&h?a._code&h||((l=oi(a,r,h,e,i))._code=si(l,e),n.push(l)):(a._code&h&&((l=oi(a,r,h,e,i))._code=si(l,e),n.push(l)),n.push(r));t=n}return t}function $e(t,e){var i,n,o,s,r,a,h;if(!t||0===t.length)throw new Error("latlngs not passed");I(t)||(console.warn("latlngs are not flat! Only the first ring will be used"),t=t[0]);for(var l=w([0,0]),u=g(t),c=(u.getNorthWest().distanceTo(u.getSouthWest())*u.getNorthEast().distanceTo(u.getNorthWest())<1700&&(l=Qe(t)),t.length),d=[],_=0;_<c;_++){var p=w(t[_]);d.push(e.project(w([p.lat-l.lat,p.lng-l.lng])))}for(_=r=a=h=0,i=c-1;_<c;i=_++)n=d[_],o=d[i],s=n.y*o.x-o.y*n.x,a+=(n.x+o.x)*s,h+=(n.y+o.y)*s,r+=3*s;u=0===r?d[0]:[a/r,h/r],u=e.unproject(m(u));return w([u.lat+l.lat,u.lng+l.lng])}function Qe(t){for(var e=0,i=0,n=0,o=0;o<t.length;o++){var s=w(t[o]);e+=s.lat,i+=s.lng,n++}return w([e/n,i/n])}var ti,gt={__proto__:null,clipPolygon:Je,polygonCenter:$e,centroid:Qe};function ei(t,e){if(e&&t.length){var i=t=function(t,e){for(var i=[t[0]],n=1,o=0,s=t.length;n<s;n++)(function(t,e){var i=e.x-t.x,e=e.y-t.y;return i*i+e*e})(t[n],t[o])>e&&(i.push(t[n]),o=n);o<s-1&&i.push(t[s-1]);return i}(t,e=e*e),n=i.length,o=new(typeof Uint8Array!=void 0+""?Uint8Array:Array)(n);o[0]=o[n-1]=1,function t(e,i,n,o,s){var r,a,h,l=0;for(a=o+1;a<=s-1;a++)h=ri(e[a],e[o],e[s],!0),l<h&&(r=a,l=h);n<l&&(i[r]=1,t(e,i,n,o,r),t(e,i,n,r,s))}(i,o,e,0,n-1);var s,r=[];for(s=0;s<n;s++)o[s]&&r.push(i[s]);return r}return t.slice()}function ii(t,e,i){return Math.sqrt(ri(t,e,i,!0))}function ni(t,e,i,n,o){var s,r,a,h=n?ti:si(t,i),l=si(e,i);for(ti=l;;){if(!(h|l))return[t,e];if(h&l)return!1;a=si(r=oi(t,e,s=h||l,i,o),i),s===h?(t=r,h=a):(e=r,l=a)}}function oi(t,e,i,n,o){var s,r,a=e.x-t.x,e=e.y-t.y,h=n.min,n=n.max;return 8&i?(s=t.x+a*(n.y-t.y)/e,r=n.y):4&i?(s=t.x+a*(h.y-t.y)/e,r=h.y):2&i?(s=n.x,r=t.y+e*(n.x-t.x)/a):1&i&&(s=h.x,r=t.y+e*(h.x-t.x)/a),new p(s,r,o)}function si(t,e){var i=0;return t.x<e.min.x?i|=1:t.x>e.max.x&&(i|=2),t.y<e.min.y?i|=4:t.y>e.max.y&&(i|=8),i}function ri(t,e,i,n){var o=e.x,e=e.y,s=i.x-o,r=i.y-e,a=s*s+r*r;return 0<a&&(1<(a=((t.x-o)*s+(t.y-e)*r)/a)?(o=i.x,e=i.y):0<a&&(o+=s*a,e+=r*a)),s=t.x-o,r=t.y-e,n?s*s+r*r:new p(o,e)}function I(t){return!d(t[0])||"object"!=typeof t[0][0]&&void 0!==t[0][0]}function ai(t){return console.warn("Deprecated use of _flat, please use L.LineUtil.isFlat instead."),I(t)}function hi(t,e){var i,n,o,s,r,a;if(!t||0===t.length)throw new Error("latlngs not passed");I(t)||(console.warn("latlngs are not flat! Only the first ring will be used"),t=t[0]);for(var h=w([0,0]),l=g(t),u=(l.getNorthWest().distanceTo(l.getSouthWest())*l.getNorthEast().distanceTo(l.getNorthWest())<1700&&(h=Qe(t)),t.length),c=[],d=0;d<u;d++){var _=w(t[d]);c.push(e.project(w([_.lat-h.lat,_.lng-h.lng])))}for(i=d=0;d<u-1;d++)i+=c[d].distanceTo(c[d+1])/2;if(0===i)a=c[0];else for(n=d=0;d<u-1;d++)if(o=c[d],s=c[d+1],i<(n+=r=o.distanceTo(s))){a=[s.x-(r=(n-i)/r)*(s.x-o.x),s.y-r*(s.y-o.y)];break}l=e.unproject(m(a));return w([l.lat+h.lat,l.lng+h.lng])}var vt={__proto__:null,simplify:ei,pointToSegmentDistance:ii,closestPointOnSegment:function(t,e,i){return ri(t,e,i)},clipSegment:ni,_getEdgeIntersection:oi,_getBitCode:si,_sqClosestPointOnSegment:ri,isFlat:I,_flat:ai,polylineCenter:hi},yt={project:function(t){return new p(t.lng,t.lat)},unproject:function(t){return new v(t.y,t.x)},bounds:new f([-180,-90],[180,90])},xt={R:6378137,R_MINOR:6356752.314245179,bounds:new f([-20037508.34279,-15496570.73972],[20037508.34279,18764656.23138]),project:function(t){var e=Math.PI/180,i=this.R,n=t.lat*e,o=this.R_MINOR/i,o=Math.sqrt(1-o*o),s=o*Math.sin(n),s=Math.tan(Math.PI/4-n/2)/Math.pow((1-s)/(1+s),o/2),n=-i*Math.log(Math.max(s,1e-10));return new p(t.lng*e*i,n)},unproject:function(t){for(var e,i=180/Math.PI,n=this.R,o=this.R_MINOR/n,s=Math.sqrt(1-o*o),r=Math.exp(-t.y/n),a=Math.PI/2-2*Math.atan(r),h=0,l=.1;h<15&&1e-7<Math.abs(l);h++)e=s*Math.sin(a),e=Math.pow((1-e)/(1+e),s/2),a+=l=Math.PI/2-2*Math.atan(r*e)-a;return new v(a*i,t.x*i/n)}},wt={__proto__:null,LonLat:yt,Mercator:xt,SphericalMercator:rt},Pt=l({},st,{code:"EPSG:3395",projection:xt,transformation:ht(bt=.5/(Math.PI*xt.R),.5,-bt,.5)}),li=l({},st,{code:"EPSG:4326",projection:yt,transformation:ht(1/180,1,-1/180,.5)}),Lt=l({},ot,{projection:yt,transformation:ht(1,0,-1,0),scale:function(t){return Math.pow(2,t)},zoom:function(t){return Math.log(t)/Math.LN2},distance:function(t,e){var i=e.lng-t.lng,e=e.lat-t.lat;return Math.sqrt(i*i+e*e)},infinite:!0}),o=(ot.Earth=st,ot.EPSG3395=Pt,ot.EPSG3857=lt,ot.EPSG900913=ut,ot.EPSG4326=li,ot.Simple=Lt,it.extend({options:{pane:"overlayPane",attribution:null,bubblingMouseEvents:!0},addTo:function(t){return t.addLayer(this),this},remove:function(){return this.removeFrom(this._map||this._mapToAdd)},removeFrom:function(t){return t&&t.removeLayer(this),this},getPane:function(t){return this._map.getPane(t?this.options[t]||t:this.options.pane)},addInteractiveTarget:function(t){return this._map._targets[h(t)]=this},removeInteractiveTarget:function(t){return delete this._map._targets[h(t)],this},getAttribution:function(){return this.options.attribution},_layerAdd:function(t){var e,i=t.target;i.hasLayer(this)&&(this._map=i,this._zoomAnimated=i._zoomAnimated,this.getEvents&&(e=this.getEvents(),i.on(e,this),this.once("remove",function(){i.off(e,this)},this)),this.onAdd(i),this.fire("add"),i.fire("layeradd",{layer:this}))}})),ui=(A.include({addLayer:function(t){var e;if(t._layerAdd)return e=h(t),this._layers[e]||((this._layers[e]=t)._mapToAdd=this,t.beforeAdd&&t.beforeAdd(this),this.whenReady(t._layerAdd,t)),this;throw new Error("The provided object is not a Layer.")},removeLayer:function(t){var e=h(t);return this._layers[e]&&(this._loaded&&t.onRemove(this),delete this._layers[e],this._loaded&&(this.fire("layerremove",{layer:t}),t.fire("remove")),t._map=t._mapToAdd=null),this},hasLayer:function(t){return h(t)in this._layers},eachLayer:function(t,e){for(var i in this._layers)t.call(e,this._layers[i]);return this},_addLayers:function(t){for(var e=0,i=(t=t?d(t)?t:[t]:[]).length;e<i;e++)this.addLayer(t[e])},_addZoomLimit:function(t){isNaN(t.options.maxZoom)&&isNaN(t.options.minZoom)||(this._zoomBoundLayers[h(t)]=t,this._updateZoomLevels())},_removeZoomLimit:function(t){t=h(t);this._zoomBoundLayers[t]&&(delete this._zoomBoundLayers[t],this._updateZoomLevels())},_updateZoomLevels:function(){var t,e=1/0,i=-1/0,n=this._getZoomSpan();for(t in this._zoomBoundLayers)var o=this._zoomBoundLayers[t].options,e=void 0===o.minZoom?e:Math.min(e,o.minZoom),i=void 0===o.maxZoom?i:Math.max(i,o.maxZoom);this._layersMaxZoom=i===-1/0?void 0:i,this._layersMinZoom=e===1/0?void 0:e,n!==this._getZoomSpan()&&this.fire("zoomlevelschange"),void 0===this.options.maxZoom&&this._layersMaxZoom&&this.getZoom()>this._layersMaxZoom&&this.setZoom(this._layersMaxZoom),void 0===this.options.minZoom&&this._layersMinZoom&&this.getZoom()<this._layersMinZoom&&this.setZoom(this._layersMinZoom)}}),o.extend({initialize:function(t,e){var i,n;if(c(this,e),this._layers={},t)for(i=0,n=t.length;i<n;i++)this.addLayer(t[i])},addLayer:function(t){var e=this.getLayerId(t);return this._layers[e]=t,this._map&&this._map.addLayer(t),this},removeLayer:function(t){t=t in this._layers?t:this.getLayerId(t);return this._map&&this._layers[t]&&this._map.removeLayer(this._layers[t]),delete this._layers[t],this},hasLayer:function(t){return("number"==typeof t?t:this.getLayerId(t))in this._layers},clearLayers:function(){return this.eachLayer(this.removeLayer,this)},invoke:function(t){var e,i,n=Array.prototype.slice.call(arguments,1);for(e in this._layers)(i=this._layers[e])[t]&&i[t].apply(i,n);return this},onAdd:function(t){this.eachLayer(t.addLayer,t)},onRemove:function(t){this.eachLayer(t.removeLayer,t)},eachLayer:function(t,e){for(var i in this._layers)t.call(e,this._layers[i]);return this},getLayer:function(t){return this._layers[t]},getLayers:function(){var t=[];return this.eachLayer(t.push,t),t},setZIndex:function(t){return this.invoke("setZIndex",t)},getLayerId:h})),ci=ui.extend({addLayer:function(t){return this.hasLayer(t)?this:(t.addEventParent(this),ui.prototype.addLayer.call(this,t),this.fire("layeradd",{layer:t}))},removeLayer:function(t){return this.hasLayer(t)?((t=t in this._layers?this._layers[t]:t).removeEventParent(this),ui.prototype.removeLayer.call(this,t),this.fire("layerremove",{layer:t})):this},setStyle:function(t){return this.invoke("setStyle",t)},bringToFront:function(){return this.invoke("bringToFront")},bringToBack:function(){return this.invoke("bringToBack")},getBounds:function(){var t,e=new s;for(t in this._layers){var i=this._layers[t];e.extend(i.getBounds?i.getBounds():i.getLatLng())}return e}}),di=et.extend({options:{popupAnchor:[0,0],tooltipAnchor:[0,0],crossOrigin:!1},initialize:function(t){c(this,t)},createIcon:function(t){return this._createIcon("icon",t)},createShadow:function(t){return this._createIcon("shadow",t)},_createIcon:function(t,e){var i=this._getIconUrl(t);if(i)return i=this._createImg(i,e&&"IMG"===e.tagName?e:null),this._setIconStyles(i,t),!this.options.crossOrigin&&""!==this.options.crossOrigin||(i.crossOrigin=!0===this.options.crossOrigin?"":this.options.crossOrigin),i;if("icon"===t)throw new Error("iconUrl not set in Icon options (see the docs).");return null},_setIconStyles:function(t,e){var i=this.options,n=i[e+"Size"],n=m(n="number"==typeof n?[n,n]:n),o=m("shadow"===e&&i.shadowAnchor||i.iconAnchor||n&&n.divideBy(2,!0));t.className="leaflet-marker-"+e+" "+(i.className||""),o&&(t.style.marginLeft=-o.x+"px",t.style.marginTop=-o.y+"px"),n&&(t.style.width=n.x+"px",t.style.height=n.y+"px")},_createImg:function(t,e){return(e=e||document.createElement("img")).src=t,e},_getIconUrl:function(t){return b.retina&&this.options[t+"RetinaUrl"]||this.options[t+"Url"]}});var _i=di.extend({options:{iconUrl:"marker-icon.png",iconRetinaUrl:"marker-icon-2x.png",shadowUrl:"marker-shadow.png",iconSize:[25,41],iconAnchor:[12,41],popupAnchor:[1,-34],tooltipAnchor:[16,-28],shadowSize:[41,41]},_getIconUrl:function(t){return"string"!=typeof _i.imagePath&&(_i.imagePath=this._detectIconPath()),(this.options.imagePath||_i.imagePath)+di.prototype._getIconUrl.call(this,t)},_stripUrl:function(t){function e(t,e,i){return(e=e.exec(t))&&e[i]}return(t=e(t,/^url\((['"])?(.+)\1\)$/,2))&&e(t,/^(.*)marker-icon\.png$/,1)},_detectIconPath:function(){var t=P("div","leaflet-default-icon-path",document.body),e=pe(t,"background-image")||pe(t,"backgroundImage");return document.body.removeChild(t),(e=this._stripUrl(e))?e:(t=document.querySelector('link[href$="leaflet.css"]'))?t.href.substring(0,t.href.length-"leaflet.css".length-1):""}}),pi=n.extend({initialize:function(t){this._marker=t},addHooks:function(){var t=this._marker._icon;this._draggable||(this._draggable=new Xe(t,t,!0)),this._draggable.on({dragstart:this._onDragStart,predrag:this._onPreDrag,drag:this._onDrag,dragend:this._onDragEnd},this).enable(),M(t,"leaflet-marker-draggable")},removeHooks:function(){this._draggable.off({dragstart:this._onDragStart,predrag:this._onPreDrag,drag:this._onDrag,dragend:this._onDragEnd},this).disable(),this._marker._icon&&z(this._marker._icon,"leaflet-marker-draggable")},moved:function(){return this._draggable&&this._draggable._moved},_adjustPan:function(t){var e=this._marker,i=e._map,n=this._marker.options.autoPanSpeed,o=this._marker.options.autoPanPadding,s=Pe(e._icon),r=i.getPixelBounds(),a=i.getPixelOrigin(),a=_(r.min._subtract(a).add(o),r.max._subtract(a).subtract(o));a.contains(s)||(o=m((Math.max(a.max.x,s.x)-a.max.x)/(r.max.x-a.max.x)-(Math.min(a.min.x,s.x)-a.min.x)/(r.min.x-a.min.x),(Math.max(a.max.y,s.y)-a.max.y)/(r.max.y-a.max.y)-(Math.min(a.min.y,s.y)-a.min.y)/(r.min.y-a.min.y)).multiplyBy(n),i.panBy(o,{animate:!1}),this._draggable._newPos._add(o),this._draggable._startPos._add(o),Z(e._icon,this._draggable._newPos),this._onDrag(t),this._panRequest=x(this._adjustPan.bind(this,t)))},_onDragStart:function(){this._oldLatLng=this._marker.getLatLng(),this._marker.closePopup&&this._marker.closePopup(),this._marker.fire("movestart").fire("dragstart")},_onPreDrag:function(t){this._marker.options.autoPan&&(r(this._panRequest),this._panRequest=x(this._adjustPan.bind(this,t)))},_onDrag:function(t){var e=this._marker,i=e._shadow,n=Pe(e._icon),o=e._map.layerPointToLatLng(n);i&&Z(i,n),e._latlng=o,t.latlng=o,t.oldLatLng=this._oldLatLng,e.fire("move",t).fire("drag",t)},_onDragEnd:function(t){r(this._panRequest),delete this._oldLatLng,this._marker.fire("moveend").fire("dragend",t)}}),mi=o.extend({options:{icon:new _i,interactive:!0,keyboard:!0,title:"",alt:"Marker",zIndexOffset:0,opacity:1,riseOnHover:!1,riseOffset:250,pane:"markerPane",shadowPane:"shadowPane",bubblingMouseEvents:!1,autoPanOnFocus:!0,draggable:!1,autoPan:!1,autoPanPadding:[50,50],autoPanSpeed:10},initialize:function(t,e){c(this,e),this._latlng=w(t)},onAdd:function(t){this._zoomAnimated=this._zoomAnimated&&t.options.markerZoomAnimation,this._zoomAnimated&&t.on("zoomanim",this._animateZoom,this),this._initIcon(),this.update()},onRemove:function(t){this.dragging&&this.dragging.enabled()&&(this.options.draggable=!0,this.dragging.removeHooks()),delete this.dragging,this._zoomAnimated&&t.off("zoomanim",this._animateZoom,this),this._removeIcon(),this._removeShadow()},getEvents:function(){return{zoom:this.update,viewreset:this.update}},getLatLng:function(){return this._latlng},setLatLng:function(t){var e=this._latlng;return this._latlng=w(t),this.update(),this.fire("move",{oldLatLng:e,latlng:this._latlng})},setZIndexOffset:function(t){return this.options.zIndexOffset=t,this.update()},getIcon:function(){return this.options.icon},setIcon:function(t){return this.options.icon=t,this._map&&(this._initIcon(),this.update()),this._popup&&this.bindPopup(this._popup,this._popup.options),this},getElement:function(){return this._icon},update:function(){var t;return this._icon&&this._map&&(t=this._map.latLngToLayerPoint(this._latlng).round(),this._setPos(t)),this},_initIcon:function(){var t=this.options,e="leaflet-zoom-"+(this._zoomAnimated?"animated":"hide"),i=t.icon.createIcon(this._icon),n=!1,i=(i!==this._icon&&(this._icon&&this._removeIcon(),n=!0,t.title&&(i.title=t.title),"IMG"===i.tagName&&(i.alt=t.alt||"")),M(i,e),t.keyboard&&(i.tabIndex="0",i.setAttribute("role","button")),this._icon=i,t.riseOnHover&&this.on({mouseover:this._bringToFront,mouseout:this._resetZIndex}),this.options.autoPanOnFocus&&S(i,"focus",this._panOnFocus,this),t.icon.createShadow(this._shadow)),o=!1;i!==this._shadow&&(this._removeShadow(),o=!0),i&&(M(i,e),i.alt=""),this._shadow=i,t.opacity<1&&this._updateOpacity(),n&&this.getPane().appendChild(this._icon),this._initInteraction(),i&&o&&this.getPane(t.shadowPane).appendChild(this._shadow)},_removeIcon:function(){this.options.riseOnHover&&this.off({mouseover:this._bringToFront,mouseout:this._resetZIndex}),this.options.autoPanOnFocus&&k(this._icon,"focus",this._panOnFocus,this),T(this._icon),this.removeInteractiveTarget(this._icon),this._icon=null},_removeShadow:function(){this._shadow&&T(this._shadow),this._shadow=null},_setPos:function(t){this._icon&&Z(this._icon,t),this._shadow&&Z(this._shadow,t),this._zIndex=t.y+this.options.zIndexOffset,this._resetZIndex()},_updateZIndex:function(t){this._icon&&(this._icon.style.zIndex=this._zIndex+t)},_animateZoom:function(t){t=this._map._latLngToNewLayerPoint(this._latlng,t.zoom,t.center).round();this._setPos(t)},_initInteraction:function(){var t;this.options.interactive&&(M(this._icon,"leaflet-interactive"),this.addInteractiveTarget(this._icon),pi&&(t=this.options.draggable,this.dragging&&(t=this.dragging.enabled(),this.dragging.disable()),this.dragging=new pi(this),t&&this.dragging.enable()))},setOpacity:function(t){return this.options.opacity=t,this._map&&this._updateOpacity(),this},_updateOpacity:function(){var t=this.options.opacity;this._icon&&C(this._icon,t),this._shadow&&C(this._shadow,t)},_bringToFront:function(){this._updateZIndex(this.options.riseOffset)},_resetZIndex:function(){this._updateZIndex(0)},_panOnFocus:function(){var t,e,i=this._map;i&&(t=(e=this.options.icon.options).iconSize?m(e.iconSize):m(0,0),e=e.iconAnchor?m(e.iconAnchor):m(0,0),i.panInside(this._latlng,{paddingTopLeft:e,paddingBottomRight:t.subtract(e)}))},_getPopupAnchor:function(){return this.options.icon.options.popupAnchor},_getTooltipAnchor:function(){return this.options.icon.options.tooltipAnchor}});var fi=o.extend({options:{stroke:!0,color:"#3388ff",weight:3,opacity:1,lineCap:"round",lineJoin:"round",dashArray:null,dashOffset:null,fill:!1,fillColor:null,fillOpacity:.2,fillRule:"evenodd",interactive:!0,bubblingMouseEvents:!0},beforeAdd:function(t){this._renderer=t.getRenderer(this)},onAdd:function(){this._renderer._initPath(this),this._reset(),this._renderer._addPath(this)},onRemove:function(){this._renderer._removePath(this)},redraw:function(){return this._map&&this._renderer._updatePath(this),this},setStyle:function(t){return c(this,t),this._renderer&&(this._renderer._updateStyle(this),this.options.stroke&&t&&Object.prototype.hasOwnProperty.call(t,"weight")&&this._updateBounds()),this},bringToFront:function(){return this._renderer&&this._renderer._bringToFront(this),this},bringToBack:function(){return this._renderer&&this._renderer._bringToBack(this),this},getElement:function(){return this._path},_reset:function(){this._project(),this._update()},_clickTolerance:function(){return(this.options.stroke?this.options.weight/2:0)+(this._renderer.options.tolerance||0)}}),gi=fi.extend({options:{fill:!0,radius:10},initialize:function(t,e){c(this,e),this._latlng=w(t),this._radius=this.options.radius},setLatLng:function(t){var e=this._latlng;return this._latlng=w(t),this.redraw(),this.fire("move",{oldLatLng:e,latlng:this._latlng})},getLatLng:function(){return this._latlng},setRadius:function(t){return this.options.radius=this._radius=t,this.redraw()},getRadius:function(){return this._radius},setStyle:function(t){var e=t&&t.radius||this._radius;return fi.prototype.setStyle.call(this,t),this.setRadius(e),this},_project:function(){this._point=this._map.latLngToLayerPoint(this._latlng),this._updateBounds()},_updateBounds:function(){var t=this._radius,e=this._radiusY||t,i=this._clickTolerance(),t=[t+i,e+i];this._pxBounds=new f(this._point.subtract(t),this._point.add(t))},_update:function(){this._map&&this._updatePath()},_updatePath:function(){this._renderer._updateCircle(this)},_empty:function(){return this._radius&&!this._renderer._bounds.intersects(this._pxBounds)},_containsPoint:function(t){return t.distanceTo(this._point)<=this._radius+this._clickTolerance()}});var vi=gi.extend({initialize:function(t,e,i){if(c(this,e="number"==typeof e?l({},i,{radius:e}):e),this._latlng=w(t),isNaN(this.options.radius))throw new Error("Circle radius cannot be NaN");this._mRadius=this.options.radius},setRadius:function(t){return this._mRadius=t,this.redraw()},getRadius:function(){return this._mRadius},getBounds:function(){var t=[this._radius,this._radiusY||this._radius];return new s(this._map.layerPointToLatLng(this._point.subtract(t)),this._map.layerPointToLatLng(this._point.add(t)))},setStyle:fi.prototype.setStyle,_project:function(){var t,e,i,n,o,s=this._latlng.lng,r=this._latlng.lat,a=this._map,h=a.options.crs;h.distance===st.distance?(n=Math.PI/180,o=this._mRadius/st.R/n,t=a.project([r+o,s]),e=a.project([r-o,s]),e=t.add(e).divideBy(2),i=a.unproject(e).lat,n=Math.acos((Math.cos(o*n)-Math.sin(r*n)*Math.sin(i*n))/(Math.cos(r*n)*Math.cos(i*n)))/n,!isNaN(n)&&0!==n||(n=o/Math.cos(Math.PI/180*r)),this._point=e.subtract(a.getPixelOrigin()),this._radius=isNaN(n)?0:e.x-a.project([i,s-n]).x,this._radiusY=e.y-t.y):(o=h.unproject(h.project(this._latlng).subtract([this._mRadius,0])),this._point=a.latLngToLayerPoint(this._latlng),this._radius=this._point.x-a.latLngToLayerPoint(o).x),this._updateBounds()}});var yi=fi.extend({options:{smoothFactor:1,noClip:!1},initialize:function(t,e){c(this,e),this._setLatLngs(t)},getLatLngs:function(){return this._latlngs},setLatLngs:function(t){return this._setLatLngs(t),this.redraw()},isEmpty:function(){return!this._latlngs.length},closestLayerPoint:function(t){for(var e=1/0,i=null,n=ri,o=0,s=this._parts.length;o<s;o++)for(var r=this._parts[o],a=1,h=r.length;a<h;a++){var l,u,c=n(t,l=r[a-1],u=r[a],!0);c<e&&(e=c,i=n(t,l,u))}return i&&(i.distance=Math.sqrt(e)),i},getCenter:function(){if(this._map)return hi(this._defaultShape(),this._map.options.crs);throw new Error("Must add layer to map before using getCenter()")},getBounds:function(){return this._bounds},addLatLng:function(t,e){return e=e||this._defaultShape(),t=w(t),e.push(t),this._bounds.extend(t),this.redraw()},_setLatLngs:function(t){this._bounds=new s,this._latlngs=this._convertLatLngs(t)},_defaultShape:function(){return I(this._latlngs)?this._latlngs:this._latlngs[0]},_convertLatLngs:function(t){for(var e=[],i=I(t),n=0,o=t.length;n<o;n++)i?(e[n]=w(t[n]),this._bounds.extend(e[n])):e[n]=this._convertLatLngs(t[n]);return e},_project:function(){var t=new f;this._rings=[],this._projectLatlngs(this._latlngs,this._rings,t),this._bounds.isValid()&&t.isValid()&&(this._rawPxBounds=t,this._updateBounds())},_updateBounds:function(){var t=this._clickTolerance(),t=new p(t,t);this._rawPxBounds&&(this._pxBounds=new f([this._rawPxBounds.min.subtract(t),this._rawPxBounds.max.add(t)]))},_projectLatlngs:function(t,e,i){var n,o,s=t[0]instanceof v,r=t.length;if(s){for(o=[],n=0;n<r;n++)o[n]=this._map.latLngToLayerPoint(t[n]),i.extend(o[n]);e.push(o)}else for(n=0;n<r;n++)this._projectLatlngs(t[n],e,i)},_clipPoints:function(){var t=this._renderer._bounds;if(this._parts=[],this._pxBounds&&this._pxBounds.intersects(t))if(this.options.noClip)this._parts=this._rings;else for(var e,i,n,o,s=this._parts,r=0,a=0,h=this._rings.length;r<h;r++)for(e=0,i=(o=this._rings[r]).length;e<i-1;e++)(n=ni(o[e],o[e+1],t,e,!0))&&(s[a]=s[a]||[],s[a].push(n[0]),n[1]===o[e+1]&&e!==i-2||(s[a].push(n[1]),a++))},_simplifyPoints:function(){for(var t=this._parts,e=this.options.smoothFactor,i=0,n=t.length;i<n;i++)t[i]=ei(t[i],e)},_update:function(){this._map&&(this._clipPoints(),this._simplifyPoints(),this._updatePath())},_updatePath:function(){this._renderer._updatePoly(this)},_containsPoint:function(t,e){var i,n,o,s,r,a,h=this._clickTolerance();if(this._pxBounds&&this._pxBounds.contains(t))for(i=0,s=this._parts.length;i<s;i++)for(n=0,o=(r=(a=this._parts[i]).length)-1;n<r;o=n++)if((e||0!==n)&&ii(t,a[o],a[n])<=h)return!0;return!1}});yi._flat=ai;var xi=yi.extend({options:{fill:!0},isEmpty:function(){return!this._latlngs.length||!this._latlngs[0].length},getCenter:function(){if(this._map)return $e(this._defaultShape(),this._map.options.crs);throw new Error("Must add layer to map before using getCenter()")},_convertLatLngs:function(t){var t=yi.prototype._convertLatLngs.call(this,t),e=t.length;return 2<=e&&t[0]instanceof v&&t[0].equals(t[e-1])&&t.pop(),t},_setLatLngs:function(t){yi.prototype._setLatLngs.call(this,t),I(this._latlngs)&&(this._latlngs=[this._latlngs])},_defaultShape:function(){return(I(this._latlngs[0])?this._latlngs:this._latlngs[0])[0]},_clipPoints:function(){var t=this._renderer._bounds,e=this.options.weight,e=new p(e,e),t=new f(t.min.subtract(e),t.max.add(e));if(this._parts=[],this._pxBounds&&this._pxBounds.intersects(t))if(this.options.noClip)this._parts=this._rings;else for(var i,n=0,o=this._rings.length;n<o;n++)(i=Je(this._rings[n],t,!0)).length&&this._parts.push(i)},_updatePath:function(){this._renderer._updatePoly(this,!0)},_containsPoint:function(t){var e,i,n,o,s,r,a,h,l=!1;if(!this._pxBounds||!this._pxBounds.contains(t))return!1;for(o=0,a=this._parts.length;o<a;o++)for(s=0,r=(h=(e=this._parts[o]).length)-1;s<h;r=s++)i=e[s],n=e[r],i.y>t.y!=n.y>t.y&&t.x<(n.x-i.x)*(t.y-i.y)/(n.y-i.y)+i.x&&(l=!l);return l||yi.prototype._containsPoint.call(this,t,!0)}});var wi=ci.extend({initialize:function(t,e){c(this,e),this._layers={},t&&this.addData(t)},addData:function(t){var e,i,n,o=d(t)?t:t.features;if(o){for(e=0,i=o.length;e<i;e++)((n=o[e]).geometries||n.geometry||n.features||n.coordinates)&&this.addData(n);return this}var s,r=this.options;return(!r.filter||r.filter(t))&&(s=bi(t,r))?(s.feature=Zi(t),s.defaultOptions=s.options,this.resetStyle(s),r.onEachFeature&&r.onEachFeature(t,s),this.addLayer(s)):this},resetStyle:function(t){return void 0===t?this.eachLayer(this.resetStyle,this):(t.options=l({},t.defaultOptions),this._setLayerStyle(t,this.options.style),this)},setStyle:function(e){return this.eachLayer(function(t){this._setLayerStyle(t,e)},this)},_setLayerStyle:function(t,e){t.setStyle&&("function"==typeof e&&(e=e(t.feature)),t.setStyle(e))}});function bi(t,e){var i,n,o,s,r="Feature"===t.type?t.geometry:t,a=r?r.coordinates:null,h=[],l=e&&e.pointToLayer,u=e&&e.coordsToLatLng||Li;if(!a&&!r)return null;switch(r.type){case"Point":return Pi(l,t,i=u(a),e);case"MultiPoint":for(o=0,s=a.length;o<s;o++)i=u(a[o]),h.push(Pi(l,t,i,e));return new ci(h);case"LineString":case"MultiLineString":return n=Ti(a,"LineString"===r.type?0:1,u),new yi(n,e);case"Polygon":case"MultiPolygon":return n=Ti(a,"Polygon"===r.type?1:2,u),new xi(n,e);case"GeometryCollection":for(o=0,s=r.geometries.length;o<s;o++){var c=bi({geometry:r.geometries[o],type:"Feature",properties:t.properties},e);c&&h.push(c)}return new ci(h);case"FeatureCollection":for(o=0,s=r.features.length;o<s;o++){var d=bi(r.features[o],e);d&&h.push(d)}return new ci(h);default:throw new Error("Invalid GeoJSON object.")}}function Pi(t,e,i,n){return t?t(e,i):new mi(i,n&&n.markersInheritOptions&&n)}function Li(t){return new v(t[1],t[0],t[2])}function Ti(t,e,i){for(var n,o=[],s=0,r=t.length;s<r;s++)n=e?Ti(t[s],e-1,i):(i||Li)(t[s]),o.push(n);return o}function Mi(t,e){return void 0!==(t=w(t)).alt?[i(t.lng,e),i(t.lat,e),i(t.alt,e)]:[i(t.lng,e),i(t.lat,e)]}function zi(t,e,i,n){for(var o=[],s=0,r=t.length;s<r;s++)o.push(e?zi(t[s],I(t[s])?0:e-1,i,n):Mi(t[s],n));return!e&&i&&0<o.length&&o.push(o[0].slice()),o}function Ci(t,e){return t.feature?l({},t.feature,{geometry:e}):Zi(e)}function Zi(t){return"Feature"===t.type||"FeatureCollection"===t.type?t:{type:"Feature",properties:{},geometry:t}}Tt={toGeoJSON:function(t){return Ci(this,{type:"Point",coordinates:Mi(this.getLatLng(),t)})}};function Si(t,e){return new wi(t,e)}mi.include(Tt),vi.include(Tt),gi.include(Tt),yi.include({toGeoJSON:function(t){var e=!I(this._latlngs);return Ci(this,{type:(e?"Multi":"")+"LineString",coordinates:zi(this._latlngs,e?1:0,!1,t)})}}),xi.include({toGeoJSON:function(t){var e=!I(this._latlngs),i=e&&!I(this._latlngs[0]),t=zi(this._latlngs,i?2:e?1:0,!0,t);return Ci(this,{type:(i?"Multi":"")+"Polygon",coordinates:t=e?t:[t]})}}),ui.include({toMultiPoint:function(e){var i=[];return this.eachLayer(function(t){i.push(t.toGeoJSON(e).geometry.coordinates)}),Ci(this,{type:"MultiPoint",coordinates:i})},toGeoJSON:function(e){var i,n,t=this.feature&&this.feature.geometry&&this.feature.geometry.type;return"MultiPoint"===t?this.toMultiPoint(e):(i="GeometryCollection"===t,n=[],this.eachLayer(function(t){t.toGeoJSON&&(t=t.toGeoJSON(e),i?n.push(t.geometry):"FeatureCollection"===(t=Zi(t)).type?n.push.apply(n,t.features):n.push(t))}),i?Ci(this,{geometries:n,type:"GeometryCollection"}):{type:"FeatureCollection",features:n})}});var Mt=Si,Ei=o.extend({options:{opacity:1,alt:"",interactive:!1,crossOrigin:!1,errorOverlayUrl:"",zIndex:1,className:""},initialize:function(t,e,i){this._url=t,this._bounds=g(e),c(this,i)},onAdd:function(){this._image||(this._initImage(),this.options.opacity<1&&this._updateOpacity()),this.options.interactive&&(M(this._image,"leaflet-interactive"),this.addInteractiveTarget(this._image)),this.getPane().appendChild(this._image),this._reset()},onRemove:function(){T(this._image),this.options.interactive&&this.removeInteractiveTarget(this._image)},setOpacity:function(t){return this.options.opacity=t,this._image&&this._updateOpacity(),this},setStyle:function(t){return t.opacity&&this.setOpacity(t.opacity),this},bringToFront:function(){return this._map&&fe(this._image),this},bringToBack:function(){return this._map&&ge(this._image),this},setUrl:function(t){return this._url=t,this._image&&(this._image.src=t),this},setBounds:function(t){return this._bounds=g(t),this._map&&this._reset(),this},getEvents:function(){var t={zoom:this._reset,viewreset:this._reset};return this._zoomAnimated&&(t.zoomanim=this._animateZoom),t},setZIndex:function(t){return this.options.zIndex=t,this._updateZIndex(),this},getBounds:function(){return this._bounds},getElement:function(){return this._image},_initImage:function(){var t="IMG"===this._url.tagName,e=this._image=t?this._url:P("img");M(e,"leaflet-image-layer"),this._zoomAnimated&&M(e,"leaflet-zoom-animated"),this.options.className&&M(e,this.options.className),e.onselectstart=u,e.onmousemove=u,e.onload=a(this.fire,this,"load"),e.onerror=a(this._overlayOnError,this,"error"),!this.options.crossOrigin&&""!==this.options.crossOrigin||(e.crossOrigin=!0===this.options.crossOrigin?"":this.options.crossOrigin),this.options.zIndex&&this._updateZIndex(),t?this._url=e.src:(e.src=this._url,e.alt=this.options.alt)},_animateZoom:function(t){var e=this._map.getZoomScale(t.zoom),t=this._map._latLngBoundsToNewLayerBounds(this._bounds,t.zoom,t.center).min;be(this._image,t,e)},_reset:function(){var t=this._image,e=new f(this._map.latLngToLayerPoint(this._bounds.getNorthWest()),this._map.latLngToLayerPoint(this._bounds.getSouthEast())),i=e.getSize();Z(t,e.min),t.style.width=i.x+"px",t.style.height=i.y+"px"},_updateOpacity:function(){C(this._image,this.options.opacity)},_updateZIndex:function(){this._image&&void 0!==this.options.zIndex&&null!==this.options.zIndex&&(this._image.style.zIndex=this.options.zIndex)},_overlayOnError:function(){this.fire("error");var t=this.options.errorOverlayUrl;t&&this._url!==t&&(this._url=t,this._image.src=t)},getCenter:function(){return this._bounds.getCenter()}}),ki=Ei.extend({options:{autoplay:!0,loop:!0,keepAspectRatio:!0,muted:!1,playsInline:!0},_initImage:function(){var t="VIDEO"===this._url.tagName,e=this._image=t?this._url:P("video");if(M(e,"leaflet-image-layer"),this._zoomAnimated&&M(e,"leaflet-zoom-animated"),this.options.className&&M(e,this.options.className),e.onselectstart=u,e.onmousemove=u,e.onloadeddata=a(this.fire,this,"load"),t){for(var i=e.getElementsByTagName("source"),n=[],o=0;o<i.length;o++)n.push(i[o].src);this._url=0<i.length?n:[e.src]}else{d(this._url)||(this._url=[this._url]),!this.options.keepAspectRatio&&Object.prototype.hasOwnProperty.call(e.style,"objectFit")&&(e.style.objectFit="fill"),e.autoplay=!!this.options.autoplay,e.loop=!!this.options.loop,e.muted=!!this.options.muted,e.playsInline=!!this.options.playsInline;for(var s=0;s<this._url.length;s++){var r=P("source");r.src=this._url[s],e.appendChild(r)}}}});var Oi=Ei.extend({_initImage:function(){var t=this._image=this._url;M(t,"leaflet-image-layer"),this._zoomAnimated&&M(t,"leaflet-zoom-animated"),this.options.className&&M(t,this.options.className),t.onselectstart=u,t.onmousemove=u}});var Ai=o.extend({options:{interactive:!1,offset:[0,0],className:"",pane:void 0,content:""},initialize:function(t,e){t&&(t instanceof v||d(t))?(this._latlng=w(t),c(this,e)):(c(this,t),this._source=e),this.options.content&&(this._content=this.options.content)},openOn:function(t){return(t=arguments.length?t:this._source._map).hasLayer(this)||t.addLayer(this),this},close:function(){return this._map&&this._map.removeLayer(this),this},toggle:function(t){return this._map?this.close():(arguments.length?this._source=t:t=this._source,this._prepareOpen(),this.openOn(t._map)),this},onAdd:function(t){this._zoomAnimated=t._zoomAnimated,this._container||this._initLayout(),t._fadeAnimated&&C(this._container,0),clearTimeout(this._removeTimeout),this.getPane().appendChild(this._container),this.update(),t._fadeAnimated&&C(this._container,1),this.bringToFront(),this.options.interactive&&(M(this._container,"leaflet-interactive"),this.addInteractiveTarget(this._container))},onRemove:function(t){t._fadeAnimated?(C(this._container,0),this._removeTimeout=setTimeout(a(T,void 0,this._container),200)):T(this._container),this.options.interactive&&(z(this._container,"leaflet-interactive"),this.removeInteractiveTarget(this._container))},getLatLng:function(){return this._latlng},setLatLng:function(t){return this._latlng=w(t),this._map&&(this._updatePosition(),this._adjustPan()),this},getContent:function(){return this._content},setContent:function(t){return this._content=t,this.update(),this},getElement:function(){return this._container},update:function(){this._map&&(this._container.style.visibility="hidden",this._updateContent(),this._updateLayout(),this._updatePosition(),this._container.style.visibility="",this._adjustPan())},getEvents:function(){var t={zoom:this._updatePosition,viewreset:this._updatePosition};return this._zoomAnimated&&(t.zoomanim=this._animateZoom),t},isOpen:function(){return!!this._map&&this._map.hasLayer(this)},bringToFront:function(){return this._map&&fe(this._container),this},bringToBack:function(){return this._map&&ge(this._container),this},_prepareOpen:function(t){if(!(i=this._source)._map)return!1;if(i instanceof ci){var e,i=null,n=this._source._layers;for(e in n)if(n[e]._map){i=n[e];break}if(!i)return!1;this._source=i}if(!t)if(i.getCenter)t=i.getCenter();else if(i.getLatLng)t=i.getLatLng();else{if(!i.getBounds)throw new Error("Unable to get source layer LatLng.");t=i.getBounds().getCenter()}return this.setLatLng(t),this._map&&this.update(),!0},_updateContent:function(){if(this._content){var t=this._contentNode,e="function"==typeof this._content?this._content(this._source||this):this._content;if("string"==typeof e)t.innerHTML=e;else{for(;t.hasChildNodes();)t.removeChild(t.firstChild);t.appendChild(e)}this.fire("contentupdate")}},_updatePosition:function(){var t,e,i;this._map&&(e=this._map.latLngToLayerPoint(this._latlng),t=m(this.options.offset),i=this._getAnchor(),this._zoomAnimated?Z(this._container,e.add(i)):t=t.add(e).add(i),e=this._containerBottom=-t.y,i=this._containerLeft=-Math.round(this._containerWidth/2)+t.x,this._container.style.bottom=e+"px",this._container.style.left=i+"px")},_getAnchor:function(){return[0,0]}}),Bi=(A.include({_initOverlay:function(t,e,i,n){var o=e;return o instanceof t||(o=new t(n).setContent(e)),i&&o.setLatLng(i),o}}),o.include({_initOverlay:function(t,e,i,n){var o=i;return o instanceof t?(c(o,n),o._source=this):(o=e&&!n?e:new t(n,this)).setContent(i),o}}),Ai.extend({options:{pane:"popupPane",offset:[0,7],maxWidth:300,minWidth:50,maxHeight:null,autoPan:!0,autoPanPaddingTopLeft:null,autoPanPaddingBottomRight:null,autoPanPadding:[5,5],keepInView:!1,closeButton:!0,autoClose:!0,closeOnEscapeKey:!0,className:""},openOn:function(t){return!(t=arguments.length?t:this._source._map).hasLayer(this)&&t._popup&&t._popup.options.autoClose&&t.removeLayer(t._popup),t._popup=this,Ai.prototype.openOn.call(this,t)},onAdd:function(t){Ai.prototype.onAdd.call(this,t),t.fire("popupopen",{popup:this}),this._source&&(this._source.fire("popupopen",{popup:this},!0),this._source instanceof fi||this._source.on("preclick",Ae))},onRemove:function(t){Ai.prototype.onRemove.call(this,t),t.fire("popupclose",{popup:this}),this._source&&(this._source.fire("popupclose",{popup:this},!0),this._source instanceof fi||this._source.off("preclick",Ae))},getEvents:function(){var t=Ai.prototype.getEvents.call(this);return(void 0!==this.options.closeOnClick?this.options.closeOnClick:this._map.options.closePopupOnClick)&&(t.preclick=this.close),this.options.keepInView&&(t.moveend=this._adjustPan),t},_initLayout:function(){var t="leaflet-popup",e=this._container=P("div",t+" "+(this.options.className||"")+" leaflet-zoom-animated"),i=this._wrapper=P("div",t+"-content-wrapper",e);this._contentNode=P("div",t+"-content",i),Ie(e),Be(this._contentNode),S(e,"contextmenu",Ae),this._tipContainer=P("div",t+"-tip-container",e),this._tip=P("div",t+"-tip",this._tipContainer),this.options.closeButton&&((i=this._closeButton=P("a",t+"-close-button",e)).setAttribute("role","button"),i.setAttribute("aria-label","Close popup"),i.href="#close",i.innerHTML='<span aria-hidden="true">&#215;</span>',S(i,"click",function(t){O(t),this.close()},this))},_updateLayout:function(){var t=this._contentNode,e=t.style,i=(e.width="",e.whiteSpace="nowrap",t.offsetWidth),i=Math.min(i,this.options.maxWidth),i=(i=Math.max(i,this.options.minWidth),e.width=i+1+"px",e.whiteSpace="",e.height="",t.offsetHeight),n=this.options.maxHeight,o="leaflet-popup-scrolled";(n&&n<i?(e.height=n+"px",M):z)(t,o),this._containerWidth=this._container.offsetWidth},_animateZoom:function(t){var t=this._map._latLngToNewLayerPoint(this._latlng,t.zoom,t.center),e=this._getAnchor();Z(this._container,t.add(e))},_adjustPan:function(){var t,e,i,n,o,s,r,a;this.options.autoPan&&(this._map._panAnim&&this._map._panAnim.stop(),this._autopanning?this._autopanning=!1:(t=this._map,e=parseInt(pe(this._container,"marginBottom"),10)||0,e=this._container.offsetHeight+e,a=this._containerWidth,(i=new p(this._containerLeft,-e-this._containerBottom))._add(Pe(this._container)),i=t.layerPointToContainerPoint(i),o=m(this.options.autoPanPadding),n=m(this.options.autoPanPaddingTopLeft||o),o=m(this.options.autoPanPaddingBottomRight||o),s=t.getSize(),r=0,i.x+a+o.x>s.x&&(r=i.x+a-s.x+o.x),i.x-r-n.x<(a=0)&&(r=i.x-n.x),i.y+e+o.y>s.y&&(a=i.y+e-s.y+o.y),i.y-a-n.y<0&&(a=i.y-n.y),(r||a)&&(this.options.keepInView&&(this._autopanning=!0),t.fire("autopanstart").panBy([r,a]))))},_getAnchor:function(){return m(this._source&&this._source._getPopupAnchor?this._source._getPopupAnchor():[0,0])}})),Ii=(A.mergeOptions({closePopupOnClick:!0}),A.include({openPopup:function(t,e,i){return this._initOverlay(Bi,t,e,i).openOn(this),this},closePopup:function(t){return(t=arguments.length?t:this._popup)&&t.close(),this}}),o.include({bindPopup:function(t,e){return this._popup=this._initOverlay(Bi,this._popup,t,e),this._popupHandlersAdded||(this.on({click:this._openPopup,keypress:this._onKeyPress,remove:this.closePopup,move:this._movePopup}),this._popupHandlersAdded=!0),this},unbindPopup:function(){return this._popup&&(this.off({click:this._openPopup,keypress:this._onKeyPress,remove:this.closePopup,move:this._movePopup}),this._popupHandlersAdded=!1,this._popup=null),this},openPopup:function(t){return this._popup&&(this instanceof ci||(this._popup._source=this),this._popup._prepareOpen(t||this._latlng)&&this._popup.openOn(this._map)),this},closePopup:function(){return this._popup&&this._popup.close(),this},togglePopup:function(){return this._popup&&this._popup.toggle(this),this},isPopupOpen:function(){return!!this._popup&&this._popup.isOpen()},setPopupContent:function(t){return this._popup&&this._popup.setContent(t),this},getPopup:function(){return this._popup},_openPopup:function(t){var e;this._popup&&this._map&&(Re(t),e=t.layer||t.target,this._popup._source!==e||e instanceof fi?(this._popup._source=e,this.openPopup(t.latlng)):this._map.hasLayer(this._popup)?this.closePopup():this.openPopup(t.latlng))},_movePopup:function(t){this._popup.setLatLng(t.latlng)},_onKeyPress:function(t){13===t.originalEvent.keyCode&&this._openPopup(t)}}),Ai.extend({options:{pane:"tooltipPane",offset:[0,0],direction:"auto",permanent:!1,sticky:!1,opacity:.9},onAdd:function(t){Ai.prototype.onAdd.call(this,t),this.setOpacity(this.options.opacity),t.fire("tooltipopen",{tooltip:this}),this._source&&(this.addEventParent(this._source),this._source.fire("tooltipopen",{tooltip:this},!0))},onRemove:function(t){Ai.prototype.onRemove.call(this,t),t.fire("tooltipclose",{tooltip:this}),this._source&&(this.removeEventParent(this._source),this._source.fire("tooltipclose",{tooltip:this},!0))},getEvents:function(){var t=Ai.prototype.getEvents.call(this);return this.options.permanent||(t.preclick=this.close),t},_initLayout:function(){var t="leaflet-tooltip "+(this.options.className||"")+" leaflet-zoom-"+(this._zoomAnimated?"animated":"hide");this._contentNode=this._container=P("div",t),this._container.setAttribute("role","tooltip"),this._container.setAttribute("id","leaflet-tooltip-"+h(this))},_updateLayout:function(){},_adjustPan:function(){},_setPosition:function(t){var e,i=this._map,n=this._container,o=i.latLngToContainerPoint(i.getCenter()),i=i.layerPointToContainerPoint(t),s=this.options.direction,r=n.offsetWidth,a=n.offsetHeight,h=m(this.options.offset),l=this._getAnchor(),i="top"===s?(e=r/2,a):"bottom"===s?(e=r/2,0):(e="center"===s?r/2:"right"===s?0:"left"===s?r:i.x<o.x?(s="right",0):(s="left",r+2*(h.x+l.x)),a/2);t=t.subtract(m(e,i,!0)).add(h).add(l),z(n,"leaflet-tooltip-right"),z(n,"leaflet-tooltip-left"),z(n,"leaflet-tooltip-top"),z(n,"leaflet-tooltip-bottom"),M(n,"leaflet-tooltip-"+s),Z(n,t)},_updatePosition:function(){var t=this._map.latLngToLayerPoint(this._latlng);this._setPosition(t)},setOpacity:function(t){this.options.opacity=t,this._container&&C(this._container,t)},_animateZoom:function(t){t=this._map._latLngToNewLayerPoint(this._latlng,t.zoom,t.center);this._setPosition(t)},_getAnchor:function(){return m(this._source&&this._source._getTooltipAnchor&&!this.options.sticky?this._source._getTooltipAnchor():[0,0])}})),Ri=(A.include({openTooltip:function(t,e,i){return this._initOverlay(Ii,t,e,i).openOn(this),this},closeTooltip:function(t){return t.close(),this}}),o.include({bindTooltip:function(t,e){return this._tooltip&&this.isTooltipOpen()&&this.unbindTooltip(),this._tooltip=this._initOverlay(Ii,this._tooltip,t,e),this._initTooltipInteractions(),this._tooltip.options.permanent&&this._map&&this._map.hasLayer(this)&&this.openTooltip(),this},unbindTooltip:function(){return this._tooltip&&(this._initTooltipInteractions(!0),this.closeTooltip(),this._tooltip=null),this},_initTooltipInteractions:function(t){var e,i;!t&&this._tooltipHandlersAdded||(e=t?"off":"on",i={remove:this.closeTooltip,move:this._moveTooltip},this._tooltip.options.permanent?i.add=this._openTooltip:(i.mouseover=this._openTooltip,i.mouseout=this.closeTooltip,i.click=this._openTooltip,this._map?this._addFocusListeners():i.add=this._addFocusListeners),this._tooltip.options.sticky&&(i.mousemove=this._moveTooltip),this[e](i),this._tooltipHandlersAdded=!t)},openTooltip:function(t){return this._tooltip&&(this instanceof ci||(this._tooltip._source=this),this._tooltip._prepareOpen(t)&&(this._tooltip.openOn(this._map),this.getElement?this._setAriaDescribedByOnLayer(this):this.eachLayer&&this.eachLayer(this._setAriaDescribedByOnLayer,this))),this},closeTooltip:function(){if(this._tooltip)return this._tooltip.close()},toggleTooltip:function(){return this._tooltip&&this._tooltip.toggle(this),this},isTooltipOpen:function(){return this._tooltip.isOpen()},setTooltipContent:function(t){return this._tooltip&&this._tooltip.setContent(t),this},getTooltip:function(){return this._tooltip},_addFocusListeners:function(){this.getElement?this._addFocusListenersOnLayer(this):this.eachLayer&&this.eachLayer(this._addFocusListenersOnLayer,this)},_addFocusListenersOnLayer:function(t){var e="function"==typeof t.getElement&&t.getElement();e&&(S(e,"focus",function(){this._tooltip._source=t,this.openTooltip()},this),S(e,"blur",this.closeTooltip,this))},_setAriaDescribedByOnLayer:function(t){t="function"==typeof t.getElement&&t.getElement();t&&t.setAttribute("aria-describedby",this._tooltip._container.id)},_openTooltip:function(t){var e;this._tooltip&&this._map&&(this._map.dragging&&this._map.dragging.moving()&&!this._openOnceFlag?(this._openOnceFlag=!0,(e=this)._map.once("moveend",function(){e._openOnceFlag=!1,e._openTooltip(t)})):(this._tooltip._source=t.layer||t.target,this.openTooltip(this._tooltip.options.sticky?t.latlng:void 0)))},_moveTooltip:function(t){var e=t.latlng;this._tooltip.options.sticky&&t.originalEvent&&(t=this._map.mouseEventToContainerPoint(t.originalEvent),t=this._map.containerPointToLayerPoint(t),e=this._map.layerPointToLatLng(t)),this._tooltip.setLatLng(e)}}),di.extend({options:{iconSize:[12,12],html:!1,bgPos:null,className:"leaflet-div-icon"},createIcon:function(t){var t=t&&"DIV"===t.tagName?t:document.createElement("div"),e=this.options;return e.html instanceof Element?(me(t),t.appendChild(e.html)):t.innerHTML=!1!==e.html?e.html:"",e.bgPos&&(e=m(e.bgPos),t.style.backgroundPosition=-e.x+"px "+-e.y+"px"),this._setIconStyles(t,"icon"),t},createShadow:function(){return null}}));di.Default=_i;var Ni=o.extend({options:{tileSize:256,opacity:1,updateWhenIdle:b.mobile,updateWhenZooming:!0,updateInterval:200,zIndex:1,bounds:null,minZoom:0,maxZoom:void 0,maxNativeZoom:void 0,minNativeZoom:void 0,noWrap:!1,pane:"tilePane",className:"",keepBuffer:2},initialize:function(t){c(this,t)},onAdd:function(){this._initContainer(),this._levels={},this._tiles={},this._resetView()},beforeAdd:function(t){t._addZoomLimit(this)},onRemove:function(t){this._removeAllTiles(),T(this._container),t._removeZoomLimit(this),this._container=null,this._tileZoom=void 0},bringToFront:function(){return this._map&&(fe(this._container),this._setAutoZIndex(Math.max)),this},bringToBack:function(){return this._map&&(ge(this._container),this._setAutoZIndex(Math.min)),this},getContainer:function(){return this._container},setOpacity:function(t){return this.options.opacity=t,this._updateOpacity(),this},setZIndex:function(t){return this.options.zIndex=t,this._updateZIndex(),this},isLoading:function(){return this._loading},redraw:function(){var t;return this._map&&(this._removeAllTiles(),(t=this._clampZoom(this._map.getZoom()))!==this._tileZoom&&(this._tileZoom=t,this._updateLevels()),this._update()),this},getEvents:function(){var t={viewprereset:this._invalidateAll,viewreset:this._resetView,zoom:this._resetView,moveend:this._onMoveEnd};return this.options.updateWhenIdle||(this._onMove||(this._onMove=j(this._onMoveEnd,this.options.updateInterval,this)),t.move=this._onMove),this._zoomAnimated&&(t.zoomanim=this._animateZoom),t},createTile:function(){return document.createElement("div")},getTileSize:function(){var t=this.options.tileSize;return t instanceof p?t:new p(t,t)},_updateZIndex:function(){this._container&&void 0!==this.options.zIndex&&null!==this.options.zIndex&&(this._container.style.zIndex=this.options.zIndex)},_setAutoZIndex:function(t){for(var e,i=this.getPane().children,n=-t(-1/0,1/0),o=0,s=i.length;o<s;o++)e=i[o].style.zIndex,i[o]!==this._container&&e&&(n=t(n,+e));isFinite(n)&&(this.options.zIndex=n+t(-1,1),this._updateZIndex())},_updateOpacity:function(){if(this._map&&!b.ielt9){C(this._container,this.options.opacity);var t,e=+new Date,i=!1,n=!1;for(t in this._tiles){var o,s=this._tiles[t];s.current&&s.loaded&&(o=Math.min(1,(e-s.loaded)/200),C(s.el,o),o<1?i=!0:(s.active?n=!0:this._onOpaqueTile(s),s.active=!0))}n&&!this._noPrune&&this._pruneTiles(),i&&(r(this._fadeFrame),this._fadeFrame=x(this._updateOpacity,this))}},_onOpaqueTile:u,_initContainer:function(){this._container||(this._container=P("div","leaflet-layer "+(this.options.className||"")),this._updateZIndex(),this.options.opacity<1&&this._updateOpacity(),this.getPane().appendChild(this._container))},_updateLevels:function(){var t=this._tileZoom,e=this.options.maxZoom;if(void 0!==t){for(var i in this._levels)i=Number(i),this._levels[i].el.children.length||i===t?(this._levels[i].el.style.zIndex=e-Math.abs(t-i),this._onUpdateLevel(i)):(T(this._levels[i].el),this._removeTilesAtZoom(i),this._onRemoveLevel(i),delete this._levels[i]);var n=this._levels[t],o=this._map;return n||((n=this._levels[t]={}).el=P("div","leaflet-tile-container leaflet-zoom-animated",this._container),n.el.style.zIndex=e,n.origin=o.project(o.unproject(o.getPixelOrigin()),t).round(),n.zoom=t,this._setZoomTransform(n,o.getCenter(),o.getZoom()),u(n.el.offsetWidth),this._onCreateLevel(n)),this._level=n}},_onUpdateLevel:u,_onRemoveLevel:u,_onCreateLevel:u,_pruneTiles:function(){if(this._map){var t,e,i,n=this._map.getZoom();if(n>this.options.maxZoom||n<this.options.minZoom)this._removeAllTiles();else{for(t in this._tiles)(i=this._tiles[t]).retain=i.current;for(t in this._tiles)(i=this._tiles[t]).current&&!i.active&&(e=i.coords,this._retainParent(e.x,e.y,e.z,e.z-5)||this._retainChildren(e.x,e.y,e.z,e.z+2));for(t in this._tiles)this._tiles[t].retain||this._removeTile(t)}}},_removeTilesAtZoom:function(t){for(var e in this._tiles)this._tiles[e].coords.z===t&&this._removeTile(e)},_removeAllTiles:function(){for(var t in this._tiles)this._removeTile(t)},_invalidateAll:function(){for(var t in this._levels)T(this._levels[t].el),this._onRemoveLevel(Number(t)),delete this._levels[t];this._removeAllTiles(),this._tileZoom=void 0},_retainParent:function(t,e,i,n){var t=Math.floor(t/2),e=Math.floor(e/2),i=i-1,o=new p(+t,+e),o=(o.z=i,this._tileCoordsToKey(o)),o=this._tiles[o];return o&&o.active?o.retain=!0:(o&&o.loaded&&(o.retain=!0),n<i&&this._retainParent(t,e,i,n))},_retainChildren:function(t,e,i,n){for(var o=2*t;o<2*t+2;o++)for(var s=2*e;s<2*e+2;s++){var r=new p(o,s),r=(r.z=i+1,this._tileCoordsToKey(r)),r=this._tiles[r];r&&r.active?r.retain=!0:(r&&r.loaded&&(r.retain=!0),i+1<n&&this._retainChildren(o,s,i+1,n))}},_resetView:function(t){t=t&&(t.pinch||t.flyTo);this._setView(this._map.getCenter(),this._map.getZoom(),t,t)},_animateZoom:function(t){this._setView(t.center,t.zoom,!0,t.noUpdate)},_clampZoom:function(t){var e=this.options;return void 0!==e.minNativeZoom&&t<e.minNativeZoom?e.minNativeZoom:void 0!==e.maxNativeZoom&&e.maxNativeZoom<t?e.maxNativeZoom:t},_setView:function(t,e,i,n){var o=Math.round(e),o=void 0!==this.options.maxZoom&&o>this.options.maxZoom||void 0!==this.options.minZoom&&o<this.options.minZoom?void 0:this._clampZoom(o),s=this.options.updateWhenZooming&&o!==this._tileZoom;n&&!s||(this._tileZoom=o,this._abortLoading&&this._abortLoading(),this._updateLevels(),this._resetGrid(),void 0!==o&&this._update(t),i||this._pruneTiles(),this._noPrune=!!i),this._setZoomTransforms(t,e)},_setZoomTransforms:function(t,e){for(var i in this._levels)this._setZoomTransform(this._levels[i],t,e)},_setZoomTransform:function(t,e,i){var n=this._map.getZoomScale(i,t.zoom),e=t.origin.multiplyBy(n).subtract(this._map._getNewPixelOrigin(e,i)).round();b.any3d?be(t.el,e,n):Z(t.el,e)},_resetGrid:function(){var t=this._map,e=t.options.crs,i=this._tileSize=this.getTileSize(),n=this._tileZoom,o=this._map.getPixelWorldBounds(this._tileZoom);o&&(this._globalTileRange=this._pxBoundsToTileRange(o)),this._wrapX=e.wrapLng&&!this.options.noWrap&&[Math.floor(t.project([0,e.wrapLng[0]],n).x/i.x),Math.ceil(t.project([0,e.wrapLng[1]],n).x/i.y)],this._wrapY=e.wrapLat&&!this.options.noWrap&&[Math.floor(t.project([e.wrapLat[0],0],n).y/i.x),Math.ceil(t.project([e.wrapLat[1],0],n).y/i.y)]},_onMoveEnd:function(){this._map&&!this._map._animatingZoom&&this._update()},_getTiledPixelBounds:function(t){var e=this._map,i=e._animatingZoom?Math.max(e._animateToZoom,e.getZoom()):e.getZoom(),i=e.getZoomScale(i,this._tileZoom),t=e.project(t,this._tileZoom).floor(),e=e.getSize().divideBy(2*i);return new f(t.subtract(e),t.add(e))},_update:function(t){var e=this._map;if(e){var i=this._clampZoom(e.getZoom());if(void 0===t&&(t=e.getCenter()),void 0!==this._tileZoom){var n,e=this._getTiledPixelBounds(t),o=this._pxBoundsToTileRange(e),s=o.getCenter(),r=[],e=this.options.keepBuffer,a=new f(o.getBottomLeft().subtract([e,-e]),o.getTopRight().add([e,-e]));if(!(isFinite(o.min.x)&&isFinite(o.min.y)&&isFinite(o.max.x)&&isFinite(o.max.y)))throw new Error("Attempted to load an infinite number of tiles");for(n in this._tiles){var h=this._tiles[n].coords;h.z===this._tileZoom&&a.contains(new p(h.x,h.y))||(this._tiles[n].current=!1)}if(1<Math.abs(i-this._tileZoom))this._setView(t,i);else{for(var l=o.min.y;l<=o.max.y;l++)for(var u=o.min.x;u<=o.max.x;u++){var c,d=new p(u,l);d.z=this._tileZoom,this._isValidTile(d)&&((c=this._tiles[this._tileCoordsToKey(d)])?c.current=!0:r.push(d))}if(r.sort(function(t,e){return t.distanceTo(s)-e.distanceTo(s)}),0!==r.length){this._loading||(this._loading=!0,this.fire("loading"));for(var _=document.createDocumentFragment(),u=0;u<r.length;u++)this._addTile(r[u],_);this._level.el.appendChild(_)}}}}},_isValidTile:function(t){var e=this._map.options.crs;if(!e.infinite){var i=this._globalTileRange;if(!e.wrapLng&&(t.x<i.min.x||t.x>i.max.x)||!e.wrapLat&&(t.y<i.min.y||t.y>i.max.y))return!1}return!this.options.bounds||(e=this._tileCoordsToBounds(t),g(this.options.bounds).overlaps(e))},_keyToBounds:function(t){return this._tileCoordsToBounds(this._keyToTileCoords(t))},_tileCoordsToNwSe:function(t){var e=this._map,i=this.getTileSize(),n=t.scaleBy(i),i=n.add(i);return[e.unproject(n,t.z),e.unproject(i,t.z)]},_tileCoordsToBounds:function(t){t=this._tileCoordsToNwSe(t),t=new s(t[0],t[1]);return t=this.options.noWrap?t:this._map.wrapLatLngBounds(t)},_tileCoordsToKey:function(t){return t.x+":"+t.y+":"+t.z},_keyToTileCoords:function(t){var t=t.split(":"),e=new p(+t[0],+t[1]);return e.z=+t[2],e},_removeTile:function(t){var e=this._tiles[t];e&&(T(e.el),delete this._tiles[t],this.fire("tileunload",{tile:e.el,coords:this._keyToTileCoords(t)}))},_initTile:function(t){M(t,"leaflet-tile");var e=this.getTileSize();t.style.width=e.x+"px",t.style.height=e.y+"px",t.onselectstart=u,t.onmousemove=u,b.ielt9&&this.options.opacity<1&&C(t,this.options.opacity)},_addTile:function(t,e){var i=this._getTilePos(t),n=this._tileCoordsToKey(t),o=this.createTile(this._wrapCoords(t),a(this._tileReady,this,t));this._initTile(o),this.createTile.length<2&&x(a(this._tileReady,this,t,null,o)),Z(o,i),this._tiles[n]={el:o,coords:t,current:!0},e.appendChild(o),this.fire("tileloadstart",{tile:o,coords:t})},_tileReady:function(t,e,i){e&&this.fire("tileerror",{error:e,tile:i,coords:t});var n=this._tileCoordsToKey(t);(i=this._tiles[n])&&(i.loaded=+new Date,this._map._fadeAnimated?(C(i.el,0),r(this._fadeFrame),this._fadeFrame=x(this._updateOpacity,this)):(i.active=!0,this._pruneTiles()),e||(M(i.el,"leaflet-tile-loaded"),this.fire("tileload",{tile:i.el,coords:t})),this._noTilesToLoad()&&(this._loading=!1,this.fire("load"),b.ielt9||!this._map._fadeAnimated?x(this._pruneTiles,this):setTimeout(a(this._pruneTiles,this),250)))},_getTilePos:function(t){return t.scaleBy(this.getTileSize()).subtract(this._level.origin)},_wrapCoords:function(t){var e=new p(this._wrapX?H(t.x,this._wrapX):t.x,this._wrapY?H(t.y,this._wrapY):t.y);return e.z=t.z,e},_pxBoundsToTileRange:function(t){var e=this.getTileSize();return new f(t.min.unscaleBy(e).floor(),t.max.unscaleBy(e).ceil().subtract([1,1]))},_noTilesToLoad:function(){for(var t in this._tiles)if(!this._tiles[t].loaded)return!1;return!0}});var Di=Ni.extend({options:{minZoom:0,maxZoom:18,subdomains:"abc",errorTileUrl:"",zoomOffset:0,tms:!1,zoomReverse:!1,detectRetina:!1,crossOrigin:!1,referrerPolicy:!1},initialize:function(t,e){this._url=t,(e=c(this,e)).detectRetina&&b.retina&&0<e.maxZoom?(e.tileSize=Math.floor(e.tileSize/2),e.zoomReverse?(e.zoomOffset--,e.minZoom=Math.min(e.maxZoom,e.minZoom+1)):(e.zoomOffset++,e.maxZoom=Math.max(e.minZoom,e.maxZoom-1)),e.minZoom=Math.max(0,e.minZoom)):e.zoomReverse?e.minZoom=Math.min(e.maxZoom,e.minZoom):e.maxZoom=Math.max(e.minZoom,e.maxZoom),"string"==typeof e.subdomains&&(e.subdomains=e.subdomains.split("")),this.on("tileunload",this._onTileRemove)},setUrl:function(t,e){return this._url===t&&void 0===e&&(e=!0),this._url=t,e||this.redraw(),this},createTile:function(t,e){var i=document.createElement("img");return S(i,"load",a(this._tileOnLoad,this,e,i)),S(i,"error",a(this._tileOnError,this,e,i)),!this.options.crossOrigin&&""!==this.options.crossOrigin||(i.crossOrigin=!0===this.options.crossOrigin?"":this.options.crossOrigin),"string"==typeof this.options.referrerPolicy&&(i.referrerPolicy=this.options.referrerPolicy),i.alt="",i.src=this.getTileUrl(t),i},getTileUrl:function(t){var e={r:b.retina?"@2x":"",s:this._getSubdomain(t),x:t.x,y:t.y,z:this._getZoomForUrl()};return this._map&&!this._map.options.crs.infinite&&(t=this._globalTileRange.max.y-t.y,this.options.tms&&(e.y=t),e["-y"]=t),q(this._url,l(e,this.options))},_tileOnLoad:function(t,e){b.ielt9?setTimeout(a(t,this,null,e),0):t(null,e)},_tileOnError:function(t,e,i){var n=this.options.errorTileUrl;n&&e.getAttribute("src")!==n&&(e.src=n),t(i,e)},_onTileRemove:function(t){t.tile.onload=null},_getZoomForUrl:function(){var t=this._tileZoom,e=this.options.maxZoom;return(t=this.options.zoomReverse?e-t:t)+this.options.zoomOffset},_getSubdomain:function(t){t=Math.abs(t.x+t.y)%this.options.subdomains.length;return this.options.subdomains[t]},_abortLoading:function(){var t,e,i;for(t in this._tiles)this._tiles[t].coords.z!==this._tileZoom&&((i=this._tiles[t].el).onload=u,i.onerror=u,i.complete||(i.src=K,e=this._tiles[t].coords,T(i),delete this._tiles[t],this.fire("tileabort",{tile:i,coords:e})))},_removeTile:function(t){var e=this._tiles[t];if(e)return e.el.setAttribute("src",K),Ni.prototype._removeTile.call(this,t)},_tileReady:function(t,e,i){if(this._map&&(!i||i.getAttribute("src")!==K))return Ni.prototype._tileReady.call(this,t,e,i)}});function ji(t,e){return new Di(t,e)}var Hi=Di.extend({defaultWmsParams:{service:"WMS",request:"GetMap",layers:"",styles:"",format:"image/jpeg",transparent:!1,version:"1.1.1"},options:{crs:null,uppercase:!1},initialize:function(t,e){this._url=t;var i,n=l({},this.defaultWmsParams);for(i in e)i in this.options||(n[i]=e[i]);var t=(e=c(this,e)).detectRetina&&b.retina?2:1,o=this.getTileSize();n.width=o.x*t,n.height=o.y*t,this.wmsParams=n},onAdd:function(t){this._crs=this.options.crs||t.options.crs,this._wmsVersion=parseFloat(this.wmsParams.version);var e=1.3<=this._wmsVersion?"crs":"srs";this.wmsParams[e]=this._crs.code,Di.prototype.onAdd.call(this,t)},getTileUrl:function(t){var e=this._tileCoordsToNwSe(t),i=this._crs,i=_(i.project(e[0]),i.project(e[1])),e=i.min,i=i.max,e=(1.3<=this._wmsVersion&&this._crs===li?[e.y,e.x,i.y,i.x]:[e.x,e.y,i.x,i.y]).join(","),i=Di.prototype.getTileUrl.call(this,t);return i+U(this.wmsParams,i,this.options.uppercase)+(this.options.uppercase?"&BBOX=":"&bbox=")+e},setParams:function(t,e){return l(this.wmsParams,t),e||this.redraw(),this}});Di.WMS=Hi,ji.wms=function(t,e){return new Hi(t,e)};var Wi=o.extend({options:{padding:.1},initialize:function(t){c(this,t),h(this),this._layers=this._layers||{}},onAdd:function(){this._container||(this._initContainer(),M(this._container,"leaflet-zoom-animated")),this.getPane().appendChild(this._container),this._update(),this.on("update",this._updatePaths,this)},onRemove:function(){this.off("update",this._updatePaths,this),this._destroyContainer()},getEvents:function(){var t={viewreset:this._reset,zoom:this._onZoom,moveend:this._update,zoomend:this._onZoomEnd};return this._zoomAnimated&&(t.zoomanim=this._onAnimZoom),t},_onAnimZoom:function(t){this._updateTransform(t.center,t.zoom)},_onZoom:function(){this._updateTransform(this._map.getCenter(),this._map.getZoom())},_updateTransform:function(t,e){var i=this._map.getZoomScale(e,this._zoom),n=this._map.getSize().multiplyBy(.5+this.options.padding),o=this._map.project(this._center,e),n=n.multiplyBy(-i).add(o).subtract(this._map._getNewPixelOrigin(t,e));b.any3d?be(this._container,n,i):Z(this._container,n)},_reset:function(){for(var t in this._update(),this._updateTransform(this._center,this._zoom),this._layers)this._layers[t]._reset()},_onZoomEnd:function(){for(var t in this._layers)this._layers[t]._project()},_updatePaths:function(){for(var t in this._layers)this._layers[t]._update()},_update:function(){var t=this.options.padding,e=this._map.getSize(),i=this._map.containerPointToLayerPoint(e.multiplyBy(-t)).round();this._bounds=new f(i,i.add(e.multiplyBy(1+2*t)).round()),this._center=this._map.getCenter(),this._zoom=this._map.getZoom()}}),Fi=Wi.extend({options:{tolerance:0},getEvents:function(){var t=Wi.prototype.getEvents.call(this);return t.viewprereset=this._onViewPreReset,t},_onViewPreReset:function(){this._postponeUpdatePaths=!0},onAdd:function(){Wi.prototype.onAdd.call(this),this._draw()},_initContainer:function(){var t=this._container=document.createElement("canvas");S(t,"mousemove",this._onMouseMove,this),S(t,"click dblclick mousedown mouseup contextmenu",this._onClick,this),S(t,"mouseout",this._handleMouseOut,this),t._leaflet_disable_events=!0,this._ctx=t.getContext("2d")},_destroyContainer:function(){r(this._redrawRequest),delete this._ctx,T(this._container),k(this._container),delete this._container},_updatePaths:function(){if(!this._postponeUpdatePaths){for(var t in this._redrawBounds=null,this._layers)this._layers[t]._update();this._redraw()}},_update:function(){var t,e,i,n;this._map._animatingZoom&&this._bounds||(Wi.prototype._update.call(this),t=this._bounds,e=this._container,i=t.getSize(),n=b.retina?2:1,Z(e,t.min),e.width=n*i.x,e.height=n*i.y,e.style.width=i.x+"px",e.style.height=i.y+"px",b.retina&&this._ctx.scale(2,2),this._ctx.translate(-t.min.x,-t.min.y),this.fire("update"))},_reset:function(){Wi.prototype._reset.call(this),this._postponeUpdatePaths&&(this._postponeUpdatePaths=!1,this._updatePaths())},_initPath:function(t){this._updateDashArray(t);t=(this._layers[h(t)]=t)._order={layer:t,prev:this._drawLast,next:null};this._drawLast&&(this._drawLast.next=t),this._drawLast=t,this._drawFirst=this._drawFirst||this._drawLast},_addPath:function(t){this._requestRedraw(t)},_removePath:function(t){var e=t._order,i=e.next,e=e.prev;i?i.prev=e:this._drawLast=e,e?e.next=i:this._drawFirst=i,delete t._order,delete this._layers[h(t)],this._requestRedraw(t)},_updatePath:function(t){this._extendRedrawBounds(t),t._project(),t._update(),this._requestRedraw(t)},_updateStyle:function(t){this._updateDashArray(t),this._requestRedraw(t)},_updateDashArray:function(t){if("string"==typeof t.options.dashArray){for(var e,i=t.options.dashArray.split(/[, ]+/),n=[],o=0;o<i.length;o++){if(e=Number(i[o]),isNaN(e))return;n.push(e)}t.options._dashArray=n}else t.options._dashArray=t.options.dashArray},_requestRedraw:function(t){this._map&&(this._extendRedrawBounds(t),this._redrawRequest=this._redrawRequest||x(this._redraw,this))},_extendRedrawBounds:function(t){var e;t._pxBounds&&(e=(t.options.weight||0)+1,this._redrawBounds=this._redrawBounds||new f,this._redrawBounds.extend(t._pxBounds.min.subtract([e,e])),this._redrawBounds.extend(t._pxBounds.max.add([e,e])))},_redraw:function(){this._redrawRequest=null,this._redrawBounds&&(this._redrawBounds.min._floor(),this._redrawBounds.max._ceil()),this._clear(),this._draw(),this._redrawBounds=null},_clear:function(){var t,e=this._redrawBounds;e?(t=e.getSize(),this._ctx.clearRect(e.min.x,e.min.y,t.x,t.y)):(this._ctx.save(),this._ctx.setTransform(1,0,0,1,0,0),this._ctx.clearRect(0,0,this._container.width,this._container.height),this._ctx.restore())},_draw:function(){var t,e,i=this._redrawBounds;this._ctx.save(),i&&(e=i.getSize(),this._ctx.beginPath(),this._ctx.rect(i.min.x,i.min.y,e.x,e.y),this._ctx.clip()),this._drawing=!0;for(var n=this._drawFirst;n;n=n.next)t=n.layer,(!i||t._pxBounds&&t._pxBounds.intersects(i))&&t._updatePath();this._drawing=!1,this._ctx.restore()},_updatePoly:function(t,e){if(this._drawing){var i,n,o,s,r=t._parts,a=r.length,h=this._ctx;if(a){for(h.beginPath(),i=0;i<a;i++){for(n=0,o=r[i].length;n<o;n++)s=r[i][n],h[n?"lineTo":"moveTo"](s.x,s.y);e&&h.closePath()}this._fillStroke(h,t)}}},_updateCircle:function(t){var e,i,n,o;this._drawing&&!t._empty()&&(e=t._point,i=this._ctx,n=Math.max(Math.round(t._radius),1),1!=(o=(Math.max(Math.round(t._radiusY),1)||n)/n)&&(i.save(),i.scale(1,o)),i.beginPath(),i.arc(e.x,e.y/o,n,0,2*Math.PI,!1),1!=o&&i.restore(),this._fillStroke(i,t))},_fillStroke:function(t,e){var i=e.options;i.fill&&(t.globalAlpha=i.fillOpacity,t.fillStyle=i.fillColor||i.color,t.fill(i.fillRule||"evenodd")),i.stroke&&0!==i.weight&&(t.setLineDash&&t.setLineDash(e.options&&e.options._dashArray||[]),t.globalAlpha=i.opacity,t.lineWidth=i.weight,t.strokeStyle=i.color,t.lineCap=i.lineCap,t.lineJoin=i.lineJoin,t.stroke())},_onClick:function(t){for(var e,i,n=this._map.mouseEventToLayerPoint(t),o=this._drawFirst;o;o=o.next)(e=o.layer).options.interactive&&e._containsPoint(n)&&(("click"===t.type||"preclick"===t.type)&&this._map._draggableMoved(e)||(i=e));this._fireEvent(!!i&&[i],t)},_onMouseMove:function(t){var e;!this._map||this._map.dragging.moving()||this._map._animatingZoom||(e=this._map.mouseEventToLayerPoint(t),this._handleMouseHover(t,e))},_handleMouseOut:function(t){var e=this._hoveredLayer;e&&(z(this._container,"leaflet-interactive"),this._fireEvent([e],t,"mouseout"),this._hoveredLayer=null,this._mouseHoverThrottled=!1)},_handleMouseHover:function(t,e){if(!this._mouseHoverThrottled){for(var i,n,o=this._drawFirst;o;o=o.next)(i=o.layer).options.interactive&&i._containsPoint(e)&&(n=i);n!==this._hoveredLayer&&(this._handleMouseOut(t),n&&(M(this._container,"leaflet-interactive"),this._fireEvent([n],t,"mouseover"),this._hoveredLayer=n)),this._fireEvent(!!this._hoveredLayer&&[this._hoveredLayer],t),this._mouseHoverThrottled=!0,setTimeout(a(function(){this._mouseHoverThrottled=!1},this),32)}},_fireEvent:function(t,e,i){this._map._fireDOMEvent(e,i||e.type,t)},_bringToFront:function(t){var e,i,n=t._order;n&&(e=n.next,i=n.prev,e&&((e.prev=i)?i.next=e:e&&(this._drawFirst=e),n.prev=this._drawLast,(this._drawLast.next=n).next=null,this._drawLast=n,this._requestRedraw(t)))},_bringToBack:function(t){var e,i,n=t._order;n&&(e=n.next,(i=n.prev)&&((i.next=e)?e.prev=i:i&&(this._drawLast=i),n.prev=null,n.next=this._drawFirst,this._drawFirst.prev=n,this._drawFirst=n,this._requestRedraw(t)))}});function Ui(t){return b.canvas?new Fi(t):null}var Vi=function(){try{return document.namespaces.add("lvml","urn:schemas-microsoft-com:vml"),function(t){return document.createElement("<lvml:"+t+' class="lvml">')}}catch(t){}return function(t){return document.createElement("<"+t+' xmlns="urn:schemas-microsoft.com:vml" class="lvml">')}}(),zt={_initContainer:function(){this._container=P("div","leaflet-vml-container")},_update:function(){this._map._animatingZoom||(Wi.prototype._update.call(this),this.fire("update"))},_initPath:function(t){var e=t._container=Vi("shape");M(e,"leaflet-vml-shape "+(this.options.className||"")),e.coordsize="1 1",t._path=Vi("path"),e.appendChild(t._path),this._updateStyle(t),this._layers[h(t)]=t},_addPath:function(t){var e=t._container;this._container.appendChild(e),t.options.interactive&&t.addInteractiveTarget(e)},_removePath:function(t){var e=t._container;T(e),t.removeInteractiveTarget(e),delete this._layers[h(t)]},_updateStyle:function(t){var e=t._stroke,i=t._fill,n=t.options,o=t._container;o.stroked=!!n.stroke,o.filled=!!n.fill,n.stroke?(e=e||(t._stroke=Vi("stroke")),o.appendChild(e),e.weight=n.weight+"px",e.color=n.color,e.opacity=n.opacity,n.dashArray?e.dashStyle=d(n.dashArray)?n.dashArray.join(" "):n.dashArray.replace(/( *, *)/g," "):e.dashStyle="",e.endcap=n.lineCap.replace("butt","flat"),e.joinstyle=n.lineJoin):e&&(o.removeChild(e),t._stroke=null),n.fill?(i=i||(t._fill=Vi("fill")),o.appendChild(i),i.color=n.fillColor||n.color,i.opacity=n.fillOpacity):i&&(o.removeChild(i),t._fill=null)},_updateCircle:function(t){var e=t._point.round(),i=Math.round(t._radius),n=Math.round(t._radiusY||i);this._setPath(t,t._empty()?"M0 0":"AL "+e.x+","+e.y+" "+i+","+n+" 0,23592600")},_setPath:function(t,e){t._path.v=e},_bringToFront:function(t){fe(t._container)},_bringToBack:function(t){ge(t._container)}},qi=b.vml?Vi:ct,Gi=Wi.extend({_initContainer:function(){this._container=qi("svg"),this._container.setAttribute("pointer-events","none"),this._rootGroup=qi("g"),this._container.appendChild(this._rootGroup)},_destroyContainer:function(){T(this._container),k(this._container),delete this._container,delete this._rootGroup,delete this._svgSize},_update:function(){var t,e,i;this._map._animatingZoom&&this._bounds||(Wi.prototype._update.call(this),e=(t=this._bounds).getSize(),i=this._container,this._svgSize&&this._svgSize.equals(e)||(this._svgSize=e,i.setAttribute("width",e.x),i.setAttribute("height",e.y)),Z(i,t.min),i.setAttribute("viewBox",[t.min.x,t.min.y,e.x,e.y].join(" ")),this.fire("update"))},_initPath:function(t){var e=t._path=qi("path");t.options.className&&M(e,t.options.className),t.options.interactive&&M(e,"leaflet-interactive"),this._updateStyle(t),this._layers[h(t)]=t},_addPath:function(t){this._rootGroup||this._initContainer(),this._rootGroup.appendChild(t._path),t.addInteractiveTarget(t._path)},_removePath:function(t){T(t._path),t.removeInteractiveTarget(t._path),delete this._layers[h(t)]},_updatePath:function(t){t._project(),t._update()},_updateStyle:function(t){var e=t._path,t=t.options;e&&(t.stroke?(e.setAttribute("stroke",t.color),e.setAttribute("stroke-opacity",t.opacity),e.setAttribute("stroke-width",t.weight),e.setAttribute("stroke-linecap",t.lineCap),e.setAttribute("stroke-linejoin",t.lineJoin),t.dashArray?e.setAttribute("stroke-dasharray",t.dashArray):e.removeAttribute("stroke-dasharray"),t.dashOffset?e.setAttribute("stroke-dashoffset",t.dashOffset):e.removeAttribute("stroke-dashoffset")):e.setAttribute("stroke","none"),t.fill?(e.setAttribute("fill",t.fillColor||t.color),e.setAttribute("fill-opacity",t.fillOpacity),e.setAttribute("fill-rule",t.fillRule||"evenodd")):e.setAttribute("fill","none"))},_updatePoly:function(t,e){this._setPath(t,dt(t._parts,e))},_updateCircle:function(t){var e=t._point,i=Math.max(Math.round(t._radius),1),n="a"+i+","+(Math.max(Math.round(t._radiusY),1)||i)+" 0 1,0 ",e=t._empty()?"M0 0":"M"+(e.x-i)+","+e.y+n+2*i+",0 "+n+2*-i+",0 ";this._setPath(t,e)},_setPath:function(t,e){t._path.setAttribute("d",e)},_bringToFront:function(t){fe(t._path)},_bringToBack:function(t){ge(t._path)}});function Ki(t){return b.svg||b.vml?new Gi(t):null}b.vml&&Gi.include(zt),A.include({getRenderer:function(t){t=(t=t.options.renderer||this._getPaneRenderer(t.options.pane)||this.options.renderer||this._renderer)||(this._renderer=this._createRenderer());return this.hasLayer(t)||this.addLayer(t),t},_getPaneRenderer:function(t){var e;return"overlayPane"!==t&&void 0!==t&&(void 0===(e=this._paneRenderers[t])&&(e=this._createRenderer({pane:t}),this._paneRenderers[t]=e),e)},_createRenderer:function(t){return this.options.preferCanvas&&Ui(t)||Ki(t)}});var Yi=xi.extend({initialize:function(t,e){xi.prototype.initialize.call(this,this._boundsToLatLngs(t),e)},setBounds:function(t){return this.setLatLngs(this._boundsToLatLngs(t))},_boundsToLatLngs:function(t){return[(t=g(t)).getSouthWest(),t.getNorthWest(),t.getNorthEast(),t.getSouthEast()]}});Gi.create=qi,Gi.pointsToPath=dt,wi.geometryToLayer=bi,wi.coordsToLatLng=Li,wi.coordsToLatLngs=Ti,wi.latLngToCoords=Mi,wi.latLngsToCoords=zi,wi.getFeature=Ci,wi.asFeature=Zi,A.mergeOptions({boxZoom:!0});var _t=n.extend({initialize:function(t){this._map=t,this._container=t._container,this._pane=t._panes.overlayPane,this._resetStateTimeout=0,t.on("unload",this._destroy,this)},addHooks:function(){S(this._container,"mousedown",this._onMouseDown,this)},removeHooks:function(){k(this._container,"mousedown",this._onMouseDown,this)},moved:function(){return this._moved},_destroy:function(){T(this._pane),delete this._pane},_resetState:function(){this._resetStateTimeout=0,this._moved=!1},_clearDeferredResetState:function(){0!==this._resetStateTimeout&&(clearTimeout(this._resetStateTimeout),this._resetStateTimeout=0)},_onMouseDown:function(t){if(!t.shiftKey||1!==t.which&&1!==t.button)return!1;this._clearDeferredResetState(),this._resetState(),re(),Le(),this._startPoint=this._map.mouseEventToContainerPoint(t),S(document,{contextmenu:Re,mousemove:this._onMouseMove,mouseup:this._onMouseUp,keydown:this._onKeyDown},this)},_onMouseMove:function(t){this._moved||(this._moved=!0,this._box=P("div","leaflet-zoom-box",this._container),M(this._container,"leaflet-crosshair"),this._map.fire("boxzoomstart")),this._point=this._map.mouseEventToContainerPoint(t);var t=new f(this._point,this._startPoint),e=t.getSize();Z(this._box,t.min),this._box.style.width=e.x+"px",this._box.style.height=e.y+"px"},_finish:function(){this._moved&&(T(this._box),z(this._container,"leaflet-crosshair")),ae(),Te(),k(document,{contextmenu:Re,mousemove:this._onMouseMove,mouseup:this._onMouseUp,keydown:this._onKeyDown},this)},_onMouseUp:function(t){1!==t.which&&1!==t.button||(this._finish(),this._moved&&(this._clearDeferredResetState(),this._resetStateTimeout=setTimeout(a(this._resetState,this),0),t=new s(this._map.containerPointToLatLng(this._startPoint),this._map.containerPointToLatLng(this._point)),this._map.fitBounds(t).fire("boxzoomend",{boxZoomBounds:t})))},_onKeyDown:function(t){27===t.keyCode&&(this._finish(),this._clearDeferredResetState(),this._resetState())}}),Ct=(A.addInitHook("addHandler","boxZoom",_t),A.mergeOptions({doubleClickZoom:!0}),n.extend({addHooks:function(){this._map.on("dblclick",this._onDoubleClick,this)},removeHooks:function(){this._map.off("dblclick",this._onDoubleClick,this)},_onDoubleClick:function(t){var e=this._map,i=e.getZoom(),n=e.options.zoomDelta,i=t.originalEvent.shiftKey?i-n:i+n;"center"===e.options.doubleClickZoom?e.setZoom(i):e.setZoomAround(t.containerPoint,i)}})),Zt=(A.addInitHook("addHandler","doubleClickZoom",Ct),A.mergeOptions({dragging:!0,inertia:!0,inertiaDeceleration:3400,inertiaMaxSpeed:1/0,easeLinearity:.2,worldCopyJump:!1,maxBoundsViscosity:0}),n.extend({addHooks:function(){var t;this._draggable||(t=this._map,this._draggable=new Xe(t._mapPane,t._container),this._draggable.on({dragstart:this._onDragStart,drag:this._onDrag,dragend:this._onDragEnd},this),this._draggable.on("predrag",this._onPreDragLimit,this),t.options.worldCopyJump&&(this._draggable.on("predrag",this._onPreDragWrap,this),t.on("zoomend",this._onZoomEnd,this),t.whenReady(this._onZoomEnd,this))),M(this._map._container,"leaflet-grab leaflet-touch-drag"),this._draggable.enable(),this._positions=[],this._times=[]},removeHooks:function(){z(this._map._container,"leaflet-grab"),z(this._map._container,"leaflet-touch-drag"),this._draggable.disable()},moved:function(){return this._draggable&&this._draggable._moved},moving:function(){return this._draggable&&this._draggable._moving},_onDragStart:function(){var t,e=this._map;e._stop(),this._map.options.maxBounds&&this._map.options.maxBoundsViscosity?(t=g(this._map.options.maxBounds),this._offsetLimit=_(this._map.latLngToContainerPoint(t.getNorthWest()).multiplyBy(-1),this._map.latLngToContainerPoint(t.getSouthEast()).multiplyBy(-1).add(this._map.getSize())),this._viscosity=Math.min(1,Math.max(0,this._map.options.maxBoundsViscosity))):this._offsetLimit=null,e.fire("movestart").fire("dragstart"),e.options.inertia&&(this._positions=[],this._times=[])},_onDrag:function(t){var e,i;this._map.options.inertia&&(e=this._lastTime=+new Date,i=this._lastPos=this._draggable._absPos||this._draggable._newPos,this._positions.push(i),this._times.push(e),this._prunePositions(e)),this._map.fire("move",t).fire("drag",t)},_prunePositions:function(t){for(;1<this._positions.length&&50<t-this._times[0];)this._positions.shift(),this._times.shift()},_onZoomEnd:function(){var t=this._map.getSize().divideBy(2),e=this._map.latLngToLayerPoint([0,0]);this._initialWorldOffset=e.subtract(t).x,this._worldWidth=this._map.getPixelWorldBounds().getSize().x},_viscousLimit:function(t,e){return t-(t-e)*this._viscosity},_onPreDragLimit:function(){var t,e;this._viscosity&&this._offsetLimit&&(t=this._draggable._newPos.subtract(this._draggable._startPos),e=this._offsetLimit,t.x<e.min.x&&(t.x=this._viscousLimit(t.x,e.min.x)),t.y<e.min.y&&(t.y=this._viscousLimit(t.y,e.min.y)),t.x>e.max.x&&(t.x=this._viscousLimit(t.x,e.max.x)),t.y>e.max.y&&(t.y=this._viscousLimit(t.y,e.max.y)),this._draggable._newPos=this._draggable._startPos.add(t))},_onPreDragWrap:function(){var t=this._worldWidth,e=Math.round(t/2),i=this._initialWorldOffset,n=this._draggable._newPos.x,o=(n-e+i)%t+e-i,n=(n+e+i)%t-e-i,t=Math.abs(o+i)<Math.abs(n+i)?o:n;this._draggable._absPos=this._draggable._newPos.clone(),this._draggable._newPos.x=t},_onDragEnd:function(t){var e,i,n,o,s=this._map,r=s.options,a=!r.inertia||t.noInertia||this._times.length<2;s.fire("dragend",t),!a&&(this._prunePositions(+new Date),t=this._lastPos.subtract(this._positions[0]),a=(this._lastTime-this._times[0])/1e3,e=r.easeLinearity,a=(t=t.multiplyBy(e/a)).distanceTo([0,0]),i=Math.min(r.inertiaMaxSpeed,a),t=t.multiplyBy(i/a),n=i/(r.inertiaDeceleration*e),(o=t.multiplyBy(-n/2).round()).x||o.y)?(o=s._limitOffset(o,s.options.maxBounds),x(function(){s.panBy(o,{duration:n,easeLinearity:e,noMoveStart:!0,animate:!0})})):s.fire("moveend")}})),St=(A.addInitHook("addHandler","dragging",Zt),A.mergeOptions({keyboard:!0,keyboardPanDelta:80}),n.extend({keyCodes:{left:[37],right:[39],down:[40],up:[38],zoomIn:[187,107,61,171],zoomOut:[189,109,54,173]},initialize:function(t){this._map=t,this._setPanDelta(t.options.keyboardPanDelta),this._setZoomDelta(t.options.zoomDelta)},addHooks:function(){var t=this._map._container;t.tabIndex<=0&&(t.tabIndex="0"),S(t,{focus:this._onFocus,blur:this._onBlur,mousedown:this._onMouseDown},this),this._map.on({focus:this._addHooks,blur:this._removeHooks},this)},removeHooks:function(){this._removeHooks(),k(this._map._container,{focus:this._onFocus,blur:this._onBlur,mousedown:this._onMouseDown},this),this._map.off({focus:this._addHooks,blur:this._removeHooks},this)},_onMouseDown:function(){var t,e,i;this._focused||(i=document.body,t=document.documentElement,e=i.scrollTop||t.scrollTop,i=i.scrollLeft||t.scrollLeft,this._map._container.focus(),window.scrollTo(i,e))},_onFocus:function(){this._focused=!0,this._map.fire("focus")},_onBlur:function(){this._focused=!1,this._map.fire("blur")},_setPanDelta:function(t){for(var e=this._panKeys={},i=this.keyCodes,n=0,o=i.left.length;n<o;n++)e[i.left[n]]=[-1*t,0];for(n=0,o=i.right.length;n<o;n++)e[i.right[n]]=[t,0];for(n=0,o=i.down.length;n<o;n++)e[i.down[n]]=[0,t];for(n=0,o=i.up.length;n<o;n++)e[i.up[n]]=[0,-1*t]},_setZoomDelta:function(t){for(var e=this._zoomKeys={},i=this.keyCodes,n=0,o=i.zoomIn.length;n<o;n++)e[i.zoomIn[n]]=t;for(n=0,o=i.zoomOut.length;n<o;n++)e[i.zoomOut[n]]=-t},_addHooks:function(){S(document,"keydown",this._onKeyDown,this)},_removeHooks:function(){k(document,"keydown",this._onKeyDown,this)},_onKeyDown:function(t){if(!(t.altKey||t.ctrlKey||t.metaKey)){var e,i,n=t.keyCode,o=this._map;if(n in this._panKeys)o._panAnim&&o._panAnim._inProgress||(i=this._panKeys[n],t.shiftKey&&(i=m(i).multiplyBy(3)),o.options.maxBounds&&(i=o._limitOffset(m(i),o.options.maxBounds)),o.options.worldCopyJump?(e=o.wrapLatLng(o.unproject(o.project(o.getCenter()).add(i))),o.panTo(e)):o.panBy(i));else if(n in this._zoomKeys)o.setZoom(o.getZoom()+(t.shiftKey?3:1)*this._zoomKeys[n]);else{if(27!==n||!o._popup||!o._popup.options.closeOnEscapeKey)return;o.closePopup()}Re(t)}}})),Et=(A.addInitHook("addHandler","keyboard",St),A.mergeOptions({scrollWheelZoom:!0,wheelDebounceTime:40,wheelPxPerZoomLevel:60}),n.extend({addHooks:function(){S(this._map._container,"wheel",this._onWheelScroll,this),this._delta=0},removeHooks:function(){k(this._map._container,"wheel",this._onWheelScroll,this)},_onWheelScroll:function(t){var e=He(t),i=this._map.options.wheelDebounceTime,e=(this._delta+=e,this._lastMousePos=this._map.mouseEventToContainerPoint(t),this._startTime||(this._startTime=+new Date),Math.max(i-(+new Date-this._startTime),0));clearTimeout(this._timer),this._timer=setTimeout(a(this._performZoom,this),e),Re(t)},_performZoom:function(){var t=this._map,e=t.getZoom(),i=this._map.options.zoomSnap||0,n=(t._stop(),this._delta/(4*this._map.options.wheelPxPerZoomLevel)),n=4*Math.log(2/(1+Math.exp(-Math.abs(n))))/Math.LN2,i=i?Math.ceil(n/i)*i:n,n=t._limitZoom(e+(0<this._delta?i:-i))-e;this._delta=0,this._startTime=null,n&&("center"===t.options.scrollWheelZoom?t.setZoom(e+n):t.setZoomAround(this._lastMousePos,e+n))}})),kt=(A.addInitHook("addHandler","scrollWheelZoom",Et),A.mergeOptions({tapHold:b.touchNative&&b.safari&&b.mobile,tapTolerance:15}),n.extend({addHooks:function(){S(this._map._container,"touchstart",this._onDown,this)},removeHooks:function(){k(this._map._container,"touchstart",this._onDown,this)},_onDown:function(t){var e;clearTimeout(this._holdTimeout),1===t.touches.length&&(e=t.touches[0],this._startPos=this._newPos=new p(e.clientX,e.clientY),this._holdTimeout=setTimeout(a(function(){this._cancel(),this._isTapValid()&&(S(document,"touchend",O),S(document,"touchend touchcancel",this._cancelClickPrevent),this._simulateEvent("contextmenu",e))},this),600),S(document,"touchend touchcancel contextmenu",this._cancel,this),S(document,"touchmove",this._onMove,this))},_cancelClickPrevent:function t(){k(document,"touchend",O),k(document,"touchend touchcancel",t)},_cancel:function(){clearTimeout(this._holdTimeout),k(document,"touchend touchcancel contextmenu",this._cancel,this),k(document,"touchmove",this._onMove,this)},_onMove:function(t){t=t.touches[0];this._newPos=new p(t.clientX,t.clientY)},_isTapValid:function(){return this._newPos.distanceTo(this._startPos)<=this._map.options.tapTolerance},_simulateEvent:function(t,e){t=new MouseEvent(t,{bubbles:!0,cancelable:!0,view:window,screenX:e.screenX,screenY:e.screenY,clientX:e.clientX,clientY:e.clientY});t._simulated=!0,e.target.dispatchEvent(t)}})),Ot=(A.addInitHook("addHandler","tapHold",kt),A.mergeOptions({touchZoom:b.touch,bounceAtZoomLimits:!0}),n.extend({addHooks:function(){M(this._map._container,"leaflet-touch-zoom"),S(this._map._container,"touchstart",this._onTouchStart,this)},removeHooks:function(){z(this._map._container,"leaflet-touch-zoom"),k(this._map._container,"touchstart",this._onTouchStart,this)},_onTouchStart:function(t){var e,i,n=this._map;!t.touches||2!==t.touches.length||n._animatingZoom||this._zooming||(e=n.mouseEventToContainerPoint(t.touches[0]),i=n.mouseEventToContainerPoint(t.touches[1]),this._centerPoint=n.getSize()._divideBy(2),this._startLatLng=n.containerPointToLatLng(this._centerPoint),"center"!==n.options.touchZoom&&(this._pinchStartLatLng=n.containerPointToLatLng(e.add(i)._divideBy(2))),this._startDist=e.distanceTo(i),this._startZoom=n.getZoom(),this._moved=!1,this._zooming=!0,n._stop(),S(document,"touchmove",this._onTouchMove,this),S(document,"touchend touchcancel",this._onTouchEnd,this),O(t))},_onTouchMove:function(t){if(t.touches&&2===t.touches.length&&this._zooming){var e=this._map,i=e.mouseEventToContainerPoint(t.touches[0]),n=e.mouseEventToContainerPoint(t.touches[1]),o=i.distanceTo(n)/this._startDist;if(this._zoom=e.getScaleZoom(o,this._startZoom),!e.options.bounceAtZoomLimits&&(this._zoom<e.getMinZoom()&&o<1||this._zoom>e.getMaxZoom()&&1<o)&&(this._zoom=e._limitZoom(this._zoom)),"center"===e.options.touchZoom){if(this._center=this._startLatLng,1==o)return}else{i=i._add(n)._divideBy(2)._subtract(this._centerPoint);if(1==o&&0===i.x&&0===i.y)return;this._center=e.unproject(e.project(this._pinchStartLatLng,this._zoom).subtract(i),this._zoom)}this._moved||(e._moveStart(!0,!1),this._moved=!0),r(this._animRequest);n=a(e._move,e,this._center,this._zoom,{pinch:!0,round:!1},void 0);this._animRequest=x(n,this,!0),O(t)}},_onTouchEnd:function(){this._moved&&this._zooming?(this._zooming=!1,r(this._animRequest),k(document,"touchmove",this._onTouchMove,this),k(document,"touchend touchcancel",this._onTouchEnd,this),this._map.options.zoomAnimation?this._map._animateZoom(this._center,this._map._limitZoom(this._zoom),!0,this._map.options.zoomSnap):this._map._resetView(this._center,this._map._limitZoom(this._zoom))):this._zooming=!1}})),Xi=(A.addInitHook("addHandler","touchZoom",Ot),A.BoxZoom=_t,A.DoubleClickZoom=Ct,A.Drag=Zt,A.Keyboard=St,A.ScrollWheelZoom=Et,A.TapHold=kt,A.TouchZoom=Ot,t.Bounds=f,t.Browser=b,t.CRS=ot,t.Canvas=Fi,t.Circle=vi,t.CircleMarker=gi,t.Class=et,t.Control=B,t.DivIcon=Ri,t.DivOverlay=Ai,t.DomEvent=mt,t.DomUtil=pt,t.Draggable=Xe,t.Evented=it,t.FeatureGroup=ci,t.GeoJSON=wi,t.GridLayer=Ni,t.Handler=n,t.Icon=di,t.ImageOverlay=Ei,t.LatLng=v,t.LatLngBounds=s,t.Layer=o,t.LayerGroup=ui,t.LineUtil=vt,t.Map=A,t.Marker=mi,t.Mixin=ft,t.Path=fi,t.Point=p,t.PolyUtil=gt,t.Polygon=xi,t.Polyline=yi,t.Popup=Bi,t.PosAnimation=Fe,t.Projection=wt,t.Rectangle=Yi,t.Renderer=Wi,t.SVG=Gi,t.SVGOverlay=Oi,t.TileLayer=Di,t.Tooltip=Ii,t.Transformation=at,t.Util=tt,t.VideoOverlay=ki,t.bind=a,t.bounds=_,t.canvas=Ui,t.circle=function(t,e,i){return new vi(t,e,i)},t.circleMarker=function(t,e){return new gi(t,e)},t.control=Ue,t.divIcon=function(t){return new Ri(t)},t.extend=l,t.featureGroup=function(t,e){return new ci(t,e)},t.geoJSON=Si,t.geoJson=Mt,t.gridLayer=function(t){return new Ni(t)},t.icon=function(t){return new di(t)},t.imageOverlay=function(t,e,i){return new Ei(t,e,i)},t.latLng=w,t.latLngBounds=g,t.layerGroup=function(t,e){return new ui(t,e)},t.map=function(t,e){return new A(t,e)},t.marker=function(t,e){return new mi(t,e)},t.point=m,t.polygon=function(t,e){return new xi(t,e)},t.polyline=function(t,e){return new yi(t,e)},t.popup=function(t,e){return new Bi(t,e)},t.rectangle=function(t,e){return new Yi(t,e)},t.setOptions=c,t.stamp=h,t.svg=Ki,t.svgOverlay=function(t,e,i){return new Oi(t,e,i)},t.tileLayer=ji,t.tooltip=function(t,e){return new Ii(t,e)},t.transformation=ht,t.version="1.9.4",t.videoOverlay=function(t,e,i){return new ki(t,e,i)},window.L);t.noConflict=function(){return window.L=Xi,this},window.L=t});
/* END VENDOR leaflet */
/* Leaflet-Instanz festhalten, unabhängig davon, was später an `window.L` hängt. */
  } catch (error) {
    console.warn("busch-map-card: Leaflet liess sich nicht laden", error);
  }
  return window.L || null;
}


/* ═══════════════════════════════════════════════════════════════════════════
 * Karten-Karte — die eingebaute `map`-Karte mit frei wählbaren Kacheln.
 *
 * Der Kniff: Diese Karte baut die Landkarte NICHT nach. Sie erzeugt Home
 * Assistants eigene `map`-Karte, hängt sie in ihren Shadow-DOM und tauscht
 * danach nur die Kachelebene aus. Alles andere — Entitäten, Zonenkreise,
 * `hours_to_show`-Spuren, Genauigkeitsringe, Personenbilder, Beschriftungen,
 * `auto_fit`, `cluster` — bleibt identisch, weil es dieselbe Karte IST.
 *
 * Nachbauen wäre der teurere Weg: 14 Optionen plus sechs Felder je Entität,
 * und bei jedem Home-Assistant-Update droht neue Abweichung.
 *
 * Der Preis ist eine Abhängigkeit von HA-Interna (`ha-map.leafletMap`).
 * Deshalb gilt: Bricht der Kniff, faellt die Karte auf HAs normale Karte mit
 * deren eigenen Kacheln zurueck — niemals auf eine leere Karte.
 * ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Kachelvorlagen. Alle ohne Schlüssel nutzbar.
 *
 * Die Quellenangabe je Vorlage ist keine Kosmetik: OpenStreetMap, CARTO, Esri
 * und OpenTopoMap verlangen sie in ihren Nutzungsbedingungen. Wer eine eigene
 * URL einträgt, traegt auch die eigene Angabe ein.
 *
 * `{r}` ersetzt Leaflet durch "@2x" nur bei `detectRetina`, sonst durch nichts
 * — das Feld darf also gefahrlos in der URL stehen.
 */
const MAP_STYLES = {
  ha: {
    name: "Home-Assistant-Standard",
    keep: true,   // Kacheln gar nicht anfassen
  },
  osm: {
    name: "OpenStreetMap",
    light: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  carto: {
    name: "CARTO Positron / Dark Matter",
    keyParam: "key",
    light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    subdomains: "abcd",
    maxZoom: 20,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  voyager: {
    name: "CARTO Voyager",
    keyParam: "key",
    light: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    dark: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png",
    subdomains: "abcd",
    maxZoom: 20,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  satellite: {
    name: "Esri Satellit",
    light: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    maxZoom: 19,
    attribution: 'Kacheln &copy; Esri — Quellen: Esri, Maxar, Earthstar Geographics und die GIS-Gemeinschaft',
  },
  topo: {
    name: "OpenTopoMap",
    light: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    subdomains: "abc",
    maxZoom: 17,
    attribution: 'Kartendaten &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="https://viewfinderpanoramas.org">SRTM</a> · Darstellung &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)',
  },
  custom: {
    name: "Eigene URL",
    custom: true,
  },
};

const MAP_CARD_DEFAULTS = { map_style: "carto" };

/** Wo der Schluessel liegt, wenn er nicht in der Karte steht.
 *
 *  Ein Kachelschluessel gehoert EINMAL ins System, nicht in jede Karte. Ein
 *  `input_text`-Helfer ist dafuer der richtige Ort: er wird einmal angelegt,
 *  gilt fuer alle Dashboards und alle Geraete, und er landet nie in diesem
 *  oeffentlichen Repo. Wer mehrere Anbieter mischt, zeigt je Karte mit
 *  `tile_api_key_entity` auf einen anderen Helfer. */
const MAP_KEY_ENTITY = "input_text.carto_api_key";

/** Eigene Leaflet-Ebene fuer den Vektorfall. Fester Name, damit ein zweiter
 *  Aufruf dieselbe Ebene wiederfindet statt eine weitere anzulegen. */
const MAP_PANE = "busch-map-tiles";

/** How long the card waits for `ha-map.leafletMap` before it leaves HA's tiles alone (M66). */
const MAP_SEARCH_MS = 10000;

/** Referrer-Regel fuer jedes Kachelbild — gesetzt am `<img>`, das schlaegt
 *  die Regel der Seite.
 *
 *  Home Assistant liefert seine Oberflaeche mit `Referrer-Policy: no-referrer`
 *  (Kopfzeile) bzw. `<meta name="referrer" content="same-origin">` aus. Beides
 *  heisst: an fremde Kachelserver geht KEIN Referer. tile.openstreetmap.org
 *  beantwortet solche Browseranfragen mit HTTP 200 und einem PNG, in das
 *  „403 Access blocked — App is not following the tile usage policy"
 *  eingebrannt ist (am 02.10.2026 nachgemessen: dieselbe Kachel ohne Referer
 *  6987 B Sperrbild, mit Referer 40083 B echte Karte). Gemeldet als
 *  „bekomme immer wieder mal diese Fehlermeldung".
 *
 *  `strict-origin-when-cross-origin` schickt nur den Ursprung (Schema, Host,
 *  Port), nie den Dashboardpfad — genug fuer die Nutzungsregel, ohne mehr
 *  preiszugeben. Leaflet 1.9 setzt die Option je Kachel (`createTile`). */
const MAP_REFERRER_POLICY = "strict-origin-when-cross-origin";

/** Eigene Optionen der Karte — alles Uebrige gehoert der eingebauten Karte. */
const MAP_OWN_KEYS = [
  "map_style", "tile_url", "tile_url_dark", "tile_attribution", "tile_max_zoom",
  "tile_api_key", "tile_api_key_entity",
];

const SCHEMA_BUSCH_MAP_CARD = [
  {
    name: "map_style",
    selector: {
      select: {
        mode: "dropdown",
        // Die Beschriftungen der Vorlagen sind Eigennamen (OpenStreetMap,
        // CARTO, Esri) und in beiden Sprachen gleich. Nur `ha` und `custom`
        // heissen anders — `buschSchemaMitTexten` ersetzt genau die beiden
        // aus `texte.map_style_ha` bzw. `texte.map_style_custom`.
        options: Object.entries(MAP_STYLES).map(([value, s]) => ({ value, label: s.name })),
      },
    },
  },
  { name: "tile_url", selector: { text: {} } },
  { name: "tile_url_dark", selector: { text: {} } },
  { name: "tile_attribution", selector: { text: {} } },
  { name: "tile_max_zoom", selector: { number: { min: 1, max: 22, step: 1, mode: "box" } } },
  { name: "tile_api_key", selector: { text: {} } },
  {
    name: "tile_api_key_entity",
    selector: { entity: { filter: { domain: ["input_text"] } } },
  },
];

const TEXTE_BUSCH_MAP_CARD = {
  de: {
    name: "Busch Landkarte",
    description: "Zeigt Personen und Orte auf der eingebauten Landkarte mit frei wählbaren Kartenkacheln.",
    labels: {
      map_style: "Kartenvorlage",
      tile_url: "Eigene Kachel-URL",
      tile_url_dark: "Eigene Kachel-URL dunkel",
      tile_attribution: "Eigene Quellenangabe",
      tile_max_zoom: "Größte Zoomstufe",
      tile_api_key: "Schlüssel",
      tile_api_key_entity: "Schlüssel-Helfer",
    },
    helpers: {
      map_style: "Welche Kacheln die Karte zeichnet. Home-Assistant-Standard lässt sie unberührt. Vorgabe: CARTO Positron / Dark Matter.",
      tile_url: "Gilt nur bei der Vorlage Eigene URL. Eine Kachel-URL mit den Platzhaltern für Zoom, Spalte und Zeile. Vorgabe: leer.",
      tile_url_dark: "Wird im dunklen Thema anstelle der hellen URL geladen. Leer heißt: die helle gilt in beiden Themen. Vorgabe: leer.",
      tile_attribution: "Die Quellenangabe unten rechts in der Karte. Die meisten Anbieter verlangen sie. Vorgabe: leer.",
      tile_max_zoom: "Die größte Zoomstufe, die die eigene Kachelquelle liefert. Gilt nur bei der Vorlage Eigene URL. Vorgabe 19.",
      tile_api_key: "Ein Kachelschlüssel nur für diese Karte. Er überschreibt den Helfer. Vorgabe: leer, dann gilt der Helfer.",
      tile_api_key_entity: "Der input_text-Helfer, in dem der Kachelschlüssel steht. Ein Eintrag genügt für alle Karten. Vorgabe: input_text.carto_api_key.",
    },
    texte: {
      laden: "Lade Karte …",
      fehlt_konfig: "busch-map-card: Konfiguration fehlt",
      map_style_ha: "Home-Assistant-Standard",
      map_style_custom: "Eigene URL",
      innenTitel: "Alles Weitere wie bei der eingebauten Karte:",
      karteFehlt: "Die eingebaute Karte ließ sich nicht erzeugen: {grund}",
      editorFehlt: "Der eingebaute Map-Editor ließ sich nicht laden — die übrigen Optionen bitte in YAML bearbeiten. Sie sind dieselben wie bei type: map.",
    },
  },
  en: {
    name: "Busch map",
    description: "Shows people and places on the built-in map with freely chosen map tiles.",
    labels: {
      map_style: "Tile preset",
      tile_url: "Own tile URL",
      tile_url_dark: "Own tile URL dark",
      tile_attribution: "Own attribution",
      tile_max_zoom: "Maximum zoom",
      tile_api_key: "Key",
      tile_api_key_entity: "Key helper",
    },
    helpers: {
      map_style: "Which tiles the map draws. Home Assistant default leaves them untouched. Default: CARTO Positron / Dark Matter.",
      tile_url: "Only used with the Own URL preset. A tile URL with the placeholders for zoom, column and row. Default: empty.",
      tile_url_dark: "Loaded instead of the light URL in the dark theme. Empty means the light one applies to both. Default: empty.",
      tile_attribution: "The attribution in the bottom right of the map. Most providers require it. Default: empty.",
      tile_max_zoom: "The highest zoom level your own tile source serves. Only used with the Own URL preset. Default 19.",
      tile_api_key: "A tile key for this card alone. It overrides the helper. Default: empty, then the helper applies.",
      tile_api_key_entity: "The input_text helper holding the tile key. One entry is enough for every card. Default: input_text.carto_api_key.",
    },
    texte: {
      laden: "Loading map …",
      fehlt_konfig: "busch-map-card: configuration is missing",
      map_style_ha: "Home Assistant default",
      map_style_custom: "Own URL",
      innenTitel: "Everything else as on the built-in card:",
      karteFehlt: "The built-in map card could not be created: {grund}",
      editorFehlt: "The built-in map editor could not be loaded — please edit the remaining options in YAML. They are the same as for type: map.",
    },
  },
};

/** Sucht ein Element durch verschachtelte Shadow-DOMs, mit Tiefenbegrenzung.
 *  Ohne Grenze laeuft die Suche auf einer grossen Oberflaeche lange. */
function queryDeepShadow(root, selector, depth = 6) {
  if (!root || depth < 0) return null;
  const direct = root.querySelector?.(selector);
  if (direct) return direct;
  const kinder = root.querySelectorAll ? root.querySelectorAll("*") : [];
  for (const kind of kinder) {
    if (kind.shadowRoot) {
      const treffer = queryDeepShadow(kind.shadowRoot, selector, depth - 1);
      if (treffer) return treffer;
    }
  }
  return null;
}

class BuschMapCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("busch-map-card-editor");
  }

  static getStubConfig(hass) {
    const person = buschStubIndex(hass).first.get("person");
    return {
      type: "custom:busch-map-card",
      entities: person ? [person] : [],
      map_style: "carto",
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._inner = null;
    this._haMap = null;
    this._layer = null;
    this._urspruenglich = null;   // Zustand vor dem Eingriff, fuer den Rueckfall
    this._dunkel = null;
    this._versuche = 0;
    this._gewarnt = false;
  }

  setConfig(config) {
    if (!config) throw buschKonfigFehler(TEXTE_BUSCH_MAP_CARD, "fehlt_konfig", null, this._hass);
    this._config = { ...MAP_CARD_DEFAULTS, ...config };
    this._inner = null;
    this._haMap = null;
    this._layer = null;
    this._build();
  }

  set hass(hass) {
    const dunkelVorher = this._dunkelJetzt();
    const schluesselVorher = this._schluessel();
    this._hass = hass;
    if (this._inner) this._inner.hass = hass;
    // Auch der Schluessel kann sich aendern — er steht in einem Helfer, den
    // der Nutzer jederzeit bearbeitet. Ohne diese Pruefung bliebe das
    // Wasserzeichen bis zum naechsten Neuladen stehen.
    if (this._layer
        && (this._dunkelJetzt() !== dunkelVorher || this._schluessel() !== schluesselVorher)) {
      this._applyTiles();
    }
  }

  getCardSize() {
    if (this._inner && typeof this._inner.getCardSize === "function") {
      return this._inner.getCardSize();
    }
    return 5;
  }

  /** Spalten in Vielfachen von 3 (Regel 3). Dieselben Masse wie bei HAs
   *  eingebauter Map-Karte: eine Landkarte unter halber Breite zeigt nichts. */
  getGridOptions() {
    return { columns: 12, rows: 4, min_columns: 6, min_rows: 3 };
  }

  /** Der Textabschnitt der geltenden Sprache. */
  get _texte() {
    return buschTexte(TEXTE_BUSCH_MAP_CARD, this._hass).texte;
  }

  /** Konfiguration fuer die eingebaute Karte: die eigenen Schluessel muessen
   *  raus, sonst reicht man ihr Felder, die sie nicht kennt. */
  _innerConfig() {
    const rest = { ...this._config };
    for (const key of MAP_OWN_KEYS) delete rest[key];
    rest.type = "map";
    return rest;
  }

  _stil() {
    const stil = MAP_STYLES[this._config.map_style] || MAP_STYLES.carto;
    if (!stil.custom) return stil;
    return {
      name: stil.name,
      light: this._config.tile_url || "",
      dark: this._config.tile_url_dark || "",
      // M69 (S9.2): Leaflet sets the attribution via innerHTML; an own attribution is plain text.
      attribution: calEscape(this._config.tile_attribution || ""),
      maxZoom: Number(this._config.tile_max_zoom) || 19,
    };
  }

  /** Der Schluessel, in dieser Reihenfolge: direkt in der Karte, sonst aus
   *  dem Helfer. So genuegt EIN Eintrag im System fuer alle Karten, und wer
   *  eine einzelne Karte anders bestuecken will, kann es trotzdem. */
  _schluessel() {
    const direkt = (this._config?.tile_api_key || "").trim();
    if (direkt) return direkt;
    const id = (this._config?.tile_api_key_entity || MAP_KEY_ENTITY).trim();
    const zustand = this._hass?.states?.[id]?.state;
    if (!zustand || zustand === "unknown" || zustand === "unavailable") return "";
    return String(zustand).trim();
  }

  _dunkelJetzt() {
    const modus = this._config?.theme_mode || "auto";
    if (modus === "dark") return true;
    if (modus === "light") return false;
    if (this._hass?.themes && typeof this._hass.themes.darkMode === "boolean") {
      return this._hass.themes.darkMode;
    }
    return !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  }

  async _build() {
    const stil = document.createElement("style");
    stil.textContent = BuschUI.cardStyles + `
        :host { display: block; position: relative; z-index: 0; }
        .zustand { overflow-wrap: anywhere; min-width: 0; }
      `;
    const wrap = document.createElement("div");
    wrap.className = "wrap";
    this.shadowRoot.replaceChildren(stil, wrap);
    // M27: until HA's map card exists, an own ha-card holds the live region (loading, then
    // error in place). HA's map card brings its own ha-card, so the shell goes on success.
    const huelle = document.createElement("ha-card");
    const kasten = buschZustand(buschZustandsRegion(document.createElement("div"), "zustand"), {
      kind: "loading", icon: "mdi:map-outline", title: this._texte.laden,
    });
    huelle.appendChild(kasten);
    wrap.appendChild(huelle);
    try {
      const helpers = await BuschUI.ha.cardHelpers();
      const inner = await helpers.createCardElement(this._innerConfig());
      this._inner = inner;
      if (this._hass) inner.hass = this._hass;
      wrap.replaceChildren(inner);
      this._sucheKarte();
    } catch (error) {
      const meldung = buschFuellen(this._texte.karteFehlt, {
        grund: error?.message || error,
      });
      // Im Regelfall bringt HAs eingebaute map-Karte ihre eigene `ha-card`
      // mit — eine zweite darum wäre ein Rahmen im Rahmen. Im FEHLERFALL
      // gibt es sie nicht, und dann bleibt die eigene Hülle stehen
      // (Regel 4: jede Karte rendert in `<ha-card>`). Der Zustandsblock setzt
      // die Meldung als Text, nie als HTML: sie kommt aus einer fremden Bibliothek.
      wrap.replaceChildren(huelle);
      buschZustand(kasten, { kind: "error", icon: "mdi:map-marker-alert-outline", title: meldung });
      kasten.classList.add("fehler");
    }
  }

  /** Die Leaflet-Instanz taucht erst auf, wenn die innere Karte gerendert hat.
   *  M66 (P20): event-driven instead of a 250 ms search loop. Wait for `ha-map` to be defined
   *  and the inner card's first update, then re-check after every DOM change below the inner
   *  card and inside `ha-map` (Leaflet builds its panes just before HA assigns `leafletMap`,
   *  hence the check one task later). The old loop stays only as fallback where
   *  MutationObserver or customElements.whenDefined are missing. */
  _sucheKarte() {
    this._sucheBeenden();
    const lauf = this._suchLauf;
    const inner = this._inner;
    const finden = () => {
      if (lauf !== this._suchLauf) return true;   // a newer build took over
      const haMap = queryDeepShadow(inner?.shadowRoot || inner, "ha-map");
      if (haMap && haMap.leafletMap) {
        this._haMap = haMap;
        if (this._applyTiles()) return true;
      }
      if (haMap?.shadowRoot && this._beobachter && !this._beobachtet.has(haMap.shadowRoot)) {
        this._beobachtet.add(haMap.shadowRoot);
        this._beobachter.observe(haMap.shadowRoot, { childList: true, subtree: true });
      }
      return false;
    };
    const Beobachter = globalThis.MutationObserver;
    const registry = globalThis.customElements;
    if (typeof Beobachter !== "function" || typeof registry?.whenDefined !== "function") {
      this._sucheSchleife(finden, lauf);
      return;
    }
    if (finden()) return;
    let geplant = null;
    const pruefen = () => {
      if (geplant !== null || lauf !== this._suchLauf) return;
      geplant = setTimeout(() => {
        geplant = null;
        if (lauf === this._suchLauf && finden()) this._sucheBeenden();
      }, 0);
    };
    this._beobachtet = new Set();
    this._beobachter = new Beobachter(pruefen);
    const wurzel = inner?.shadowRoot || inner;
    if (wurzel) {
      this._beobachtet.add(wurzel);
      this._beobachter.observe(wurzel, { childList: true, subtree: true });
    }
    registry.whenDefined("ha-map").then(() => inner?.updateComplete).then(pruefen, pruefen);
    this._suchFrist = setTimeout(() => {
      if (lauf !== this._suchLauf) return;
      if (!finden()) this._sucheAufgeben();
      this._sucheBeenden();
    }, MAP_SEARCH_MS);
  }

  /** Fallback without MutationObserver: the former loop, 40 tries every 250 ms. */
  _sucheSchleife(finden, lauf) {
    this._versuche = 0;
    const versuch = () => {
      if (lauf !== this._suchLauf) return;
      this._versuche += 1;
      if (finden()) return;
      if (this._versuche < MAP_SEARCH_MS / 250) {
        this._suchFrist = setTimeout(versuch, 250);
        return;
      }
      this._sucheAufgeben();
    };
    versuch();
  }

  /** Stops a running search (observer, deadline, loop) and starts a new generation. */
  _sucheBeenden() {
    this._suchLauf = (this._suchLauf || 0) + 1;
    this._beobachter?.disconnect();
    this._beobachter = null;
    this._beobachtet = null;
    if (this._suchFrist) clearTimeout(this._suchFrist);
    this._suchFrist = null;
  }

  _sucheAufgeben() {
    // Rueckfall: HAs Karte bleibt, wie sie ist. Kein leeres Feld.
    if (!this._gewarnt) {
      this._gewarnt = true;
      console.warn(
        "busch-map-card: `ha-map.leafletMap` nicht gefunden — die Kacheln "
        + "bleiben die von Home Assistant. Die Karte funktioniert unveraendert weiter."
      );
    }
  }

  _applyTiles() {
    const map = this._haMap?.leafletMap;
    if (!map) return false;
    const stil = this._stil();
    const dunkel = this._dunkelJetzt();
    this._dunkel = dunkel;

    if (stil.keep) {
      this._layer = null;
      return true;   // Standardvorlage: bewusst nichts anfassen
    }
    let url = (dunkel && stil.dark) ? stil.dark : stil.light;
    if (!url) return false;   // Eigene URL noch leer — HAs Kacheln stehen lassen

    // CARTO verlangt einen Schluessel. Ohne ihn liefert es zwar HTTP 200 und
    // eine gueltige PNG-Kachel — aber mit "API KEY REQUIRED" quer eingebrannt.
    // Am 06.09.2026 auf Byte-Ebene nachgemessen: derselbe Kachelpfad ergab
    // ohne Schluessel 20411 B, mit `?key=` 22692 B. Der Parameter heisst `key`;
    // `api_key` wird stillschweigend ignoriert.
    //
    // Der Schluessel steht in der KARTENKONFIGURATION, nie im Quelltext: dieses
    // Repo ist oeffentlich.
    const schluessel = this._schluessel();
    if (stil.keyParam && schluessel) {
      url += (url.includes("?") ? "&" : "?")
        + encodeURIComponent(stil.keyParam) + "=" + encodeURIComponent(schluessel);
    } else if (stil.keyParam && !this._keyGemeldet) {
      this._keyGemeldet = true;
      console.info(
        "busch-map-card: " + stil.name + " braucht einen Schluessel, sonst steht "
        + "\"API KEY REQUIRED\" in den Kacheln. Kostenlos unter "
        + "https://carto.com/basemaps/apikey. Einmal in den Helfer "
        + MAP_KEY_ENTITY + " eintragen, dann gilt er fuer alle Karten."
      );
    }

    // Vorhandene Rasterebene suchen. `setUrl` ist der schonende Weg: er
    // vermeidet, eine Ebene aus UNSERER Leaflet-Kopie in HAs Karte zu haengen.
    let raster = null;
    map.eachLayer((layer) => {
      if (!raster && typeof layer.setUrl === "function" && typeof layer.getTileUrl === "function") {
        raster = layer;
      }
    });

    if (raster) {
      if (!this._urspruenglich) {
        this._urspruenglich = {
          url: raster._url,
          attribution: raster.options.attribution,
          subdomains: raster.options.subdomains,
          maxZoom: raster.options.maxZoom,
        };
      }
      if (stil.subdomains) raster.options.subdomains = stil.subdomains;
      if (stil.maxZoom) raster.options.maxZoom = stil.maxZoom;
      // Vor `setUrl`: erst neu gezeichnete Kacheln tragen die Regel (siehe
      // MAP_REFERRER_POLICY). Bei gleicher URL zeichnet Leaflet von sich aus
      // NICHT neu — dann blieben HAs Kacheln ohne Regel stehen; deshalb beim
      // ersten Setzen das Neuzeichnen erzwingen (`noRedraw: false`).
      const regelNeu = raster.options.referrerPolicy !== MAP_REFERRER_POLICY;
      raster.options.referrerPolicy = MAP_REFERRER_POLICY;
      this._setzeQuellenangabe(map, raster, stil.attribution);
      raster.setUrl(url, regelNeu ? false : undefined);
      this._layer = raster;
    } else {
      // Keine Rasterebene: Home Assistant zeichnet die Grundkarte als
      // Vektorkarte (MapLibre). Deren URL laesst sich nicht tauschen, also
      // legen wir eine eigene Rasterebene an — dafuer liegt Leaflet oben in
      // dieser Datei.
      const L = leafletLaden();
      if (!L || !L.tileLayer) {
        if (!this._gewarnt) {
          this._gewarnt = true;
          console.warn(
            "busch-map-card: kein Leaflet verfuegbar — die Grundkarte bleibt, "
            + "wie Home Assistant sie zeichnet."
          );
        }
        this._layer = null;
        return true;
      }
      try {
        // Eigene Ebene, damit die Reihenfolge sicher stimmt: ueber der
        // Grundkarte (tilePane, 200), aber UNTER Routen (400) und Markern
        // (600) — sonst verdecken unsere Kacheln die Personen.
        if (!map.getPane(MAP_PANE)) {
          const pane = map.createPane(MAP_PANE);
          pane.style.zIndex = "250";
          pane.style.pointerEvents = "none";
          // ABER: Home Assistant flacht ALLE Leaflet-Ebenen ein —
          // `.leaflet-pane { z-index: 0 !important; }` (frontend,
          // `src/components/map/ha-map.ts`, Zeile 958 im Stand 20260826.6 =
          // HA 2026.9.1). Ein `!important` aus einem Stilblatt schlaegt die
          // Zeile oben; unsere 250 gelten dort also NICHT. Alle Ebenen liegen
          // dann auf 0 und stapeln sich einzig nach Dokumentreihenfolge —
          // und `createPane` haengt neu ganz hinten an, hinter markerPane.
          // Genau daran verschwanden die Entitaeten: die undurchsichtigen
          // Kacheln lagen ueber den Markern (v0.9.0, gemeldet 09.09.2026).
          // Deshalb wird die Ebene direkt hinter die Grundkacheln
          // einsortiert. Das stimmt in BEIDEN Faellen: mit den 250 (ueber
          // tilePane 200, unter overlayPane 400) und ohne sie, allein nach
          // Reihenfolge.
          const ueberlagerung = map.getPane("overlayPane");
          if (ueberlagerung && ueberlagerung.parentNode === pane.parentNode) {
            pane.parentNode.insertBefore(pane, ueberlagerung);
          }
        }
        // Die Vektor-Grundkarte darunter abraeumen, wenn sie sich zu erkennen
        // gibt. Gelingt das nicht, deckt unsere undurchsichtige Rasterebene
        // sie ohnehin ab — nur laeuft sie dann unnoetig weiter.
        map.eachLayer((layer) => {
          const istVektorBasis = !!(layer._glMap || layer._maplibreMap
            || typeof layer.getMaplibreMap === "function");
          if (istVektorBasis) {
            try { map.removeLayer(layer); } catch (e) { /* dann eben verdeckt */ }
          }
        });
        const neu = L.tileLayer(url, {
          pane: MAP_PANE,
          attribution: stil.attribution,
          subdomains: stil.subdomains || "abc",
          maxZoom: stil.maxZoom || 19,
          referrerPolicy: MAP_REFERRER_POLICY,
        });
        neu.addTo(map);
        this._layer = neu;
      } catch (error) {
        console.warn("busch-map-card: eigene Kachelebene fehlgeschlagen", error);
        this._layer = null;
        return false;
      }
    }

    // HAs Dunkelmodus-Filter abschalten: echte dunkle Kacheln brauchen keine
    // Invertierung, und beides zusammen ergibt Matsch. Nur wenn wir die
    // Kacheln wirklich getauscht haben.
    if (this._inner && this._layer) {
      this._inner.style.setProperty("--map-filter", "none");
    }
    return true;
  }

  _setzeQuellenangabe(map, layer, text) {
    if (!text) return;
    const control = map.attributionControl;
    if (control) {
      if (layer.options.attribution) {
        try { control.removeAttribution(layer.options.attribution); } catch (e) { /* egal */ }
      }
      try { control.addAttribution(text); } catch (e) { /* egal */ }
    }
    layer.options.attribution = text;
  }
}

class BuschMapCardEditor extends BuschEditorBase {
  setConfig(config) {
    if (!this._acceptConfig(config || {})) return;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  async _render() {
    if (!this._hass || !this._config) return;
    if (!this._aufgebaut) {
      this._aufgebaut = true;
      this._form = BuschUI.ha.form();
      this._form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        const merged = { ...this._config, ...event.detail.value };
        for (const [key, value] of Object.entries(MAP_CARD_DEFAULTS)) {
          if (merged[key] === value) delete merged[key];
        }
        this._emit(merged);
      });
      this.appendChild(this._form);

      this._hinweis = document.createElement("div");
      this._hinweis.style.cssText = "margin:var(--ha-space-3,12px) 0 var(--ha-space-1,4px);font-size:var(--ha-font-size-s,12px);opacity:.7;";
      this.appendChild(this._hinweis);
      this._innenBehaelter = document.createElement("div");
      this.appendChild(this._innenBehaelter);
      this._baueInnenEditor();
    }
    // M48: schema and label functions once per language, data and the inner editor's config once per
    // config; a foreign update only passes hass.
    const sprache = buschSprache(this._hass);
    if (this._formSprache !== sprache) {
      this._formSprache = sprache;
      const texte = buschTexte(TEXTE_BUSCH_MAP_CARD, this._hass);
      this._texte = texte.texte;
      this._form.schema = buschSchemaMitTexten(SCHEMA_BUSCH_MAP_CARD, texte);
      this._form.computeLabel = (s) => texte.labels[s.name] || s.name;
      this._form.computeHelper = (s) => texte.helpers[s.name] || "";
      this._hinweis.textContent = texte.texte.innenTitel;
    }
    this._form.hass = this._hass;
    if (this._formDaten !== this._config) {
      this._formDaten = this._config;
      this._form.data = { ...MAP_CARD_DEFAULTS, ...this._config };
    }
    if (this._innen) {
      this._innen.hass = this._hass;
      if (this._innenDaten !== this._config) {
        this._innenDaten = this._config;
        this._innen.setConfig(this._innerConfig());
      }
    }
  }

  _innerConfig() {
    const rest = { ...this._config };
    for (const key of MAP_OWN_KEYS) delete rest[key];
    rest.type = "map";
    return rest;
  }

  /** Home Assistants eigenen Map-Editor einbetten. Klappt das nicht, bleibt
   *  ein ehrlicher Hinweis statt eines halben Formulars. */
  async _baueInnenEditor() {
    try {
      const helpers = await BuschUI.ha.cardHelpers();
      // Mit der ECHTEN Konfiguration erzeugen, nicht mit `entities: []`: HAs
      // Map-Karte lehnt eine Konfiguration ohne Entitaeten ab, und der ganze
      // Editor fiel deshalb auf den Hinweistext zurueck. Am 06.09.2026 im
      // Screenshot des Nutzers gesehen.
      let karte = null;
      for (const versuch of [this._innerConfig(), { type: "map", entities: ["zone.home"] }]) {
        try {
          karte = await helpers.createCardElement(versuch);
          break;
        } catch (e) { /* naechster Versuch */ }
      }
      // Internal only: the catch below shows `texte.editorFehlt` instead.
      if (!karte) throw new Error("built-in map card could not be created");
      const editor = await karte.constructor.getConfigElement();
      editor.hass = this._hass;
      this._innenDaten = this._config;
      editor.setConfig(this._innerConfig());
      editor.addEventListener("config-changed", (event) => {
        event.stopPropagation();
        const innen = { ...(event.detail?.config || {}) };
        delete innen.type;
        const eigene = {};
        for (const key of MAP_OWN_KEYS) {
          if (this._config[key] !== undefined) eigene[key] = this._config[key];
        }
        this._emit({ type: this._config.type, ...innen, ...eigene });
      });
      this._innen = editor;
      this._innenBehaelter.appendChild(editor);
    } catch (error) {
      const kasten = document.createElement("div");
      kasten.style.cssText = "font-size:var(--ha-font-size-s,12px);opacity:.7;overflow-wrap:anywhere;";
      kasten.textContent = (this._texte || TEXTE_BUSCH_MAP_CARD.de.texte).editorFehlt;
      this._innenBehaelter.textContent = "";
      this._innenBehaelter.appendChild(kasten);
    }
  }

  _emit(config) {
    this._publishConfig(config);
  }
}


const waehlerLandkarte = buschTexte(TEXTE_BUSCH_MAP_CARD);

BuschUI.register("busch-map-card", BuschMapCard, {
  type: "busch-map-card",
  name: waehlerLandkarte.name,
  description: waehlerLandkarte.description,
  preview: false,
  documentationURL: "https://github.com/luukkii123/ha-busch-cards",
});
BuschUI.register("busch-map-card-editor", BuschMapCardEditor);

/* ────────────────────────────────────────────────────────────────────────────
 * busch-device-card — eine Entität, ihr ganzes Gerät
 *
 * Spec: docs/superpowers/specs/2026-09-09-geraetekarte-design.md
 *
 * Alles, was die Karte über Geräte weiß, steht schon im `hass`-Objekt:
 * `hass.entities` (Registereinträge mit `device_id`, `labels`, `hidden`,
 * `entity_category`, `platform`), `hass.devices`, `hass.areas`. Belegt am
 * Frontend-Quelltext (`src/data/entity/entity_registry.ts`,
 * `src/data/device/device_registry.ts`) am 09.09.2026. Nur die Label-NAMEN
 * kommen per WebSocket (`config/label_registry/list`).
 *
 * Bedienelement und Entitätenzeilen zeichnet HA selbst — über
 * `window.loadCardHelpers()`: `createCardElement({type:"tile", …})` und
 * `createRowElement({entity})`. Diese Datei zeichnet nur Kopfzeile, Chips und
 * Gruppenköpfe. Namensraum: `dev` / `DEV_`.
 * ──────────────────────────────────────────────────────────────────────── */

const DEV_GRUPPEN_WERTE = ["control", "sensor", "config", "diagnostic"];

/** Die Aktionen, die Home Assistant selbst übersetzt. `assist` fehlt
 *  bewusst — sein Dialog kommt über einen bundle-internen Import, an den
 *  eine Karte nicht herankommt (Spec 0.11.0, Abschnitt 2). */
const DEV_HA_AKTIONEN = ["more-info", "toggle", "navigate", "url", "perform-action", "none"];

/** Die Art einer Kopfzeilen-Geste im Editor. `ha` heißt: HAs eigener
 *  Aktionseditor entscheidet, was drinsteht. */
const DEV_ARTEN = ["expand", "device-page", "ha"];

const DEV_STANDARD = {
  title: "",
  template: "auto",
  labels: [],
  labels_hide: [],
  groups: ["control", "sensor", "config", "diagnostic"],
  groups_open: ["control"],
  quick_controls: false,
  display_mode: "auto",
  image: "",
  icon: "",
  show_subtitle: true,
  start_expanded: false,
  tap_action: { action: "expand" },
  hold_action: { action: "more-info" },
  row_tap_action: { action: "more-info" },
  row_hold_action: { action: "none" },
};

/**
 * Eine Aktion in HAs Objektform bringen.
 *
 * `altPfad` ist das `navigation_path` aus einer Konfiguration vor `0.11.0`,
 * wo der Pfad neben der Aktion stand statt in ihr.
 */
function devAktionNormalisieren(wert, altPfad) {
  if (wert === undefined || wert === null) return undefined;
  const a = typeof wert === "string" ? { action: wert } : { ...wert };
  if (!a.action || typeof a.action !== "string") return undefined;
  if (a.action === "call-service") {
    a.action = "perform-action";
    if (a.service && !a.perform_action) a.perform_action = a.service;
    if (a.service_data && !a.data) a.data = a.service_data;
    delete a.service;
    delete a.service_data;
  }
  if (a.action === "navigate" && !a.navigation_path && altPfad) a.navigation_path = altPfad;
  return a;
}

/**
 * Eine Konfiguration aus `0.10.x` auf die Form von `0.11.0` bringen.
 * **Idempotent** — ein zweiter Durchlauf ändert nichts mehr.
 */
function devMigriereKonfig(config) {
  const k = { ...(config || {}) };
  for (const feld of ["tap_action", "hold_action", "row_tap_action", "row_hold_action"]) {
    const a = devAktionNormalisieren(k[feld], k.navigation_path);
    if (a === undefined) delete k[feld];
    else k[feld] = a;
  }
  delete k.navigation_path;
  if (k.show_config !== undefined || k.show_diagnostic !== undefined) {
    const vorhanden = Array.isArray(k.groups) ? k.groups : DEV_GRUPPEN_WERTE;
    const weg = [];
    if (k.show_config === false) weg.push("config");
    if (k.show_diagnostic === false) weg.push("diagnostic");
    k.groups = DEV_GRUPPEN_WERTE.filter((g) => vorhanden.includes(g) && !weg.includes(g));
    delete k.show_config;
    delete k.show_diagnostic;
  }
  return k;
}

/** Welche Art hat diese Aktion im Editor? */
function devArtVon(aktion) {
  const a = aktion && aktion.action;
  return a === "expand" || a === "device-page" ? a : "ha";
}

/** Der Kontext, in dem eine Aktion läuft. */
function devKontext(entityId, geraet, bereich) {
  return {
    entity: entityId || "",
    device: (geraet && geraet.id) || "",
    area: (bereich && (bereich.area_id || bereich.id)) || "",
  };
}

/**
 * Drei Platzhalter, rekursiv in jeder Zeichenkette ersetzt. **Kein Jinja.**
 * Was nicht auf dieses Muster passt, bleibt wörtlich stehen — so sieht der
 * Nutzer im Dienstaufruf, dass sein Ausdruck nicht gegriffen hat.
 */
function devPlatzhalterErsetzen(wert, kontext) {
  if (typeof wert === "string") {
    return wert.replace(/\{\{\s*(entity|device|area)\s*\}\}/g, (ganz, name) => {
      const w = kontext[name];
      return w === undefined || w === null ? ganz : String(w);
    });
  }
  if (Array.isArray(wert)) return wert.map((x) => devPlatzhalterErsetzen(x, kontext));
  if (wert && typeof wert === "object") {
    const aus = {};
    for (const schluessel of Object.keys(wert)) {
      aus[schluessel] = devPlatzhalterErsetzen(wert[schluessel], kontext);
    }
    return aus;
  }
  return wert;
}

/** Ein leeres Ziel füllt sich mit der Entität des Kontexts. */
function devZielFuellen(aktion, kontext) {
  if (!aktion || aktion.action !== "perform-action") return aktion;
  const ziel = aktion.target;
  const leer = !ziel || (typeof ziel === "object" && Object.keys(ziel).length === 0);
  if (!leer || !kontext.entity) return aktion;
  return { ...aktion, target: { entity_id: kontext.entity } };
}

/** So navigiert Home Assistant selbst (`src/common/navigate.ts`). */
function devNavigiere(pfad) {
  history.pushState(null, "", pfad);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}

/**
 * Die einzige Stelle, die eine Aktion ausführt — für Kopfzeile und Zeilen.
 * `karte` darf fehlen; dann entfallen die Wege, die sie brauchen.
 */
/** M74 (F11): the keyboard way to a hold action, Shift+Enter or the context menu key. Never
 *  inside a text field (the event's own origin, also across shadow roots) and not on key repeat. */
function devHalteTaste(e) {
  if (e.repeat || !((e.key === "Enter" && e.shiftKey) || e.key === "ContextMenu")) return false;
  const quelle = (typeof e.composedPath === "function" && e.composedPath()[0]) || e.target;
  const tag = String(quelle?.tagName || "").toUpperCase();
  return !(tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || quelle?.isContentEditable);
}

/** Whether an action does anything; `none` leaves the key to the browser. */
function devHatAktion(aktion) {
  return !!(aktion && aktion.action && aktion.action !== "none");
}

function devFuehreAus(karte, hass, aktion, kontext) {
  const art = aktion && aktion.action;
  if (!art || art === "none") return;

  if (art === "expand") {
    if (karte && typeof karte._umschalten === "function") karte._umschalten();
    return;
  }
  if (art === "device-page") {
    if (kontext.device) devNavigiere(`/config/devices/device/${kontext.device}`);
    return;
  }
  if (art === "more-info") {
    if (!kontext.entity || !karte) return;
    karte.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId: kontext.entity }, bubbles: true, composed: true,
    }));
    return;
  }
  if (art === "toggle") {
    // Sent at once; the executor turns a synchronous throw into a rejection.
    // Toggle keeps no optimistic state, the card only shows the error.
    if (kontext.entity && hass) {
      new Promise((ok) => ok(hass.callService("homeassistant", "toggle", { entity_id: kontext.entity })))
        .catch((fehler) => {
          if (karte && typeof karte._zeigeDienstFehler === "function") karte._zeigeDienstFehler(fehler);
        });
    }
    return;
  }
  if (art === "navigate") {
    if (aktion.navigation_path) devNavigiere(aktion.navigation_path);
    return;
  }
  if (art === "url") {
    if (aktion.url_path && typeof window !== "undefined" && typeof window.open === "function") {
      window.open(aktion.url_path, "_blank", "noreferrer");
    }
    return;
  }
  if (art === "perform-action") {
    const voll = String(aktion.perform_action || "");
    const punkt = voll.indexOf(".");
    if (punkt <= 0 || punkt === voll.length - 1) {
      console.warn(`busch-device-card: perform-action ohne gültigen Dienst: "${voll}"`);
      return;
    }
    if (!hass || typeof hass.callService !== "function") return;
    const gefuellt = devZielFuellen(aktion, kontext);
    const daten = devPlatzhalterErsetzen(gefuellt.data || {}, kontext);
    const ziel = gefuellt.target ? devPlatzhalterErsetzen(gefuellt.target, kontext) : undefined;
    Promise.resolve()
      .then(() => hass.callService(voll.slice(0, punkt), voll.slice(punkt + 1), daten, ziel))
      .catch((fehler) => {
        if (karte && typeof karte._zeigeDienstFehler === "function") karte._zeigeDienstFehler(fehler);
      });
  }
}

/**
 * Vorlage → Features der Tile-Karte (Spec Abschnitt 4). Die Typnamen stehen
 * in `src/panels/lovelace/card-features/types.ts`. Ein Feature, das die
 * Domain nicht unterstützt oder das die HA-Version nicht kennt, rendert HA
 * leer — die Karte prüft das nicht selbst.
 */
const DEV_VORLAGEN = {
  light: { domains: ["light"], features: [{ type: "light-brightness" }] },
  climate: {
    domains: ["climate"],
    features: [{ type: "target-temperature" }, { type: "climate-hvac-modes" }],
  },
  cover: {
    domains: ["cover"],
    features: [{ type: "cover-open-close" }, { type: "cover-position" }],
  },
  fan: { domains: ["fan"], features: [{ type: "fan-speed" }] },
  media: { domains: ["media_player"], features: [{ type: "media-player-volume-slider" }] },
  lock: { domains: ["lock"], features: [{ type: "lock-commands" }] },
  switch: { domains: ["switch", "input_boolean"], features: [{ type: "toggle" }] },
  generic: { domains: [], features: [] },
};

function devFilterKonfig(filter) {
  if(filter===undefined)return undefined;
  if(!filter||typeof filter!=='object'||Array.isArray(filter)||Object.keys(filter).some(k=>!['include','exclude'].includes(k)))throw buschKonfigFehler(TEXTE_BUSCH_DEVICE_CARD,'filter_struktur');
  const validate=rule=>{
    if(!rule||typeof rule!=='object'||Array.isArray(rule))throw buschKonfigFehler(TEXTE_BUSCH_DEVICE_CARD,'filter_regel');
    for(const [raw,value]of Object.entries(rule)){
      const key=raw.trim().split(' ')[0];
      if(!BUSCH_DEVICE_FILTER_RULES.includes(key))throw buschKonfigFehler(TEXTE_BUSCH_DEVICE_CARD,'filter_unbekannt',{key});
      if(key==='and'||key==='or'){if(!Array.isArray(value))throw buschKonfigFehler(TEXTE_BUSCH_DEVICE_CARD,'filter_undoder');value.forEach(validate);}
      if(key==='not')validate(value);
      if(key==='attributes'&&(!value||typeof value!=='object'||Array.isArray(value)))throw buschKonfigFehler(TEXTE_BUSCH_DEVICE_CARD,'filter_attribute');
    }
  };
  for(const rules of Object.values(filter)){if(!Array.isArray(rules))throw buschKonfigFehler(TEXTE_BUSCH_DEVICE_CARD,'filter_liste');rules.forEach(validate);}
  return JSON.parse(JSON.stringify(filter));
}
function devNormalisiereKonfig(config) {
  const roh = devMigriereKonfig(config);
  const k = { ...DEV_STANDARD, ...roh };
  k.entity = typeof roh.entity === "string" ? roh.entity : "";
  k.device_id = typeof roh.device_id === "string" ? roh.device_id.trim() : "";
  if(roh.filter!==undefined)k.filter=devFilterKonfig(roh.filter);
  for (const feld of ["labels", "labels_hide"]) {
    if (typeof roh[feld] === "string") k[feld] = [roh[feld]];
    else if (Array.isArray(roh[feld])) k[feld] = roh[feld].filter((l) => typeof l === "string");
    else k[feld] = [];
  }
  for (const feld of ["groups", "groups_open"]) {
    const liste = Array.isArray(roh[feld]) ? roh[feld] : DEV_STANDARD[feld];
    k[feld] = DEV_GRUPPEN_WERTE.filter((w) => liste.includes(w));
  }
  for (const feld of ["tap_action", "hold_action", "row_tap_action", "row_hold_action"]) {
    k[feld] = devAktionNormalisieren(k[feld]) || { ...DEV_STANDARD[feld] };
  }
  if (typeof k.title !== "string") k.title = "";
  return k;
}

function devDomain(entityId) {
  const s = String(entityId || "");
  const p = s.indexOf(".");
  return p > 0 ? s.slice(0, p) : "";
}

function devVorlageWaehlen(template, entityId) {
  if (template && template !== "auto") {
    return DEV_VORLAGEN[template] ? template : "generic";
  }
  const domain = devDomain(entityId);
  for (const name of Object.keys(DEV_VORLAGEN)) {
    if (DEV_VORLAGEN[name].domains.includes(domain)) return name;
  }
  return "generic";
}

/** „Hersteller · Modell · Bereich" — leere Teile fallen samt Punkt weg. */
function devUntertitel(geraet, bereich) {
  const teile = [];
  if (geraet && geraet.manufacturer) teile.push(String(geraet.manufacturer));
  if (geraet && geraet.model) teile.push(String(geraet.model));
  if (bereich && bereich.name) teile.push(String(bereich.name));
  return teile.join(" · ");
}

/**
 * Entität → Gerät → Bereich. Liefert `{ fehler }` mit einem Wörterbuch-
 * schlüssel aus `texte`, oder die Auflösung.
 */
function devGeraetAufloesen(hass, entityId, deviceId, core) {
  if (!entityId && !deviceId) return { fehler: "keineEntitaet" };
  if (!hass || (!core && (!hass.entities || !hass.devices))) return { fehler: "altesHa" };
  const entryFor = id => core ? core.getEntity(id)?.registry : hass.entities?.[id];
  let eintrag = entryFor(entityId);
  const id = deviceId || eintrag?.device_id;
  if (!deviceId && !eintrag) return { fehler: "nichtRegistriert" };
  if (!id) return { fehler: "keinGeraet" };
  const geraet = core ? core.getDevice(id) : hass.devices[id];
  if (!geraet) return { fehler: deviceId ? "geraetFehlt" : "keinGeraet" };
  if (deviceId && (!eintrag || eintrag.device_id !== id)) {
    const domains = ["climate", "light", "cover", "fan", "media_player", "switch", "lock"];
    const entries = devEntitaetenDesGeraets(hass, id, "", core)
      .filter(entry => domains.includes(devDomain(entry.entity_id)) && !entry.entity_category &&
        hass.states?.[entry.entity_id] && !["unavailable", "unknown"].includes(hass.states[entry.entity_id].state) && !entry.disabled_by);
    const rank = entry => {
      const pos = domains.indexOf(devDomain(entry.entity_id));
      return entry.entity_category ? 200 : pos < 0 ? 100 : pos;
    };
    entries.sort((a, b) => rank(a) - rank(b) || a.entity_id.localeCompare(b.entity_id));
    eintrag = entries[0] || {}; entityId = eintrag.entity_id || "";
  }
  const bereich = (geraet.area_id && (core ? core.areas.get(geraet.area_id) : hass.areas?.[geraet.area_id])) || null;
  const name = geraet.name_by_user || geraet.name || id;
  return { eintrag, geraet, bereich, entityId, name, untertitel: devUntertitel(geraet, bereich), platform: eintrag.platform || "" };
}

/**
 * HAs `SENSOR_ENTITIES` aus `src/common/const.ts` plus `event`. HA führt
 * `event`, `notify` und Assist als eigene Gruppen; diese Karte faltet `event`
 * in Sensoren und den Rest in Steuerung (Spec Abschnitt 5).
 */
const DEV_SENSOR_DOMAINS = [
  "sensor", "binary_sensor", "calendar", "camera", "device_tracker", "image", "weather", "event",
];

/** Reihenfolge der Gruppen in der Karte. */
const DEV_GRUPPEN = ["control", "sensor", "config", "diagnostic"];

function devEntitaetenDesGeraets(hass, deviceId, hauptId, core) {
  if (core) return core.getDeviceEntities(deviceId).map(info => info.registry).filter(e => e && !e.hidden && !e.hidden_by && !e.disabled_by && e.entity_id !== hauptId);
  const aus = [];
  const register = (hass && hass.entities) || {};
  for (const id of Object.keys(register)) {
    const e = register[id];
    if (!e || e.device_id !== deviceId || e.hidden || id === hauptId) continue;
    aus.push(e);
  }
  return aus;
}

/**
 * Erst einschließen, dann ausschließen. **Ausschluss schlägt Einschluss** —
 * ein Eintrag mit beiden Labels verschwindet (Spec 0.11.0, Abschnitt 8).
 */
function devLabelFilter(eintraege, labels, labelsHide) {
  const ein = Array.isArray(labels) ? labels : [];
  const aus = Array.isArray(labelsHide) ? labelsHide : [];
  let liste = eintraege.slice();
  if (ein.length) {
    liste = liste.filter((e) => Array.isArray(e.labels) && e.labels.some((l) => ein.includes(l)));
  }
  if (aus.length) {
    liste = liste.filter((e) => !(Array.isArray(e.labels) && e.labels.some((l) => aus.includes(l))));
  }
  return liste;
}

/** Welche Gruppen erscheinen, in fester Reihenfolge. */
function devGruppenSichtbar(konfig) {
  const g = Array.isArray(konfig.groups) ? konfig.groups : DEV_GRUPPEN_WERTE;
  return DEV_GRUPPEN_WERTE.filter((w) => g.includes(w));
}

/** Startet diese Gruppe offen? */
function devGruppeOffen(konfig, gruppe) {
  const g = Array.isArray(konfig.groups_open) ? konfig.groups_open : [];
  return g.includes(gruppe);
}

function devGruppe(eintrag) {
  if (eintrag.entity_category === "config") return "config";
  if (eintrag.entity_category === "diagnostic") return "diagnostic";
  return DEV_SENSOR_DOMAINS.includes(devDomain(eintrag.entity_id)) ? "sensor" : "control";
}

function devAnzeigename(hass, eintrag) {
  if (eintrag.name) return String(eintrag.name);
  const zustand = hass && hass.states && hass.states[eintrag.entity_id];
  const fn = zustand && zustand.attributes && zustand.attributes.friendly_name;
  return fn ? String(fn) : eintrag.entity_id;
}

/**
 * „Wohnzimmer Deckenlampe Leistung" → „Leistung".
 *
 * Trägt eine Entität KEINEN eigenen Namen (`has_entity_name` mit `name: null`
 * — bei Home Assistant der Normalfall für die Hauptentität und für `update.*`),
 * dann ist ihr `friendly_name` **der Gerätename selbst**. Ohne Rückfall stünde
 * in der Liste eine Zeile, die nur das Gerät wiederholt — am 10.09.2026 an
 * einem echten SONOFF-Zigbee-Schalter gemessen: die Firmware-Zeile hieß
 * „Keller Flurlicht". Deshalb `rueckfall`, den die Karte aus der Domain füllt.
 */
function devKurzname(anzeigename, geraeteName, rueckfall) {
  const n = String(anzeigename || "").trim();
  const g = String(geraeteName || "").trim();
  if (g && n.length > g.length + 1 && n.startsWith(g + " ")) return n.slice(g.length + 1);
  if (!n || (g && n === g)) return String(rueckfall || n || g);
  return n;
}

/** Rückfallname einer Entität ohne eigenen Namen: das Wort für ihre Domain. */
function devDomainName(texte, entityId) {
  const domain = devDomain(entityId);
  return (texte && texte["domain_" + domain]) || domain || entityId;
}

// M15: one shared collator, same options as the former localeCompare call.
const DEV_COLLATOR = new Intl.Collator(undefined, { sensitivity: "base" });

function devGruppieren(hass, eintraege, konfig) {
  const koerbe = { control: [], sensor: [], config: [], diagnostic: [] };
  for (const e of eintraege) koerbe[devGruppe(e)].push(e);
  const aus = [];
  const sichtbar = devGruppenSichtbar(konfig);
  for (const gruppe of DEV_GRUPPEN) {
    if (!sichtbar.includes(gruppe)) continue;
    const liste = koerbe[gruppe];
    if (!liste.length) continue;
    liste.sort((a, b) => DEV_COLLATOR.compare(devAnzeigename(hass, a), devAnzeigename(hass, b)));
    aus.push({ gruppe, ids: liste.map((e) => e.entity_id) });
  }
  return aus;
}

/**
 * Spec Abschnitt 7: Nur wenn sich dieser Stempel ändert, wird das DOM neu
 * gebaut. Ein Zustandswechsel ändert ihn nicht — der wird nur durchgereicht.
 */
function devStrukturStempel(deviceId, vorlage, gruppen, konfig) {
  const felder = Object.keys(DEV_STANDARD).concat(["entity"]).sort()
    .map((k) => `${k}=${JSON.stringify(konfig[k])}`);
  const g = gruppen.map((x) => `${x.gruppe}:${x.ids.join(",")}`);
  return [deviceId, vorlage, g.join("|"), felder.join("&")].join("#");
}

const SCHEMA_BUSCH_DEVICE_CARD = [
  {name:"quick_controls",selector:{boolean:{}}},
  {name:"display_mode",selector:{select:{mode:"dropdown",options:["auto","image","icon"]}}},
  {name:"image",selector:{text:{}}},
  {name:"icon",selector:{icon:{}}},
  { name: "filter", selector: { object: {} } },
  { name: "device_id", selector: { device: {} } },
  { name: "entity", selector: { entity: {} } },
  { name: "title", selector: { text: {} } },
  {
    name: "template",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "auto" }, { value: "light" }, { value: "climate" }, { value: "cover" },
          { value: "fan" }, { value: "media" }, { value: "lock" }, { value: "switch" },
          { value: "generic" },
        ],
      },
    },
  },
  { name: "labels", selector: { label: { multiple: true } } },
  { name: "labels_hide", selector: { label: { multiple: true } } },
  {
    name: "groups",
    selector: {
      select: {
        multiple: true, mode: "list",
        options: [
          { value: "control" }, { value: "sensor" }, { value: "config" }, { value: "diagnostic" },
        ],
      },
    },
  },
  {
    name: "groups_open",
    selector: {
      select: {
        multiple: true, mode: "list",
        options: [
          { value: "control" }, { value: "sensor" }, { value: "config" }, { value: "diagnostic" },
        ],
      },
    },
  },
  {
    type: "grid",
    schema: [
      { name: "show_subtitle", selector: { boolean: {} } },
      { name: "start_expanded", selector: { boolean: {} } },
    ],
  },
  {
    name: "tap_kind",
    selector: {
      select: {
        mode: "dropdown",
        options: [{ value: "expand" }, { value: "device-page" }, { value: "ha" }],
      },
    },
  },
  {
    name: "tap_action",
    selector: {
      ui_action: {
        actions: ["more-info", "toggle", "navigate", "url", "perform-action", "none"],
      },
    },
  },
  {
    name: "hold_kind",
    selector: {
      select: {
        mode: "dropdown",
        options: [{ value: "expand" }, { value: "device-page" }, { value: "ha" }],
      },
    },
  },
  {
    name: "hold_action",
    selector: {
      ui_action: {
        actions: ["more-info", "toggle", "navigate", "url", "perform-action", "none"],
      },
    },
  },
  {
    name: "row_tap_action",
    selector: {
      ui_action: {
        actions: ["more-info", "toggle", "navigate", "url", "perform-action", "none"],
      },
    },
  },
  {
    name: "row_hold_action",
    selector: {
      ui_action: {
        actions: ["more-info", "toggle", "navigate", "url", "perform-action", "none"],
      },
    },
  },
];

/**
 * Die gefilterte Kopie für den Editor: HAs Aktionseditor erscheint nur, wenn
 * die Art darüber `ha` ist. Das Literal oben bleibt vollständig, weil
 * `scripts/ui-regeln-pruefen.py` es aus dem Quelltext liest und eine
 * berechnete Schemafunktion nicht lesen könnte.
 */
function devSchemaFuer(konfig) {
  const weg = [];
  if (devArtVon(konfig && konfig.tap_action) !== "ha") weg.push("tap_action");
  if (devArtVon(konfig && konfig.hold_action) !== "ha") weg.push("hold_action");
  return SCHEMA_BUSCH_DEVICE_CARD.filter((e) => !weg.includes(e.name));
}

const TEXTE_BUSCH_DEVICE_CARD = {
  de: {
    name: "Busch Gerät",
    description: "Zeigt das ganze Gerät einer Entität mit Kopfzeile, Bedienelement und gruppierten Entitäten.",
    labels: {
      quick_controls: "Schnellsteuerung",
      display_mode: "Medienanzeige",
      image: "Eigenes Bild",
      icon: "Eigenes Icon",

      filter: "Filter",
      device_id: "Gerät",
      entity: "Entität",
      title: "Überschrift",
      template: "Darstellung",
      labels: "Nur Entitäten mit Label",
      labels_hide: "Entitäten mit Label verbergen",
      groups: "Gruppen zeigen",
      groups_open: "Gruppen offen starten",
      show_subtitle: "Untertitel zeigen",
      start_expanded: "Offen starten",
      tap_kind: "Tippen auf die Kopfzeile",
      hold_kind: "Halten auf der Kopfzeile",
      tap_action: "Aktion beim Tippen",
      hold_action: "Aktion beim Halten",
      row_tap_action: "Tippen auf eine Zeile",
      row_hold_action: "Halten auf einer Zeile",
    },
    helpers: {
      quick_controls: "Unterstützte Aktionen direkt in der Kopfzeile bedienen. Vorgabe: aus.",
      display_mode: "Automatisch bevorzugt vorhandene Bilder, dann eigenes Bild und Icon. Vorgabe: automatisch.",
      image: "Optionales eigenes Bild; im Bildmodus bevorzugt. Vorgabe: leer.",
      icon: "Optionales mdi:-Icon, auch als Ersatz bei Bildfehlern. Vorgabe: automatisch.",

      filter: "Include-/Exclude-Regeln für Entities dieses Geräts, auch für das Hauptbedienelement. Vorgabe: keine zusätzlichen Regeln.",
      device_id: "Gerät direkt auswählen; weitere Entitäten sind nicht erforderlich. Vorgabe: Auswahl über die Entität.",
      entity: "Optionale Hauptentität des Geräts. Die Karte sucht daraus das Gerät und zeigt diese Entität oben als Bedienelement.",
      title: "Überschrift der Karte. Leer nimmt den Gerätenamen. Vorgabe: leer.",
      template: "Welche Bedienelemente oben stehen. Automatisch richtet sich nach der Art der Entität. Vorgabe: automatisch.",
      labels: "Zeigt unten nur Entitäten, die eines dieser Labels tragen. Die Label-Auswahl betrifft nur die Liste. Vorgabe: alle.",
      labels_hide: "Entitäten mit einem dieser Labels erscheinen nicht. Schlägt die Auswahl darüber. Vorgabe: keines.",
      groups: "Welche Gruppen unter dem Bedienelement überhaupt erscheinen. Vorgabe: alle vier.",
      groups_open: "Welche dieser Gruppen offen starten. Die übrigen sind zugeklappt und öffnen sich per Klick. Vorgabe: nur Steuerung.",
      show_subtitle: "Hersteller, Modell und Bereich unter dem Namen. Vorgabe an.",
      start_expanded: "An zeigt Bedienelement und Entitäten sofort, aus erst nach dem Aufklappen. Vorgabe aus.",
      tap_kind: "Aufklappen zeigt Bedienelement und Entitäten. Geräteseite öffnet die Seite von Home Assistant. Bei Aktion von Home Assistant erscheint darunter dessen eigener Editor. Vorgabe: Aufklappen.",
      hold_kind: "Dasselbe für einen eine halbe Sekunde langen Griff, per Tastatur Umschalt+Enter oder die Kontextmenütaste. Vorgabe: Aktion von Home Assistant.",
      tap_action: "Der Aktionseditor von Home Assistant. In Ziel und Daten setzt {{ entity }} die Hauptentität ein, {{ device }} das Gerät, {{ area }} den Bereich. Kein Jinja, nur diese drei. Vorgabe: Details öffnen.",
      hold_action: "Derselbe Editor für das Halten. Dieselben drei Platzhalter. Vorgabe: Details öffnen.",
      row_tap_action: "Was ein Tippen auf eine Entitätenzeile tut. {{ entity }} ist dann die angetippte Zeile. Ein leeres Ziel füllt sich mit ihr. Vorgabe: Details öffnen.",
      row_hold_action: "Dasselbe für das Halten auf einer Zeile, per Tastatur Umschalt+Enter oder die Kontextmenütaste. Vorgabe: nichts.",
    },
    texte: {
      filter_struktur: "filter: include/exclude erforderlich",
      filter_regel: "filter: ungültige Regel",
      filter_unbekannt: "filter: unbekannte Filterregel: {key}",
      filter_undoder: "filter: and/or benötigt eine Liste",
      filter_attribute: "filter.attributes: Objekt erforderlich",
      filter_liste: "filter: Regeln müssen eine Liste sein",
      display_mode_auto: "Automatisch",
      display_mode_image: "Bild",
      display_mode_icon: "Icon",
      power_on: "Einschalten",
      power_off: "Ausschalten",
      power_pending: "Schaltet …",
      brightness: "Helligkeit",
      percentage: "Geschwindigkeit",
      preset_mode: "Lüftermodus",
      open_cover: "Öffnen",
      stop_cover: "Stoppen",
      close_cover: "Schließen",
      position: "Position",
      lock: "Verriegeln",
      unlock: "Entriegeln",
      temperature: "Solltemperatur",
      hvac_mode: "Betriebsart",
      play: "Wiedergabe",
      pause: "Pause",
      volume: "Lautstärke",
      press: "Ausführen",

      filterBereich: "Filter",
      filterHilfe: "Regeln innerhalb eines Filters sind UND-verknüpft. Mehrere Include-Filter sind ODER-verknüpft; Exclude hat Vorrang. Ohne Include-Regel bleiben alle sichtbaren Geräte-Entities zugelassen. Label-Filter wirken zusätzlich auf die Liste.",
      filterFehler: "Die Entitätenauswahl konnte nicht ausgewertet werden. Regeln im Editor prüfen.",
      template_auto: "Automatisch",
      template_light: "Licht",
      template_climate: "Klima",
      template_cover: "Rollo/Tor",
      template_fan: "Lüfter",
      template_media: "Medien",
      template_lock: "Schloss",
      template_switch: "Schalter",
      template_generic: "Allgemein",
      tap_kind_expand: "Aufklappen",
      "tap_kind_device-page": "Geräteseite öffnen",
      tap_kind_ha: "Aktion von Home Assistant",
      hold_kind_expand: "Aufklappen",
      "hold_kind_device-page": "Geräteseite öffnen",
      hold_kind_ha: "Aktion von Home Assistant",
      groups_control: "Steuerung",
      groups_sensor: "Sensoren",
      groups_config: "Konfiguration",
      groups_diagnostic: "Diagnose",
      groups_open_control: "Steuerung",
      groups_open_sensor: "Sensoren",
      groups_open_config: "Konfiguration",
      groups_open_diagnostic: "Diagnose",
      dienstFehler: "Dienst fehlgeschlagen: {fehler}",
      gruppe_control: "Steuerung",
      gruppe_sensor: "Sensoren",
      gruppe_config: "Konfiguration",
      gruppe_diagnostic: "Diagnose",
      keineEntitaet: "Kein Gerät gewählt. Im Karteneditor ein Gerät oder eine Entität auswählen.",
      geraetFehlt: "Das gewählte Gerät existiert nicht oder wurde gelöscht.",
      geraetFehltHinweis: "Im Karteneditor ein anderes Gerät auswählen.",
      altesHa: "Braucht Home Assistant 2024.11 oder neuer.",
      nichtRegistriert: "{entity} ist nicht registriert.",
      keinGeraet: "{entity} gehört zu keinem Gerät.",
      helferFehlt: "Bausteine von Home Assistant nicht ladbar.",
      laden: "Wird geladen …",
      keineTreffer: "Keine passenden Entitäten.",
      keineGeraeteEntitaeten: "Für dieses Gerät sind keine sichtbaren Entitäten verfügbar.",
      aufklappen: "Aufklappen",
      zuklappen: "Zuklappen",
      /* Rueckfallname fuer eine Entitaet ohne eigenen Namen, siehe devKurzname. */
      domain_update: "Firmware",
      domain_light: "Licht",
      domain_switch: "Schalter",
      domain_sensor: "Messwert",
      domain_binary_sensor: "Zustand",
      domain_select: "Auswahl",
      domain_number: "Wert",
      domain_button: "Knopf",
      domain_text: "Text",
      domain_climate: "Klima",
      domain_cover: "Behang",
      domain_fan: "Lüfter",
      domain_lock: "Schloss",
      domain_media_player: "Medien",
      domain_vacuum: "Sauger",
      domain_siren: "Sirene",
      domain_valve: "Ventil",
      domain_humidifier: "Befeuchter",
      domain_water_heater: "Boiler",
      domain_camera: "Kamera",
      domain_device_tracker: "Standort",
      domain_event: "Ereignis",
      domain_time: "Uhrzeit",
      domain_date: "Datum",
      domain_datetime: "Zeitpunkt",
      domain_scene: "Szene",
      domain_remote: "Fernbedienung",
      domain_lawn_mower: "Mäher",
      domain_alarm_control_panel: "Alarm",
      domain_image: "Bild",
      domain_weather: "Wetter",
      domain_todo: "Liste",
      domain_notify: "Nachricht",
      domain_conversation: "Assistent",
      domain_stt: "Spracherkennung",
      domain_tts: "Sprachausgabe",
      domain_assist_satellite: "Assist-Satellit",
      domain_input_boolean: "Schalter",
    },
  },
  en: {
    name: "Busch device",
    description: "Shows the whole device of an entity with header, control and grouped entities.",
    labels: {
      quick_controls: "Quick controls",
      display_mode: "Media display",
      image: "Custom picture",
      icon: "Custom icon",

      filter: "Filters",
      device_id: "Device",
      entity: "Entity",
      title: "Heading",
      template: "Layout",
      labels: "Only entities with label",
      labels_hide: "Hide entities with label",
      groups: "Show groups",
      groups_open: "Groups open at start",
      show_subtitle: "Show subtitle",
      start_expanded: "Start expanded",
      tap_kind: "Tap on the header",
      hold_kind: "Hold on the header",
      tap_action: "Action on tap",
      hold_action: "Action on hold",
      row_tap_action: "Tap on a row",
      row_hold_action: "Hold on a row",
    },
    helpers: {
      quick_controls: "Use supported actions directly in the header. Default: off.",
      display_mode: "Auto prefers available pictures, then your picture and icon. Default: auto.",
      image: "Optional custom picture; preferred in image mode. Default: empty.",
      icon: "Optional mdi: icon, also used when pictures fail. Default: automatic.",

      filter: "Include/exclude rules for this device’s entities, including its main control. Default: no additional rules.",
      device_id: "Select a device directly; no entity is required. Default: resolve the entity’s device.",
      entity: "Any entity of the device. The card finds the device from it and shows this entity as the control at the top.",
      title: "Heading of the card. Empty uses the device name. Default: empty.",
      template: "Which controls appear at the top. Automatic follows the kind of entity. Default: automatic.",
      labels: "Lists only entities carrying one of these labels below. Label selection only affects the list. Default: all.",
      labels_hide: "Entities carrying one of these labels do not appear. Beats the selection above. Default: none.",
      groups: "Which groups appear below the control at all. Default: all four.",
      groups_open: "Which of those start open. The rest are collapsed and open on click. Default: controls only.",
      show_subtitle: "Manufacturer, model and area below the name. Default on.",
      start_expanded: "On shows the control and the entities right away, off only after expanding. Default off.",
      tap_kind: "Expand shows the control and the entities. Device page opens Home Assistant's own page. With Home Assistant action its editor appears below. Default: expand.",
      hold_kind: "The same for a half-second press, on a keyboard Shift+Enter or the context menu key. Default: Home Assistant action.",
      tap_action: "Home Assistant's action editor. In target and data, {{ entity }} inserts the main entity, {{ device }} the device, {{ area }} the area. No Jinja, just these three. Default: open details.",
      hold_action: "The same editor for holding. The same three placeholders. Default: open details.",
      row_tap_action: "What a tap on an entity row does. {{ entity }} is the tapped row then. An empty target fills itself with it. Default: open details.",
      row_hold_action: "The same for holding a row, on a keyboard Shift+Enter or the context menu key. Default: nothing.",
    },
    texte: {
      filter_struktur: "filter: include/exclude required",
      filter_regel: "filter: invalid rule",
      filter_unbekannt: "filter: unknown predicate: {key}",
      filter_undoder: "filter: and/or requires a list",
      filter_attribute: "filter.attributes: object required",
      filter_liste: "filter: rules must be a list",
      display_mode_auto: "Auto",
      display_mode_image: "Image",
      display_mode_icon: "Icon",
      power_on: "Turn on",
      power_off: "Turn off",
      power_pending: "Switching …",
      brightness: "Brightness",
      percentage: "Speed",
      preset_mode: "Fan preset",
      open_cover: "Open",
      stop_cover: "Stop",
      close_cover: "Close",
      position: "Position",
      lock: "Lock",
      unlock: "Unlock",
      temperature: "Target temperature",
      hvac_mode: "HVAC mode",
      play: "Play",
      pause: "Pause",
      volume: "Volume",
      press: "Execute",

      filterBereich: "Filters",
      filterHilfe: "Rules within a filter use AND. Multiple include filters use OR; exclude takes precedence. Without include rules, all visible device entities are allowed. Label filters additionally apply to the list.",
      filterFehler: "The entity selection could not be evaluated. Check the rules in the editor.",
      template_auto: "Automatic",
      template_light: "Light",
      template_climate: "Climate",
      template_cover: "Cover",
      template_fan: "Fan",
      template_media: "Media",
      template_lock: "Lock",
      template_switch: "Switch",
      template_generic: "Generic",
      tap_kind_expand: "Expand",
      "tap_kind_device-page": "Open device page",
      tap_kind_ha: "Home Assistant action",
      hold_kind_expand: "Expand",
      "hold_kind_device-page": "Open device page",
      hold_kind_ha: "Home Assistant action",
      groups_control: "Controls",
      groups_sensor: "Sensors",
      groups_config: "Configuration",
      groups_diagnostic: "Diagnostic",
      groups_open_control: "Controls",
      groups_open_sensor: "Sensors",
      groups_open_config: "Configuration",
      groups_open_diagnostic: "Diagnostic",
      dienstFehler: "Action failed: {fehler}",
      gruppe_control: "Controls",
      gruppe_sensor: "Sensors",
      gruppe_config: "Configuration",
      gruppe_diagnostic: "Diagnostic",
      keineEntitaet: "No device selected. Choose a device or an entity in the card editor.",
      geraetFehlt: "The selected device does not exist or has been deleted.",
      geraetFehltHinweis: "Choose another device in the card editor.",
      altesHa: "Needs Home Assistant 2024.11 or newer.",
      nichtRegistriert: "{entity} is not registered.",
      keinGeraet: "{entity} belongs to no device.",
      helferFehlt: "Home Assistant building blocks could not be loaded.",
      laden: "Loading …",
      keineTreffer: "No matching entities.",
      keineGeraeteEntitaeten: "No visible entities are available for this device.",
      aufklappen: "Expand",
      zuklappen: "Collapse",
      /* Rueckfallname fuer eine Entitaet ohne eigenen Namen, siehe devKurzname. */
      domain_update: "Firmware",
      domain_light: "Light",
      domain_switch: "Switch",
      domain_sensor: "Measurement",
      domain_binary_sensor: "State",
      domain_select: "Selection",
      domain_number: "Value",
      domain_button: "Button",
      domain_text: "Text",
      domain_climate: "Climate",
      domain_cover: "Cover",
      domain_fan: "Fan",
      domain_lock: "Lock",
      domain_media_player: "Media",
      domain_vacuum: "Vacuum",
      domain_siren: "Siren",
      domain_valve: "Valve",
      domain_humidifier: "Humidifier",
      domain_water_heater: "Water heater",
      domain_camera: "Camera",
      domain_device_tracker: "Location",
      domain_event: "Event",
      domain_time: "Time",
      domain_date: "Date",
      domain_datetime: "Date and time",
      domain_scene: "Scene",
      domain_remote: "Remote",
      domain_lawn_mower: "Lawn mower",
      domain_alarm_control_panel: "Alarm",
      domain_image: "Image",
      domain_weather: "Weather",
      domain_todo: "List",
      domain_notify: "Message",
      domain_conversation: "Assistant",
      domain_stt: "Speech to text",
      domain_tts: "Text to speech",
      domain_assist_satellite: "Assist satellite",
      domain_input_boolean: "Switch",
    },
  },
};

/** Ein Aufruf je Seite, nicht je Karte. Bei Fehler eine leere Map. */
function devLabelsLaden(hass) {
  const core = ensureBuschCore(1, "busch-cards");
  core.attach(hass);
  return core.loadLabelRegistry().then(map => map || new Map()).catch(() => new Map());
}

/** HA speichert Label-Farben als Namen (`red`, `indigo`) — im Frontend
 *  werden sie zu `var(--<name>-color)`. Hex-Werte bleiben, wie sie sind. */
function devLabelFarbe(eintrag) {
  const farbe = eintrag && eintrag.color;
  if (!farbe) return "";
  const s = String(farbe);
  if (s.startsWith("#") || s.startsWith("rgb") || s.startsWith("var(")) return s;
  return `var(--${s}-color)`;
}

/** `window.loadCardHelpers()` einmal je Seite; `null`, wenn es fehlt. */
let devHelferCache = null;
async function devHelferLaden() {
  if (!devHelferCache) {
    devHelferCache = Promise.resolve()
      .then(() => {
        if (typeof window === "undefined" || typeof window.loadCardHelpers !== "function") return null;
        return BuschUI.ha.cardHelpers({requireRow:true});
      })
      .then((h) => (h && typeof h.createCardElement === "function" && typeof h.createRowElement === "function" ? h : null))
      .catch(() => null);
  }
  const helpers=await devHelferCache;
  if(!helpers)devHelferCache=null;
  return helpers;
}

/* Busch HA UI 0.1.0: Header, Disclosure und mobile Card-Shell. */
const DEV_STIL = `
  busch-device-card { display:block; container-type:inline-size; }
  busch-device-card > ha-card { display:block; overflow:hidden; color:var(--primary-text-color);
    background:var(--card-background-color); }
  busch-device-card { --dev-control-size:44px; --dev-range-width:var(--ha-space-20,80px); }
  .dev-media { display:grid;place-items:center;width:100%;height:100%;overflow:hidden;border-radius:var(--ha-card-border-radius,var(--ha-space-3,12px));background:var(--secondary-background-color); }
  .dev-media img { width:100%;height:100%;object-fit:contain; }
  .dev-quick { display:flex;align-items:center;flex-wrap:wrap;gap:var(--ha-space-2,8px);min-width:0; }
  .dev-quick[hidden] { display:none; }
  .dev-quick-item { display:grid;gap:var(--ha-space-1,4px);min-width:0; }
  .dev-quick-value { font-size:var(--ha-font-size-m,14px);overflow-wrap:anywhere; }
  .dev-quick-item span { font-size:var(--ha-font-size-s,12px);color:var(--secondary-text-color);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0; }
  .dev-quick button,.dev-quick input,.dev-quick select { box-sizing:border-box;min-height:var(--dev-control-size);min-width:var(--dev-control-size);max-width:100%;border:0;border-radius:var(--ha-card-border-radius,var(--ha-space-3,12px));background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;accent-color:color-mix(in srgb,var(--primary-color) 60%,var(--primary-text-color)); }
  .dev-quick button,.dev-quick select { padding-inline:var(--ha-space-2,8px); }
  .dev-quick input { width:var(--dev-range-width); }
  .dev-quick :disabled { opacity:var(--disabled-opacity,.5);cursor:default; }
  .dev-quick .dev-quick-pending { cursor:progress; }
  /* M14: the busy power button shows a ring and a progress mark on the button itself, not only its text.
     #1320 (WCAG 1.4.11): ring and range accent are the primary colour 60 % with the text colour, >= 3:1 on the grey
     control in light and dark (light 4.21:1, pure #03a9f4 2.07:1). */
  .dev-quick button.dev-quick-pending { display:inline-flex;align-items:center;justify-content:center;gap:var(--ha-space-1,4px);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--primary-color,#03a9f4) 60%,var(--primary-text-color,#212121)); }
  .dev-quick button.dev-quick-pending::before { content:"";flex:none;box-sizing:border-box;width:1em;height:1em;border-radius:50%;border:2px solid currentColor;border-inline-end-color:transparent;animation:dev-quick-spin 1s linear infinite; }
  @keyframes dev-quick-spin { to { transform:rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .dev-quick button.dev-quick-pending::before { animation:none;border-style:dotted; } }
  .dev-quick :focus-visible { outline:2px solid ${BuschUI.tokens.focusColor};outline-offset:var(--ha-space-1,4px); }
  @container (max-width:600px) { .dev-kopf:has(.dev-quick:not([hidden])) { flex-wrap:wrap; } .dev-kopf:has(.dev-quick:not([hidden])) .dev-titel { flex-basis:calc(100% - var(--dev-control-size) * 3); } .dev-quick:not([hidden]) { order:4;flex:1 1 100%; } }
  .dev-kopf { display:flex; align-items:center; gap:var(--ha-space-3, 12px);
    padding:var(--ha-space-3, 12px) var(--ha-space-4, 16px); cursor:pointer;
    user-select:none; -webkit-user-select:none; min-width:0; }
  .dev-kopf[hidden] { display:none; }
  .dev-icon[hidden] { display:none; }
  .dev-icon { flex:0 0 48px; width:48px; height:48px; border-radius:50%;
    display:flex; align-items:center; justify-content:center;
    background:color-mix(in srgb, var(--primary-color) 12%, var(--card-background-color));
    /* M26 (E6): HA blue on the media surface is 2.1:1; mixed toward the text colour. */
    color:color-mix(in srgb, var(--primary-color) 50%, var(--primary-text-color)); --mdc-icon-size:24px; }
  .dev-titel { flex:1 1 auto; min-width:0; display:flex; flex-direction:column; gap:calc(var(--ha-space-1, 4px) / 2); }
  /* M60/E12: a card title may wrap to two lines, then it is cut; the full name is the tooltip. */
  /* M61: size and weight from BuschUI.header level 1; white-space resets its one-line rule for E12. */
  .dev-name { line-height:1.2; color:var(--primary-text-color); white-space:normal; text-overflow:clip;
    display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-clamp:2;
    overflow:hidden; overflow-wrap:anywhere; min-width:0; }
  .dev-unter { display:flex; align-items:center; gap:var(--ha-space-2, 8px); min-width:0;
    font-size:var(--ha-font-size-s, 12px); color:var(--secondary-text-color); }
  .dev-unter[hidden] { display:none; }
  .dev-unter-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; }
  /* The logo is a network image: when it fails (offline, unknown brand) an empty subtitle
     would still add the 2 px title gap (CI contract device-filters, --network none). */
  .dev-unter:has(> .dev-brand[hidden]):has(> .dev-unter-text:empty) { display:none; }
  .dev-brand { width:16px; height:16px; flex:0 0 16px; }
  .dev-brand[hidden] { display:none; }
  .dev-pfeil { flex:0 0 44px; width:44px; height:44px; display:grid; place-items:center;
    padding:0; border:0; border-radius:50%; background:transparent; cursor:pointer;
    color:var(--secondary-text-color); --mdc-icon-size:24px; }
  .dev-pfeil ha-icon { transition:transform .2s ease; }
  .dev-pfeil[hidden] { display:none !important; }
  .dev-offen .dev-pfeil ha-icon { transform:rotate(180deg); }
  .dev-chips { display:flex; flex-wrap:wrap; gap:var(--ha-space-1, 4px);
    padding:0 var(--ha-space-4, 16px) var(--ha-space-2, 8px); }
  .dev-chips:empty { display:none; }
  .dev-tile { margin:0 var(--ha-space-4, 16px) var(--ha-space-4, 16px);
    padding:var(--ha-space-2, 8px); border:1px solid var(--divider-color);
    border-radius:var(--ha-card-border-radius, 12px); min-width:0; }
  .dev-tile:empty { display:none; }
  /* Ohne !important bliebe das Bedienelement beim Zuklappen stehen — dieselbe
     Absicherung wie bei .dev-liste. */
  .dev-tile[hidden] { display:none !important; }
  .dev-zeile { display:block; }
  .dev-dienstfehler { margin:0 var(--ha-space-4, 16px) var(--ha-space-2, 8px); overflow-wrap:anywhere; }
  .dev-dienstfehler[hidden] { display:none; }
  .dev-liste { border-top:1px solid var(--divider-color);
    padding:var(--ha-space-1, 4px) var(--ha-space-4, 16px) var(--ha-space-2, 8px); }
  .dev-liste[hidden] { display:none; }
  /* M60: second-level heading in sentence case; the whole head is the 44 px toggle. */
  .dev-gruppe-kopf { display:flex; align-items:center; gap:var(--ha-space-2, 8px); min-width:0;
    padding:var(--ha-space-2, 8px) 0 var(--ha-space-1, 4px);
    min-height:44px;
    font-size:inherit; font-weight:inherit;
    color:var(--primary-text-color); background:none; border:0; width:100%;
    text-align:left; font-family:inherit; cursor:pointer; }
  .dev-gruppe-kopf .dev-gruppe-text { overflow:hidden; text-overflow:ellipsis;
    white-space:nowrap; min-width:0; }
  .dev-gruppe-kopf .dev-gruppe-pfeil { width:24px; height:24px; flex:0 0 24px;
    --mdc-icon-size:24px; color:var(--secondary-text-color); transition:transform .2s ease; }
  .dev-gruppe.dev-zu .dev-gruppe-pfeil { transform:rotate(-90deg); }
  .dev-gruppe.dev-zu .dev-zeilen { display:none; }
  .dev-zeilen > * { display:block; padding:var(--ha-space-1, 4px) 0; }
  .dev-hinweis { overflow-wrap:anywhere; min-width:0; }
  .dev-kopf:focus-visible,.dev-gruppe-kopf:focus-visible,.dev-pfeil:focus-visible { outline:2px solid ${BuschUI.tokens.focusColor}; outline-offset:-2px; }
  @container (max-width:380px) {
    .dev-kopf { gap:var(--ha-space-2, 8px); padding:var(--ha-space-3, 12px); }
    .dev-icon { flex-basis:40px; width:40px; height:40px; }
    .dev-brand { display:none; }
    /* Without the logo an empty subtitle would still add the title gap (run 20261119-164604). */
    .dev-unter:has(> .dev-unter-text:empty) { display:none; }
    .dev-tile { margin-inline:var(--ha-space-3, 12px); }
    .dev-liste { padding-inline:var(--ha-space-3, 12px); }
  }
`;

/** Quick-control capabilities from HA Core 2026.9.3 components' feature enums.
 * Light brightness follows supported_color_modes, not removed legacy flags.
 * No lock code entry: code-required locks retain HA's native detail dialog. */
function devQuickControls(state) {
  if (!state?.entity_id) return [];
  const domain=state.entity_id.split('.')[0],a=state.attributes||{},f=Number(a.supported_features)||0;
  const unavailable=state.state==='unavailable'||(state.state==='unknown'&&domain!=='button');
  const out=[],has=flag=>(f&flag)===flag,number=n=>typeof n==='number'&&Number.isFinite(n);
  const add=(id,service,extra={})=>out.push({id,service,disabled:unavailable,...extra});
  const power=(on,off)=>{if(state.state==='off'?on:off)add('power',state.state==='off'?'turn_on':'turn_off',{label:state.state==='off'?'power_on':'power_off'});};
  const range=(id,service,param,value,min,max,step=1)=>{if(number(value)&&number(min)&&number(max)&&max>=min)add(id,service,{kind:'range',param,value,min,max,step:number(step)&&step>0?step:1});};
  const select=(id,service,param,value,options)=>{if(Array.isArray(options)&&options.length)add(id,service,{kind:'select',param,value,options:options.filter(v=>typeof v==='string')});};
  if(domain==='light'||domain==='switch'){
    power(true,true);
    if(domain==='light'&&Array.isArray(a.supported_color_modes)&&a.supported_color_modes.some(m=>['brightness','color_temp','hs','xy','rgb','rgbw','rgbww','white'].includes(m)))range('brightness','turn_on','brightness',a.brightness,0,255);
  }else if(domain==='fan'){
    power(has(32),has(16));
    if(has(1))range('percentage','set_percentage','percentage',a.percentage,0,100,a.percentage_step);
    if(has(1)||has(8))select('preset_mode','set_preset_mode','preset_mode',a.preset_mode,a.preset_modes);
  }else if(domain==='cover'){
    if(has(1))add('open_cover','open_cover');
    if(has(8))add('stop_cover','stop_cover');
    if(has(2))add('close_cover','close_cover');
    if(has(4))range('position','set_cover_position','position',a.current_position,0,100);
  }else if(domain==='lock'&&!a.code_format){
    if(state.state==='locked')add('unlock','unlock');
    if(state.state==='unlocked')add('lock','lock');
  }else if(domain==='climate'){
    if(has(1))range('temperature','set_temperature','temperature',a.temperature,a.min_temp,a.max_temp,a.target_temp_step??(a.temperature_unit==='°F'?1:.5));
    if(out[0]?.id==='temperature')out[0].unit=a.temperature_unit;
    select('hvac_mode','set_hvac_mode','hvac_mode',state.state,a.hvac_modes);
  }else if(domain==='media_player'){
    power(has(128),has(256));
    if(state.state!=='off'){
      if(state.state==='playing'?has(1):has(16384))add('playback',state.state==='playing'?'media_pause':'media_play',{label:state.state==='playing'?'pause':'play'});
      if(has(4))range('volume','volume_set','volume_level',a.volume_level,0,1,.01);
    }
  }else if(domain==='button')add('press','press');
  return out;
}

/** M15: what of `hass` besides states the card shows: language, number/time format, time zone, unit, theme mode. */
function devHassSchluessel(hass) {
  const l = hass.locale || {};
  return [hass.language, l.language, l.number_format, l.time_format, hass.config?.time_zone, hass.config?.unit_system?.temperature, hass.themes?.darkMode].join("\n");
}

/** M15: true when the last render still holds for `hass` (same guard idea as `unraidHassRender`): same config,
 *  same language/format key, same filter result, unchanged core versions of everything the render read
 *  (`core.track`/`unchanged`) and the same state objects of the entities it showed (HA sends new objects on change,
 *  so this also covers a hass that arrives before the core stream). Etappe E: `unchanged` must stay fed. */
function devHassUnveraendert(karte, vorher, hass) {
  const g = karte._gesehen, core = karte._core;
  if (!g || !vorher || !hass || !core || typeof core.unchanged !== "function") return false;
  if (g.config !== karte._config || g.key !== devHassSchluessel(hass) || g.filter !== karte._filterQuery?.result) return false;
  if (!core.unchanged(karte._deps)) return false;
  const states = hass.states || {};
  for (const [id, state] of g.states) if (states[id] !== state) return false;
  return true;
}

/** M14: how long a sent slider value or a busy power button waits for HA, and the keyboard batch window. */
const DEV_QUICK_HOLD_MS = 10000, DEV_QUICK_KEY_MS = 400;

class BuschDeviceCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("busch-device-card-editor");
  }

  /** Die erste Entität, die zu einem Gerät gehört — damit die Vorschau im
   *  Kartenwähler sofort ein Gerät zeigt (Spec Abschnitt 8). */
  static getStubConfig(hass, entities) {
    const register = (hass && hass.entities) || {};
    let treffer;
    if (Array.isArray(entities) && entities.length) {
      treffer = entities.find((id) => register[id] && register[id].device_id) || entities[0] || "";
    } else {
      const index = buschStubIndex(hass);
      treffer = index.firstWithDevice || index.ids[0] || "";
    }
    // Aufgeklappt, damit die Vorschau im Kartenwaehler etwas zeigt. Die
    // VORGABE von start_expanded bleibt aus.
    return { type: "custom:busch-device-card", entity: treffer, start_expanded: true };
  }

  setConfig(config) {
    this._config = devNormalisiereKonfig(config);
    this._offen = Boolean(this._config.start_expanded);
    this._zu = {};
    this._stempel = null;
    this._render();
  }

  set hass(hass) {
    const vorher = this._hass;
    this._hass = hass;
    if (hass) {
      this._core = ensureBuschCore(1, "busch-cards");
      if (!this._releaseCore) {
        this._releaseCore = this._core.retain(hass);
        this._unwatchCore = this._core.watch(() => { this._labels = this._core.labels; this._render(); });
      } else this._core.attach(hass);
    }
    this._labels = this._core?.labels || new Map();
    if (devHassUnveraendert(this, vorher, hass)) return;
    this._render();
  }

  connectedCallback() { if (this._hass && !this._releaseCore) this.hass = this._hass; }
  disconnectedCallback() { this._filterOff?.(); this._filterOff=null; this._filterQuery=null; this._unwatchCore?.(); this._unwatchCore = null; this._releaseCore?.(); this._releaseCore = null; }

  getCardSize() {
    return this._offen ? 3 + (this._zeilenZahl || 0) : 2;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  get _texte() {
    return buschTexte(TEXTE_BUSCH_DEVICE_CARD, this._hass).texte;
  }

  /* ── Aufbau ─────────────────────────────────────────────────────────── */

  _geruest() {
    if (this._karte) return;
    this._karte = document.createElement("ha-card");
    const stil = document.createElement("style");
    stil.textContent = BuschUI.cardStyles + DEV_STIL;
    this._karte.appendChild(stil);

    this._kopf = document.createElement("div");
    this._kopf.className = "dev-kopf";
    this._icon = document.createElement("div");
    this._icon.className = "dev-icon";
    this._titel = document.createElement("div");
    this._titel.className = "dev-titel";
    this._name = document.createElement("div");
    this._name.className = "dev-name";
    this._unter = document.createElement("div");
    this._unter.className = "dev-unter";
    this._brand = document.createElement("img");
    this._brand.className = "dev-brand";
    this._brand.alt = "";
    this._brand.addEventListener("error", () => { this._brand.hidden = true; });
    this._unterText = document.createElement("span");
    this._unterText.className = "dev-unter-text";
    this._unter.append(this._brand, this._unterText);
    this._titel.append(this._name, this._unter);
    BuschUI.header({ node: this._titel, titleNode: this._name, subtitleNode: this._unter, level: 1 });
    this._pfeil = document.createElement("button");
    this._pfeil.className = "dev-pfeil";
    this._pfeil.type = "button";
    const pfeilIcon = document.createElement("ha-icon");
    pfeilIcon.setAttribute("icon", "mdi:chevron-down");
    pfeilIcon.icon = "mdi:chevron-down";
    this._pfeil.appendChild(pfeilIcon);
    this._quick=document.createElement("div");
    this._quick.className="dev-quick";
    for(const event of ['pointerdown','pointerup','pointermove','pointercancel','click','dblclick','keydown','keyup','input','change','hass-more-info','action'])this._quick.addEventListener(event,e=>e.stopPropagation());
    this._kopf.append(this._icon, this._titel, this._quick, this._pfeil);

    this._chips = document.createElement("div");
    this._chips.className = "dev-chips";
    this._tileBehaelter = document.createElement("div");
    this._tileBehaelter.className = "dev-tile";
    this._liste = document.createElement("div");
    this._liste.className = "dev-liste";
    // M27: the live region exists before its first state.
    this._hinweis = buschZustandsRegion(document.createElement("div"), "dev-hinweis");
    this._dienstFehler = document.createElement("div");
    this._dienstFehler.className = "dev-dienstfehler busch-notice";
    this._dienstFehler.dataset.tone = "error";
    this._dienstFehler.setAttribute("role", "alert");
    this._dienstFehler.hidden = true;

    this._karte.append(this._kopf, this._chips, this._dienstFehler,
                       this._tileBehaelter, this._liste, this._hinweis);
    this.appendChild(this._karte);
    this._bindeKopf();

    // Zeilen antippen: HAs Zeilen feuern beim Tippen auf den Namensbereich
    // `hass-more-info`. Genau das wird hier abgefangen — KEIN Klick-Abfangen,
    // sonst waere der Schalter einer Schalterzeile unbedienbar.
    // Eigene `more-info`-Ereignisse feuert die Karte an SICH; `_liste` ist ihr
    // Kind, kein Vorfahre, also greift dieser Horcher dort nicht.
    this._liste.addEventListener("hass-more-info", (ereignis) => {
      const id = ereignis.detail && ereignis.detail.entityId;
      if (!id) return;
      if (this._haltVerbraucht) {
        this._haltVerbraucht = false;
        ereignis.stopPropagation();
        return;
      }
      const aktion = this._config.row_tap_action;
      if (!aktion || aktion.action === "more-info") return;
      ereignis.stopPropagation();
      devFuehreAus(this, this._hass, aktion, this._zeilenKontext(id));
    });
  }

  /** Auf- und zuklappen. `devFuehreAus` ruft das fuer die Aktion `expand`. */
  _umschalten() {
    this._offen = !this._offen;
    this._zeigeListe();
  }

  /** Ein fehlgeschlagener Dienstaufruf, zwei Sekunden sichtbar. */
  _zeigeDienstFehler(fehler) {
    if (!this._dienstFehler) return;
    // M62: the shared error notice (icon plus text) instead of bare red text.
    const icon = BuschUI.ha.icon("mdi:alert-circle-outline");
    icon.className = "busch-notice-icon";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("div");
    text.className = "busch-notice-text";
    text.textContent = buschFuellen(this._texte.dienstFehler, {
      fehler: (fehler && fehler.message) || String(fehler),
    });
    this._dienstFehler.replaceChildren(icon, text);
    this._dienstFehler.hidden = false;
    if (this._fehlerUhr) clearTimeout(this._fehlerUhr);
    this._fehlerUhr = setTimeout(() => { this._dienstFehler.hidden = true; }, 2000);
  }

  /** Der Kontext der Kopfzeile: die Hauptentitaet dieser Karte. */
  _kopfKontext() {
    return devKontext(this._entityId,
      this._auf && this._auf.geraet, this._auf && this._auf.bereich);
  }

  /** Der Kontext einer Zeile: die angetippte Entitaet, dasselbe Geraet. */
  _zeilenKontext(entityId) {
    return devKontext(entityId,
      this._auf && this._auf.geraet, this._auf && this._auf.bereich);
  }

  /**
   * Halten auf einer Zeile. Der Rahmen hoert nur zu: kein eigener
   * Klick-Behandler, kein `pointer-events`, damit jedes Bedienelement der
   * Zeile erreichbar bleibt. Loest das Halten aus, wird das danach folgende
   * `hass-more-info` einmal geschluckt (`_haltVerbraucht`).
   */
  _bindeZeile(rahmen, entityId) {
    let timer = null;
    let start = null;
    const abbrechen = () => { if (timer) { clearTimeout(timer); timer = null; } };
    rahmen.addEventListener("pointerdown", (e) => {
      const aktion = this._config.row_hold_action;
      if (!aktion || aktion.action === "none") return;
      start = { x: e.clientX, y: e.clientY };
      abbrechen();
      timer = setTimeout(() => {
        timer = null;
        this._haltVerbraucht = true;
        devFuehreAus(this, this._hass, aktion, this._zeilenKontext(entityId));
      }, 500);
    });
    rahmen.addEventListener("pointermove", (e) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) abbrechen();
    });
    rahmen.addEventListener("pointerup", () => { abbrechen(); start = null; });
    rahmen.addEventListener("pointercancel", abbrechen);
    rahmen.addEventListener("pointerleave", abbrechen);
    // M74: keyboard hold on the focused row. HA's row fires its own tap on the Enter keyup,
    // so that one more-info is swallowed like after a pointer hold; reset after the keyup.
    let tasteGehalten = false;
    rahmen.addEventListener("keydown", (e) => {
      const aktion = this._config.row_hold_action;
      if (!devHatAktion(aktion) || !devHalteTaste(e)) return;
      e.preventDefault();
      if (e.key === "Enter") { this._haltVerbraucht = true; tasteGehalten = true; }
      devFuehreAus(this, this._hass, aktion, this._zeilenKontext(entityId));
    });
    rahmen.addEventListener("keyup", (e) => {
      if (!tasteGehalten || e.key !== "Enter") return;
      tasteGehalten = false;
      setTimeout(() => { this._haltVerbraucht = false; }, 0);
    });
  }

  /** Tippen/Halten wie in HA: 500 ms, Bewegung über 10 px bricht ab. */
  _bindeKopf() {
    let timer = null;
    let gehalten = false;
    let start = null;
    const abbrechen = () => { if (timer) { clearTimeout(timer); timer = null; } };
    this._kopf.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".dev-pfeil, .dev-quick")) return;
      gehalten = false;
      start = { x: e.clientX, y: e.clientY };
      abbrechen();
      timer = setTimeout(() => {
        timer = null; gehalten = true;
        devFuehreAus(this, this._hass, this._config.hold_action, this._kopfKontext());
      }, 500);
    });
    this._kopf.addEventListener("pointermove", (e) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) abbrechen();
    });
    this._kopf.addEventListener("pointerup", (e) => {
      if (e.target.closest(".dev-pfeil, .dev-quick")) return;
      const warTimer = Boolean(timer);
      abbrechen();
      if (!gehalten && warTimer) {
        devFuehreAus(this, this._hass, this._config.tap_action, this._kopfKontext());
      }
      start = null;
    });
    this._kopf.addEventListener("pointercancel", abbrechen);
    this._kopf.addEventListener("pointerleave", abbrechen);
    // Der Pfeil klappt immer, unabhängig von tap_action (Spec Abschnitt 6).
    this._pfeil.addEventListener("click", (e) => { e.stopPropagation(); this._umschalten(); });
    this._kopf.setAttribute("role", "button");
    this._kopf.tabIndex = 0;
    this._kopf.addEventListener("keydown", (e) => {
      if (e.target.closest(".dev-pfeil, .dev-quick")) return;
      // M74 (F11): hold by keyboard, before the plain Enter of the tap action.
      if (devHalteTaste(e)) {
        if (!devHatAktion(this._config.hold_action)) return;
        e.preventDefault();
        devFuehreAus(this, this._hass, this._config.hold_action, this._kopfKontext());
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        devFuehreAus(this, this._hass, this._config.tap_action, this._kopfKontext());
      }
    });
  }

  /* ── Zeichnen ───────────────────────────────────────────────────────── */

  _filterForDevice(deviceId) {
    const filter=this._config.filter,active=filter?.include?.length||filter?.exclude?.length;
    if(!active||!this._core){this._filterOff?.();this._filterOff=null;this._filterQuery=null;return null;}
    const spec={filter:{include:filter.include?.length?filter.include:[{entity_id:'*'}],exclude:filter.exclude||[]}};
    const query=this._core.smartQuery(spec,deviceId);
    if(query!==this._filterQuery){this._filterOff?.();this._filterQuery=query;let initial=true;this._filterOff=this._core.subscribe(query,()=>{if(!initial)this._render();});initial=false;}
    return new Set(query.error?[]:query.result.map(row=>row.entity));
  }

  /** Every render runs under `core.track`, so `set hass` can tell own from foreign changes (M15). */
  _render() {
    if (!this._config || !this._hass) return;
    this._gesehen = null;
    if (typeof this._core?.track === "function") this._deps = this._core.track(() => this._zeichneAlles());
    else { this._deps = null; this._zeichneAlles(); }
  }

  /** M15: remembers what this render showed, for `devHassUnveraendert`. */
  _merkeGesehen(ids) {
    const states = this._hass.states || {};
    this._gesehen = { config: this._config, key: devHassSchluessel(this._hass), filter: this._filterQuery?.result, states: [...new Set(ids)].filter(Boolean).map(id => [id, states[id]]) };
  }

  _zeichneAlles() {
    this._geruest();
    const t = this._texte;
    const a = devGeraetAufloesen(this._hass, this._config.entity, this._config.device_id, this._core);
    this._entityId = a.entityId || "";

    if (a.fehler) {
      this._filterOff?.();this._filterOff=null;this._filterQuery=null;
      this._stempel = null;
      this._auf = null;
      // Restfund H: one clear state. Without own title or entity the header would only repeat
      // a placeholder ("Kein Gerät gewählt") beside the cause, so it steps back for the state block.
      this._name.textContent = this._config.title || this._config.entity || "";
      this._name.title = this._name.textContent;
      this._kopf.hidden = !this._name.textContent;
      this._unter.hidden = true;
      this._icon.textContent = "";
      this._icon.hidden = true;
      this._pfeil.hidden = true;
      this._quick.hidden = true;
      this._chips.textContent = "";
      this._tileBehaelter.textContent = "";
      this._liste.textContent = "";
      this._liste.hidden = true;
      this._tileBehaelter.hidden = true;
      this._dienstFehler.hidden = true;
      this._karte.classList.remove("dev-offen");
      const hinweis = t[a.fehler + "Hinweis"];
      buschZustand(this._hinweis, { kind: "error", title: buschFuellen(t[a.fehler], { entity: this._config.entity }),
        ...(hinweis ? { hint: hinweis } : {}) });
      this._merkeGesehen([this._config.entity, this._entityId]);
      return;
    }

    this._auf = a;
    this._kopf.hidden = false;
    const vorlage = devVorlageWaehlen(this._config.template, this._entityId);
    const alle = devEntitaetenDesGeraets(this._hass, a.geraet.id, this._entityId, this._core);
    const allowed=this._filterForDevice(a.geraet.id);
    this._filterShowPrimary=!allowed||allowed.has(this._entityId);
    const gefiltert = devLabelFilter(allowed?alle.filter(e=>allowed.has(e.entity_id)):alle, this._config.labels, this._config.labels_hide);
    const gruppen = devGruppieren(this._hass, gefiltert, this._config);
    const stempel = devStrukturStempel(a.geraet.id, vorlage, gruppen, this._config) + this._entityId + this._filterShowPrimary;
    this._zeilenZahl = gruppen.reduce((n, g) => n + g.ids.length, 0);

    if (stempel !== this._stempel) {
      this._stempel = stempel;
      if (this._core) this._core.metrics.structuralBuilds++;
      this._zeichneKopf(a);
      this._zeichneChips();
      this._baueBausteine(stempel, vorlage, gruppen);
    }
    if (this._name.textContent !== (this._config.title || a.name)) {
      this._name.textContent = this._config.title || a.name;
      BuschUI.header({ node: this._titel, titleNode: this._name, subtitleNode: this._unter, level: 1 });
    }
    if (this._unterText.textContent !== a.untertitel) this._unterText.textContent = a.untertitel;
    if (this._name.title !== this._name.textContent) this._name.title = this._name.textContent;
    if (this._unterText.title !== a.untertitel) this._unterText.title = a.untertitel;
    this._reicheHassDurch();
    this._zeichneQuick();
    this._zeichneMedia(a);
    this._zeigeListe();
    if(this._filterQuery?.error){buschZustand(this._hinweis,{kind:'error',icon:'mdi:filter-remove-outline',title:t.filterFehler});this._filterErrorVisible=true;}else if(this._filterErrorVisible){buschZustand(this._hinweis,null);this._filterErrorVisible=false;}
    this._merkeGesehen([this._config.entity, this._entityId, ...(this._core ? this._core.getDeviceEntities(a.geraet.id).map(e => e?.entity_id) : alle.map(e => e.entity_id))]);
  }

  _zeichneKopf(a) {
    this._name.textContent = this._config.title || a.name;
    BuschUI.header({ node: this._titel, titleNode: this._name, subtitleNode: this._unter, level: 1 });
    this._unter.hidden = !this._config.show_subtitle;
    this._unterText.textContent = a.untertitel;
    if (a.platform) {
      this._brand.hidden = false;
      this._brand.src = `https://brands.home-assistant.io/_/${encodeURIComponent(a.platform)}/icon.png`;
    } else {
      this._brand.hidden = true;
    }
    this._icon.textContent = "";
    this._mediaKey=null;
    this._icon.hidden = false;
    buschZustand(this._hinweis, null);
  }

  _zeichneMedia(a) {
    const state=this._hass.states[this._entityId],metadata={...(state?.attributes||{}),device_picture:a.geraet.picture,icon:a.eintrag?.icon||state?.attributes?.icon};
    const fallback=({light:'mdi:lightbulb',switch:'mdi:toggle-switch',fan:'mdi:fan',cover:'mdi:window-shutter',lock:'mdi:lock',climate:'mdi:thermostat',media_player:'mdi:speaker',button:'mdi:gesture-tap-button'})[devDomain(this._entityId)]||'mdi:devices';
    const key=JSON.stringify(buschMediaResolve(this._config,metadata,fallback));
    if(key!==this._mediaKey){this._mediaKey=key;this._icon.replaceChildren(buschMedia(this._config,metadata,fallback,'dev-media'));}
  }

  _zeichneQuick() {
    const state=this._hass.states[this._entityId];
    const controls=this._config.quick_controls&&this._filterShowPrimary?devQuickControls(state?{...state,entity_id:this._entityId}:null):[];
    this._quick.hidden=!controls.length;
    const key=JSON.stringify([this._entityId,controls.map(({value,disabled,...c})=>c)]);
    if(key!==this._quickKey){
      for(const old of this._quickNodes||[]){clearTimeout(old._devQuickTimer);clearTimeout(old._devQuickKeyTimer);old._devQuickPending=old._devQuickBusy=null;}
      this._quickKey=key;this._quickGeneration=(this._quickGeneration||0)+1;this._quick.replaceChildren();this._quickNodes=[];this._quickOutputs=[];
      const entityId=this._entityId,generation=this._quickGeneration;
      for(const c of controls){
        const wrap=document.createElement('label'),label=this._texte[c.label||c.id];
        wrap.className='dev-quick-item';
        const el=document.createElement(c.kind==='select'?'select':c.kind==='range'?'input':'button');
        el.dataset.control=c.id;el.setAttribute('aria-label',label);el.title=label;
        if(c.kind){const text=document.createElement('span');text.textContent=label;wrap.appendChild(text);}
        let output;
        if(c.kind==='range'){
          el.type='range';el.min=c.min;el.max=c.max;el.step=c.step;
          output=document.createElement('output');output.className='dev-quick-value';wrap.appendChild(output);
        }
        else if(c.kind==='select'){for(const value of c.options){const option=document.createElement('option');option.value=value;option.textContent=(c.id==='hvac_mode'?this._hass.localize?.('component.climate.entity_component._.state.'+value):undefined)||value;el.appendChild(option);}}
        else{el.type='button';el.textContent=label;}
        const current=()=>entityId===this._entityId&&generation===this._quickGeneration;
        const reset=()=>{if(!current())return;el._devQuickDraft=false;this._zeichneQuick();};
        // M14: a sent slider value stays at the element until HA reports it, the call fails or the hold ends.
        const drop=pending=>{if(el._devQuickPending!==pending)return;clearTimeout(el._devQuickTimer);el._devQuickPending=null;if(current())this._zeichneQuick();};
        const send=(value,pending)=>this._quickAction(c.id,value,entityId,generation).then(ok=>{if(!ok&&pending)drop(pending);});
        // M14: the power button is busy in the same tick; new state, error or the hold end release it.
        const idle=()=>{if(!el._devQuickBusy)return;clearTimeout(el._devQuickTimer);el._devQuickBusy=null;el.removeAttribute('aria-busy');el.classList.remove('dev-quick-pending');el.textContent=label;el.setAttribute('aria-label',label);el.title=label;};
        el._devQuickIdle=idle;
        if(c.kind){
          el.addEventListener('input',()=>{
            if(!current()||el.disabled)return;
            el._devQuickDraft=true;
            if(output){output.textContent=this._quickValue(c,Number(el.value));el.setAttribute('aria-valuetext',output.textContent);}
          });
          // M14: a pending keyboard batch goes out on blur instead of waiting for its timer.
          el.addEventListener('blur',()=>{if(el._devQuickKeyTimer){clearTimeout(el._devQuickKeyTimer);el._devQuickKeyTimer=null;el._devQuickFlush?.();}reset();});
          el.addEventListener('pointercancel',reset);
          // M14: a change between keydown and keyup comes from the keyboard.
          el.addEventListener('pointerdown',()=>{el._devQuickKeyboard=false;});
          el.addEventListener('keyup',()=>{el._devQuickKeyboard=false;});
          el.addEventListener('keydown',event=>{
            if(event.key==='Escape'){event.preventDefault();if(el._devQuickKeyTimer){clearTimeout(el._devQuickKeyTimer);el._devQuickKeyTimer=null;drop(el._devQuickPending);}reset();return;}
            if(event.key!=='Tab')el._devQuickKeyboard=true;
          });
        }
        el.addEventListener(c.kind?'change':'click',()=>{
          if(!current()||el._devQuickBusy)return;
          const value=c.kind==='range'?Number(el.value):el.value;
          el._devQuickDraft=false;
          if(c.kind==='range'){
            clearTimeout(el._devQuickTimer);
            const pending=el._devQuickPending={value,from:el._devQuickHa};
            el._devQuickTimer=setTimeout(()=>drop(pending),DEV_QUICK_HOLD_MS);
            clearTimeout(el._devQuickKeyTimer);el._devQuickKeyTimer=null;
            // M14: keyboard steps are collected for DEV_QUICK_KEY_MS and only the last value is sent.
            if(el._devQuickKeyboard){el._devQuickFlush=()=>{el._devQuickFlush=null;send(value,pending);};el._devQuickKeyTimer=setTimeout(()=>{el._devQuickKeyTimer=null;el._devQuickFlush?.();},DEV_QUICK_KEY_MS);}
            else send(value,pending);
          }else{
            if(c.kind==='select'){
              // M14: a chosen option stays at the element until HA reports it, the call fails or the hold ends.
              clearTimeout(el._devQuickTimer);
              const pending=el._devQuickPending={value,from:el._devQuickHa};
              el._devQuickTimer=setTimeout(()=>drop(pending),DEV_QUICK_HOLD_MS);
              send(value,pending);
            }else if(c.id==='power'){
              const pendingLabel=this._texte.power_pending;
              el._devQuickBusy={state:this._hass.states[entityId]};
              el.setAttribute('aria-busy','true');el.classList.add('dev-quick-pending');el.textContent=pendingLabel;el.setAttribute('aria-label',pendingLabel);el.title=pendingLabel;
              el._devQuickTimer=setTimeout(idle,DEV_QUICK_HOLD_MS);
              this._quickAction(c.id,value,entityId,generation).then(ok=>{if(!ok)idle();});
            }else send(value,null);
          }
          this._zeichneQuick();
        });
        wrap.appendChild(el);this._quick.appendChild(wrap);this._quickNodes.push(el);this._quickOutputs.push(output);
      }
    }
    controls.forEach((c,i)=>{const el=this._quickNodes[i];el.disabled=c.disabled;if(c.disabled)el._devQuickDraft=false;
      // M14: HA moved away from the value seen at send time (echo or other change), reached the held value, or the control went unavailable.
      const p=el._devQuickPending,select=c.kind==='select';if(p&&(c.disabled||(select?c.value!==p.from||c.value===p.value:Number(c.value)!==Number(p.from)||Math.abs(Number(c.value)-p.value)<c.step/2))){clearTimeout(el._devQuickTimer);el._devQuickPending=null;}
      el._devQuickHa=c.value;
      if(el._devQuickBusy&&(c.disabled||state!==el._devQuickBusy.state))el._devQuickIdle?.();
      if(c.kind&&!el._devQuickDraft)el.value=el._devQuickPending?el._devQuickPending.value:c.value??'';const output=this._quickOutputs[i];if(output){output.textContent=this._quickValue(c,Number(el.value));el.setAttribute('aria-valuetext',output.textContent);}});
  }

  _quickValue(control,value) {
    const percent=['brightness','percentage','position','volume'].includes(control.id);
    const n=control.id==='brightness'?value/255*100:control.id==='volume'?value*100:value;
    const unit=percent?'%':control.unit||this._hass?.config?.unit_system?.temperature||'';
    return new Intl.NumberFormat(this._hass?.locale?.language||'en',{maximumFractionDigits:percent?0:1}).format(n)+(unit?' '+unit:'');
  }

  async _quickAction(id,value,entityId=this._entityId,generation=this._quickGeneration) {
    if(entityId!==this._entityId||generation!==this._quickGeneration)return false;
    if(!this._config.quick_controls||!this._filterShowPrimary)return false;
    const state=this._hass?.states?.[this._entityId],c=devQuickControls(state?{...state,entity_id:this._entityId}:null).find(c=>c.id===id);
    if(!c||c.disabled)return false;
    const data={entity_id:this._entityId};
    if(c.kind==='range'){if(typeof value!=='number'||!Number.isFinite(value)||value<c.min||value>c.max)return false;data[c.param]=value;}
    if(c.kind==='select'){if(!c.options.includes(value))return false;data[c.param]=value;}
    // M14: true once HA accepted the call; false lets the caller drop its held value or busy state.
    try{await this._hass.callService(this._entityId.split('.')[0],c.service,data);return true;}catch(error){this._zeigeDienstFehler(error);return false;}
  }

  _zeichneChips() {
    if(!this._chips)return;
    this._chips.textContent='';
    this._chips.hidden=true;
  }

  /** Tile und Zeilen von HA. Asynchron; eine veraltete Antwort (Stempel
   *  inzwischen anders) wird verworfen. */
  async _baueBausteine(stempel, vorlage, gruppen) {
    const t = this._texte;
    this._tileBehaelter.textContent = "";
    this._liste.textContent = "";
    this._tile = null;
    this._zeilen = [];
    this._tileBehaelter.appendChild(buschZustand(document.createElement("div"), { kind: "loading", title: t.laden }));

    const helfer = await devHelferLaden();
    if (this._stempel !== stempel) return;
    this._tileBehaelter.textContent = "";
    if (!helfer) {
      this._helferFehlt = true;
      buschZustand(this._hinweis, { kind: "error", title: t.helferFehlt });
      this._zeigeListe();
      return;
    }

    try {
      if (this._entityId && this._filterShowPrimary) {
      const tile = helfer.createCardElement({
        type: "tile",
        entity: this._entityId,
        features: DEV_VORLAGEN[vorlage].features.map((f) => ({ ...f })),
      });
      this._tile = tile;
      this._tileBehaelter.appendChild(tile);
      }
    } catch (e) {
      this._tile = null;
    }

    const geraeteName = this._auf ? this._auf.name : "";
    for (const g of gruppen) {
      const block = document.createElement("div");
      block.className = "dev-gruppe";
      block.dataset.gruppe = g.gruppe;
      // Seit 0.11.0 ist JEDE Gruppe klappbar, nicht mehr nur Konfiguration
      // und Diagnose; der Startzustand kommt aus `groups_open`.
      const kopf = document.createElement("button");
      kopf.className = "dev-gruppe-kopf";
      kopf.type = "button";
      const pfeil = document.createElement("ha-icon");
      pfeil.className = "dev-gruppe-pfeil";
      pfeil.setAttribute("icon", "mdi:chevron-down");
      pfeil.icon = "mdi:chevron-down";
      kopf.appendChild(pfeil);
      if (this._zu[g.gruppe] === undefined) {
        this._zu[g.gruppe] = !devGruppeOffen(this._config, g.gruppe);
      }
      if (this._zu[g.gruppe]) block.classList.add("dev-zu");
      kopf.setAttribute("aria-expanded", String(!this._zu[g.gruppe]));
      kopf.addEventListener("click", () => {
        this._zu[g.gruppe] = !this._zu[g.gruppe];
        block.classList.toggle("dev-zu", this._zu[g.gruppe]);
        kopf.setAttribute("aria-expanded", String(!this._zu[g.gruppe]));
      });
      const text = document.createElement("span");
      text.className = "dev-gruppe-text";
      text.textContent = `${t["gruppe_" + g.gruppe]} (${g.ids.length})`;
      kopf.appendChild(text);
      const zeilen = document.createElement("div");
      zeilen.className = "dev-zeilen";
      for (const id of g.ids) {
        try {
          const voll = devAnzeigename(this._hass, this._core?.getEntity(id)?.registry || this._hass.entities?.[id]);
          const kurz = devKurzname(voll, geraeteName, devDomainName(t, id));
          const zeile = helfer.createRowElement({ entity: id, name: kurz });
          const rahmen = document.createElement("div");
          rahmen.className = "dev-zeile";
          rahmen.dataset.entity = id;
          // M60: the row shows the name; the entity ID stays secondary, as tooltip.
          rahmen.title = id;
          rahmen.appendChild(zeile);
          this._bindeZeile(rahmen, id);
          this._zeilen.push(zeile);
          zeilen.appendChild(rahmen);
        } catch (e) { /* eine kaputte Zeile reißt die anderen nicht mit */ }
      }
      // M61: the group name is the one level-2 section heading; the toggle sits inside it (accordion pattern).
      const ueberschrift = BuschUI.sectionHeading({ node: document.createElement("div") });
      ueberschrift.classList.add("dev-gruppe-ueberschrift");
      ueberschrift.appendChild(kopf);
      block.append(ueberschrift, zeilen);
      this._liste.appendChild(block);
    }
    // Auch der reine AUSSCHLUSS kann die Liste leeren — am 10.09.2026 an
    // echten Daten gesehen: Label `ignore` auf allen Entitaeten eines
    // Zigbee-Schalters. Ohne diese Zeile blieb die Liste stumm leer.
    if (!gruppen.length && (!this._entityId || !this._filterShowPrimary || this._config.filter || this._config.labels.length || this._config.labels_hide.length)) {
      const titel = this._config.filter || this._config.labels.length || this._config.labels_hide.length ? t.keineTreffer : t.keineGeraeteEntitaeten;
      this._liste.appendChild(buschZustand(document.createElement("div"), { kind: "empty", icon: "mdi:filter-variant", title: titel }));
    }
    this._reicheHassDurch();
    this._zeigeListe();
  }

  _reicheHassDurch() {
    if (this._tile) this._tile.hass = this._hass;
    for (const z of this._zeilen || []) z.hass = this._hass;
    if (this._stateIcon && this._auf) {
      this._stateIcon.hass = this._hass;
      this._stateIcon.stateObj = this._hass.states[this._entityId];
    }
  }

  _zeigeListe() {
    // Zugeklappt bleiben nur Icon, Name, Untertitel und die Marken stehen —
    // auch das Bedienelement verschwindet (Spec 0.11.0, Abschnitt 6).
    const offen = Boolean(this._offen) && !this._helferFehlt;
    this._pfeil.hidden = Boolean(this._helferFehlt);
    this._tileBehaelter.hidden = !offen || !this._filterShowPrimary;
    this._liste.hidden = !offen;
    this._karte.classList.toggle("dev-offen", offen);
    const t = this._texte;
    this._kopf.setAttribute("aria-expanded", String(offen));
    this._pfeil.setAttribute("aria-expanded", String(offen));
    this._pfeil.setAttribute("aria-label", offen ? t.zuklappen : t.aufklappen);
    this._pfeil.setAttribute("title", offen ? t.zuklappen : t.aufklappen);
  }


}

class BuschDeviceCardEditor extends BuschEditorBase {
  setConfig(config) {
    if (!this._acceptConfig(config,devMigriereKonfig)) return;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  /** Die Daten, die `ha-form` sieht: Konfiguration plus die zwei Arten. */
  _daten() {
    return {
      ...DEV_STANDARD,
      ...this._config,
      tap_kind: devArtVon(this._config.tap_action || DEV_STANDARD.tap_action),
      hold_kind: devArtVon(this._config.hold_action || DEV_STANDARD.hold_action),
    };
  }

  _render() {
    if (!this._hass || !this._config) return;
    this._texte = buschTexte(TEXTE_BUSCH_DEVICE_CARD, this._hass);
    if (!this._form) {
      this._form = BuschUI.ha.form();
      this._form.computeLabel = (s) => this._texte.labels[s.name] || s.name;
      this._form.computeHelper = (s) => this._texte.helpers[s.name] || "";
      this._form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        this._uebernehmen(event.detail.value);
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    // M48: schema and data only when the config or the language changed; a foreign update only passes hass.
    const sprache = buschSprache(this._hass);
    if (this._formDaten !== this._config || this._formSprache !== sprache) {
      this._formDaten = this._config;
      this._formSprache = sprache;
      // Gefiltert wird gegen die ZUSAMMENGEFUEHRTEN Daten, nicht gegen die rohe
      // Konfiguration: Ohne gesetzten Wert steht dort gar keine Aktion, und die
      // Vorgabe `expand` haette den HA-Editor faelschlich eingeblendet.
      const daten = this._daten();
      this._form.schema = buschSchemaMitTexten(devSchemaFuer(daten).filter(e=>!['filter','labels','labels_hide'].includes(e.name)), this._texte);
      this._form.data = daten;
    }
    this._renderFilter();
  }

  _renderFilter() {
    if(!this._filterHost){this._filterHost=document.createElement('div');this._filterRoot=this._filterHost.attachShadow({mode:'open'});this.insertBefore(this._filterHost,this._form);}
    const key=buschCoreKey([this._config.filter,this._config.labels,this._config.labels_hide,buschSprache(this._hass)]);
    if(key===this._filterStamp){this._labelForm.hass=this._hass;return;}
    this._filterStamp=key;
    const root=this._filterRoot,t=this._texte,smart=buschTexte(TEXTE_BUSCH_SMART_ENTITIES,this._hass);
    const wasOpen=this._filterDetails?.open??false;
    root.replaceChildren(buschSmartElement('style',BUSCH_SMART_EDITOR_CSS));
    const section=buschSmartElement('details');section.open=wasOpen;this._filterDetails=section;section.append(buschSmartElement('summary',t.texte.filterBereich));root.append(section);
    const body=buschSmartElement('div');body.className='body';section.append(body);body.append(buschSmartElement('p',t.texte.filterHilfe));
    const labels=buschSmartElement('ha-form');this._labelForm=labels;labels.hass=this._hass;labels.computeLabel=s=>t.labels[s.name];labels.computeHelper=s=>t.helpers[s.name];labels.schema=SCHEMA_BUSCH_DEVICE_CARD.filter(e=>['labels','labels_hide'].includes(e.name));labels.data={labels:this._config.labels||[],labels_hide:this._config.labels_hide||[]};labels.computeLabel=s=>t.labels[s.name];labels.computeHelper=s=>t.helpers[s.name];labels.addEventListener('value-changed',event=>{event.stopPropagation();this._uebernehmen({...this._daten(),...event.detail.value});});body.append(labels);
    for(const name of ['include','exclude']){
      const heading=buschSmartElement('h4',smart[name]);body.append(heading);
      const rules=this._config.filter?.[name]||[];
      const currentRules=()=>this._config.filter?.[name]||[];
      const update=(next,render=true)=>this._emit({...this._config,filter:{...this._config.filter,[name]:next}},render);
      rules.forEach((rule,i)=>{const wrap=buschSmartElement('div');body.append(wrap);buschSmartFilterBuilder(wrap,rule,(v,render=true)=>update(currentRules().map((r,j)=>i===j?v:r),render),smart,BUSCH_DEVICE_FILTER_RULES);wrap.append(buschSmartButton(smart.remove,()=>update(currentRules().filter((_,j)=>i!==j))));});
      body.append(buschSmartButton(smart.add,()=>update([...currentRules(),{state:name==='exclude'?'unavailable':'on'}])));
    }
  }

  /**
   * Aus den Formulardaten wieder eine Konfiguration machen.
   *
   * Die beiden Art-Felder werden entfernt: `ha-form` reicht bei
   * `value-changed` immer das ganze Datenobjekt zurück, und ungefiltert
   * stünden sie im Dashboard-YAML.
   */
  _uebernehmen(werte) {
    const neu = { ...this._config, ...werte };
    for (const geste of ["tap", "hold"]) {
      const art = werte[geste + "_kind"];
      const feld = geste + "_action";
      if (art === "expand" || art === "device-page") neu[feld] = { action: art };
      else if (devArtVon(neu[feld]) !== "ha") neu[feld] = { action: "more-info" };
      delete neu[geste + "_kind"];
    }
    // Explicit opt-in false is persisted; defaults for older fields stay compact.
    for (const [schluessel, vorgabe] of Object.entries(DEV_STANDARD)) {
      if (!["quick_controls","display_mode","image","icon"].includes(schluessel) && JSON.stringify(neu[schluessel]) === JSON.stringify(vorgabe)) delete neu[schluessel];
    }
    this._emit(neu);
  }

  _emit(config, render=true) {
    this._publishConfig(config);
    if(render) this._render();
    else this._filterStamp=buschCoreKey([config.filter,config.labels,config.labels_hide,buschSprache(this._hass)]);
  }
}


const waehlerKalender = buschTexte(TEXTE_BUSCH_CALENDAR_CARD);

BuschUI.register("busch-calendar-card", BuschCalendarCard, {
  type: "busch-calendar-card",
  name: waehlerKalender.name,
  description: waehlerKalender.description,
  preview: false,
  documentationURL: "https://github.com/luukkii123/ha-busch-cards",
});
BuschUI.register("busch-calendar-card-editor", BuschCalendarCardEditor);


const waehlerGeraet = buschTexte(TEXTE_BUSCH_DEVICE_CARD);

BuschUI.register("busch-device-card", BuschDeviceCard, {
  type: "busch-device-card",
  name: waehlerGeraet.name,
  description: waehlerGeraet.description,
  preview: false,
  documentationURL: "https://github.com/luukkii123/ha-busch-cards",
});
BuschUI.register("busch-device-card-editor", BuschDeviceCardEditor);
const BUSCH_SMART_RULES = ['domain','state','entity_id','name','group','area','floor','level','device','label','device_manufacturer','device_model','integration','hidden_by','attributes','last_changed','last_updated','last_triggered','entity_category','not','or','and','options','type','sort'];
const BUSCH_DEVICE_FILTER_RULES=BUSCH_SMART_RULES.filter(key=>!['options','type','sort'].includes(key));
function buschSmartConfig(config) {
  const result=BuschUI.validateConfig(config,{normalize:config=>{
  if(!config || (!config.entities&&!config.filter))throw new Error('filter / entities');
  const copy=JSON.parse(JSON.stringify(config));
  for(const rule of [...(copy.filter?.include||[]),...(copy.filter?.exclude||[])]) for(const key of Object.keys(rule)) if(rule.type===undefined&&!BUSCH_SMART_RULES.includes(key.trim().split(' ')[0]))throw new Error('Unknown rule: '+key);
  if(copy.value&&!['entity_id','device_id','attribute'].includes(copy.value.type))throw new Error('value.type');
  if(Object.hasOwn(copy,'item'))buschSmartItem(copy,null);
  return {...copy,type:'custom:busch-smart-entities'};
  }});
  if(!result.ok)throw result.error;
  return result.value;
}
/* Bind only own object properties; never traverse prototypes or share template values. */
function buschSmartItem(config,value){
  const item=config.item,path=config.item_param;
  if(!item||Array.isArray(item)||typeof item!=='object'||typeof item.type!=='string'||!item.type.trim())throw buschKonfigFehler(TEXTE_BUSCH_SMART_ENTITIES,'item_karte');
  const parts=typeof path==='string'?path.split('.'):[];
  if(!parts.length||parts.some(k=>!k.trim()||k!==k.trim()||/^\d+$/.test(k)||['__proto__','prototype','constructor'].includes(k)))throw buschKonfigFehler(TEXTE_BUSCH_SMART_ENTITIES,'item_pfad');
  const result=JSON.parse(JSON.stringify(item));let target=result;
  for(const key of parts.slice(0,-1)){
    if(!Object.hasOwn(target,key))Object.defineProperty(target,key,{value:{},enumerable:true,writable:true,configurable:true});
    if(!target[key]||typeof target[key]!=='object'||Array.isArray(target[key]))throw buschKonfigFehler(TEXTE_BUSCH_SMART_ENTITIES,'item_pfad_skalar');
    target=target[key];
  }
  Object.defineProperty(target,parts.at(-1),{value:JSON.parse(JSON.stringify(value??null)),enumerable:true,writable:true,configurable:true});
  return result;
}
function buschSmartCardConfig(config,result){
  const key=config.card_param||'entities';
  if(Object.hasOwn(config,'item'))return JSON.parse(JSON.stringify({type:'entities',...config.card,[key]:result.map(value=>buschSmartItem(config,value))}));
  return JSON.parse(JSON.stringify({type:'entities',[key]:result,...config.card}));
}
const TEXTE_BUSCH_SMART_ENTITIES = {
 de:{itemSection:'Karte pro Ergebnis',itemHelp:'Jeder Ergebniswert wird nach Deduplizierung und Begrenzung in eine eigene Kopie der Vorlage eingesetzt. Vorgabe: reine Wertausgabe.',filters:'Filter',more:'Weitere Optionen',navigation:'Konfigurationsbereiche',is:'ist',operator:'Operator',name:'Busch Smart Entities',description:'Filtert Entitäten nach Regeln und füllt damit eine beliebige Zielkarte.',loading:'Entitäten und Register werden geladen.',error:'Die Abfrage konnte nicht ausgeführt werden.',registry:'Registerdaten konnten nicht vollständig geladen werden. Bitte Rechte und Verbindung prüfen.',javascript:'JavaScript-Abfrage · Optimierung begrenzt',template:'Template-Abfrage · Optimierung begrenzt',declarative:'Deklarative Abfrage',target:'Zielkarte',static:'Statische Entities',include:'Include-Filter',exclude:'Exclude-Filter',templateSection:'Template',sortSection:'Sortierung',display:'Anzeige',advanced:'Erweitert',output:'Ergebnisausgabe',add:'Hinzufügen',remove:'Entfernen',rule:'Regel',and:'UND',or:'ODER',not:'NICHT',field:'Feld',value:'Wert',kind:'Typ',property:'Eigenschaft',string:'Text',number:'Zahl',boolean:'Ja/Nein',object:'Objekt',array:'Liste',null:'Leerwert',import:'Auto-Entities-Konfiguration übernehmen',importHelp:'Konfiguration als JSON einfügen. Alle Felder bleiben erhalten; nur der Kartentyp wird ersetzt.',invalid:'Ungültige Konfiguration.',json:'Erweiterte Kartenkonfiguration',preview:'Ergebnisvorschau',valueHelp:'Ohne Wertausgabe bleiben Entity-Zeilen erhalten. Device-IDs und Attribute benötigen eine Zielkarte, die diese Werte akzeptiert. Eindeutige Werte werden vor globaler Begrenzung gebildet.',filterHelp:'Regeln innerhalb eines Filters sind UND-verknüpft. Weitere Include-Filter fügen Treffer hinzu. Vorgabe: keine Filter.',labels:{card:'Zielkartenoptionen',item:'Kartenvorlage',item_enabled:'Karte pro Ergebnis erzeugen',item_type:'Ergebniskartentyp',item_param:'Bindungspfad',entities:'Statische Entities',filter:'Filter',value:'Ergebnisausgabe',sort:'Sortierung',else:'Alternative Karte',card_type:'Kartentyp',card_param:'Zielparameter',template:'Jinja-Template',show_empty:'Leere Karte anzeigen',unique:'Eindeutige Entity-Zeilen',debug:'Debug anzeigen',value_type:'Ausgabe',attribute:'Attributpfad',missing:'Fehlende Werte',unique_values:'Nur eindeutige Werte',method:'Sortieren nach',reverse:'Absteigend',ignore_case:'Großschreibung ignorieren',numeric:'Numerisch',ip:'IP-Adressen',sort_attribute:'Sortierattribut',first:'Erster Treffer',count:'Anzahl'},helpers:{card:'Weitere Optionen der Zielkarte als typisiertes Objekt bearbeiten. Vorgabe: Entities.',item:'Statische Optionen für jede Ergebniskarte. Vorgabe: keine Vorlage.',item_enabled:'Erzeugt aus jedem ausgegebenen Wert eine Karte. Vorgabe: aus.',item_type:'Kartentyp je Treffer, auch beliebige Custom Cards. Vorgabe: Tile.',item_param:'Objektpfad für den Wert, z. B. device_id oder config.target; keine Listenindizes. Vorgabe beim Aktivieren: entity.',entities:'Feste Entities vor dynamischen Treffern. Vorgabe: keine.',filter:'Rekursive Include-/Exclude-Regeln. Vorgabe: keine.',value:'Werte aus Treffern extrahieren. Vorgabe: Entity-Zeilen.',sort:'Globale Sortierung und Begrenzung. Vorgabe: unverändert.',else:'Karte für leere Ergebnisse. Vorgabe: keine.',card_type:'Zielkarte wählen. Vorgabe: Entities.',card_param:'Parameter der Zielkarte, der Treffer erhält. Vorgabe: entities.',template:'Home Assistant berechnet das Template. Vorgabe: kein Template.',show_empty:'Leere Ergebnisse anzeigen. Vorgabe: ein.',unique:'Ganze Zeilen oder nur Entity-IDs vergleichen. Vorgabe: aus.',debug:'Abfragezähler und Laufzeit anzeigen. Vorgabe: aus.',value_type:'Entity-Zeilen oder extrahierte Werte ausgeben. Vorgabe: Entity-Zeilen.',attribute:'Freier verschachtelter Attributpfad, etwa network.details.interface. Vorgabe: leer.',missing:'Fehlende Zuordnung überspringen oder null ausgeben. Vorgabe: überspringen.',unique_values:'Tatsächlich ausgegebene Werte deduplizieren. Vorgabe: aus.',method:'Name sortiert nach der ersten Treffer-Entity, Gerätename nach dem Register. Vorgabe: unverändert.',reverse:'Sortierreihenfolge umkehren. Vorgabe: aus.',ignore_case:'Text ohne Groß-/Kleinschreibung vergleichen. Vorgabe: aus.',numeric:'Zahlen statt Text vergleichen. Vorgabe: aus.',ip:'IP-Adressen numerisch vergleichen. Vorgabe: aus.',sort_attribute:'Attribut für die Sortierung. Vorgabe: leer.',first:'Anfang bei null zählen. Vorgabe: 0.',count:'Maximale Trefferzahl. Leer lässt alle Treffer zu.'}},
 en:{itemSection:'Card per result',itemHelp:'After deduplication and pagination, each result value is inserted into its own copy of the template. Default: raw values.',filters:'Filters',more:'More options',navigation:'Configuration sections',is:'is',operator:'Operator',name:'Busch Smart Entities',description:'Filters entities by rules and fills any target card with them.',loading:'Loading entities and registries.',error:'The query could not be evaluated.',registry:'Registry data could not be loaded completely. Check permissions and connection.',javascript:'JavaScript query · limited optimization',template:'Template query · limited optimization',declarative:'Declarative query',target:'Target card',static:'Static entities',include:'Include filters',exclude:'Exclude filters',templateSection:'Template',sortSection:'Sorting',display:'Display',advanced:'Advanced',output:'Result output',add:'Add',remove:'Remove',rule:'Rule',and:'AND',or:'OR',not:'NOT',field:'Field',value:'Value',kind:'Type',property:'Property',string:'Text',number:'Number',boolean:'Boolean',object:'Object',array:'List',null:'Null',import:'Import auto-entities configuration',importHelp:'Paste configuration as JSON. All fields are preserved; only the card type changes.',invalid:'Invalid configuration.',json:'Advanced card configuration',preview:'Result preview',valueHelp:'Without value output, entity rows are preserved. Device IDs and attributes require a target card that accepts these values. Unique values are calculated before global pagination.',filterHelp:'Rules within a filter use AND. Additional include filters add matches. Default: no filters.',labels:{card:'Target card options',item:'Card template',item_enabled:'Card per result',item_type:'Result card type',item_param:'Binding path',entities:'Static entities',filter:'Filters',value:'Result output',sort:'Sorting',else:'Alternative card',card_type:'Card type',card_param:'Target parameter',template:'Jinja template',show_empty:'Show empty card',unique:'Unique entity rows',debug:'Show debug',value_type:'Output',attribute:'Attribute path',missing:'Missing values',unique_values:'Unique values only',method:'Sort by',reverse:'Descending',ignore_case:'Ignore case',numeric:'Numeric',ip:'IP addresses',sort_attribute:'Sort attribute',first:'First match',count:'Count'},helpers:{card:'Edit further target card options as a typed object. Default: Entities.',item:'Static options for each result card. Default: no template.',item_enabled:'Creates a card from each output value. Default: off.',item_type:'Card type per result, including any custom card. Default: Tile.',item_param:'Object path for the value, e.g. device_id or config.target; no array indices. Default when enabled: entity.',entities:'Fixed entities before dynamic matches. Default: none.',filter:'Recursive include/exclude rules. Default: none.',value:'Extract values from matches. Default: entity rows.',sort:'Global sorting and pagination. Default: unchanged.',else:'Card for empty results. Default: none.',card_type:'Choose the target card. Default: Entities.',card_param:'Target parameter receiving the results. Default: entities.',template:'Home Assistant evaluates the template. Default: no template.',show_empty:'Display empty results. Default: on.',unique:'Compare complete rows or entity IDs only. Default: off.',debug:'Show query counters and execution time. Default: off.',value_type:'Output entity rows or extracted values. Default: entity rows.',attribute:'Free nested attribute path, for example network.details.interface. Default: empty.',missing:'Skip missing values or output null. Default: skip.',unique_values:'Deduplicate the actual output values. Default: off.',method:'Name sorts by the first matching entity; device name uses the registry. Default: unchanged.',reverse:'Reverse sort order. Default: off.',ignore_case:'Compare text without case. Default: off.',numeric:'Compare numbers instead of text. Default: off.',ip:'Compare IP addresses numerically. Default: off.',sort_attribute:'Attribute used for sorting. Default: empty.',first:'Zero-based start offset. Default: 0.',count:'Maximum results. Empty allows all results.'}}
};
Object.assign(TEXTE_BUSCH_SMART_ENTITIES.de, {
 texte:{item_karte:'item: Kartenobjekt mit type erforderlich',item_pfad:'item_param: ungültiger Objektpfad',item_pfad_skalar:'item_param: Pfad führt durch Einzelwert oder Liste',unique_false:'Aus',unique_true:'Ganze Zeilen',unique_entity:'Entity-ID',value_type_rows:'Entity-Zeilen',value_type_entity_id:'Entity-ID',value_type_device_id:'Geräte-ID',value_type_attribute:'Attribut',missing_skip:'Überspringen',missing_null:'Leerwert (null)',method_none:'Unverändert',method_domain:'Domain',method_entity_id:'Entity-ID',method_name:'Name',method_device_name:'Gerätename',method_device:'Gerät',method_area:'Bereich',method_state:'Zustand',method_attribute:'Attribut',method_last_changed:'Letzte Zustandsänderung',method_last_updated:'Letzte Aktualisierung',method_last_triggered:'Letzte Auslösung',card_type_entities:'Entitäten',card_type_grid:'Raster',card_type_glance:'Übersicht',card_type_map:'Karte', 'card_type_vertical-stack':'Vertikaler Stapel',item_type_tile:'Kachel'},
 addRule:'Regel hinzufügen',moreTab:'Optionen',boolTrue:'Ja',boolFalse:'Nein',
 rules:{domain:'Domain',state:'Zustand',entity_id:'Entity-ID',name:'Name',group:'Gruppe',area:'Bereich',floor:'Etage',level:'Stockwerk',device:'Gerät',label:'Label',device_manufacturer:'Hersteller',device_model:'Modell',integration:'Integration',hidden_by:'Verborgen durch',attributes:'Attribute',last_changed:'Letzte Zustandsänderung',last_updated:'Letzte Aktualisierung',last_triggered:'Letzte Auslösung',entity_category:'Entity-Kategorie',not:'NICHT',or:'ODER',and:'UND',options:'Zeilenoptionen',type:'Zeilentyp',sort:'Lokale Sortierung'}
});
Object.assign(TEXTE_BUSCH_SMART_ENTITIES.en, {addRule:'Add rule',moreTab:'Options',boolTrue:'Yes',boolFalse:'No',texte:{item_karte:'item: expected a card object with type',item_pfad:'item_param: invalid object path',item_pfad_skalar:'item_param: path crosses a scalar or array',method_device_name:'Device name',method_none:'Unchanged',method_domain:'Domain',method_entity_id:'Entity ID',method_name:'Name',method_device:'Device',method_area:'Area',method_state:'State',method_attribute:'Attribute',method_last_changed:'Last changed',method_last_updated:'Last updated',method_last_triggered:'Last triggered',card_type_entities:'Entities',card_type_grid:'Grid',card_type_glance:'Glance',card_type_map:'Map','card_type_vertical-stack':'Vertical stack',item_type_tile:'Tile'},rules:{domain:'Domain',state:'State',entity_id:'Entity ID',name:'Name',group:'Group',area:'Area',floor:'Floor',level:'Level',device:'Device',label:'Label',device_manufacturer:'Manufacturer',device_model:'Model',integration:'Integration',hidden_by:'Hidden by',attributes:'Attributes',last_changed:'Last changed',last_updated:'Last updated',last_triggered:'Last triggered',entity_category:'Entity category',not:'NOT',or:'OR',and:'AND',options:'Row options',type:'Row type',sort:'Local sorting'}});
const BUSCH_SMART_EDITOR_CSS = BuschUI.editorStyles + `:host{display:block;color:var(--primary-text-color)}*{box-sizing:border-box}details{margin-block:var(--ha-space-4,16px)}summary{cursor:pointer;font-weight:var(--ha-font-weight-medium,500);padding-block:var(--ha-space-2,8px);min-height:var(--ha-space-11,44px)}.body{display:grid;gap:var(--ha-space-2,8px);min-width:0}p,pre{overflow-wrap:anywhere;white-space:pre-wrap;color:var(--secondary-text-color);margin:0}button,input,select,textarea{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);max-width:100%;min-width:0;border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);padding:var(--ha-space-2,8px)}button{cursor:pointer;color:color-mix(in srgb,var(--primary-color) 50%,var(--primary-text-color))}.row{display:flex;flex-wrap:wrap;gap:var(--ha-space-2,8px);align-items:center}.row>*{flex:1;min-width:0}.node{margin-inline-start:var(--ha-space-2,8px);padding-block:var(--ha-space-2,8px)}.hint{font-size:var(--ha-font-size-s,12px)}textarea{width:100%;min-height:var(--ha-space-20,80px)}ha-form{display:block;min-width:0}
/* M26: rule value inputs, field selects and the object editor were ~35 px high (8 px padding only). */input,select{min-height:var(--ha-space-11,44px)}
[hidden]{display:none!important}.tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--ha-space-1,4px);margin-block:var(--ha-space-2,8px)}.tabs button{border-radius:var(--ha-card-border-radius,12px);min-height:48px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.row>.field-caption{flex-basis:100%;font-size:var(--ha-font-size-s,12px);color:var(--secondary-text-color);overflow-wrap:anywhere}.tabs [aria-selected=true]{border-color:var(--primary-color);background:var(--secondary-background-color);font-weight:600}.editor-section{border-bottom:1px solid var(--divider-color)}.rule-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;padding-block:var(--ha-space-2,8px)}.rule-row label{display:grid;gap:var(--ha-space-1,4px);font-size:var(--ha-font-size-s,12px)}.rule-row select,.rule-row input{width:100%;min-height:44px;font-size:var(--ha-font-size-m,14px)}.rule-value{grid-column:1/-1}.rule-row .rule-operator{grid-column:1/-1}.node{margin-inline-start:0}.node .node{padding-inline-start:var(--ha-space-2,8px);border-inline-start:1px solid var(--divider-color)}button:focus-visible,summary:focus-visible{outline:2px solid ${BuschUI.tokens.focusColor};outline-offset:2px}`;
function buschSmartElement(tag,text){const element=tag==='ha-form'?BuschUI.ha.form():tag==='input'?BuschUI.ha.input({native:true}):document.createElement(tag);if(text!==undefined)element.textContent=text;return element;}
function buschSmartButton(text,action){return BuschUI.action({label:text,text,onClick:action});}
function buschSmartSelect(options,value,onchange,label){const select=buschSmartElement('select');select.setAttribute('aria-label',label);for(const [v,text]of options){const o=buschSmartElement('option',text);o.value=v;select.append(o);}select.value=String(value);select.addEventListener('change',()=>onchange(select.value));return select;}
/* UI identities live beside the JSON config and follow a rule across reordering. */
function buschSmartRuleUiNode(oldRule,oldUi,newRule,newId){
  const ui={id:oldUi?.id||newId(),children:{}};
  for(const [raw,value] of Object.entries(newRule||{})){
    const key=raw.trim().split(' ')[0];
    if((key==='and'||key==='or')&&Array.isArray(value))ui.children[raw]=buschSmartRuleUiList(oldRule?.[raw],oldUi?.children?.[raw],value,newId);
    else if(key==='not'&&value&&typeof value==='object')ui.children[raw]=buschSmartRuleUiNode(oldRule?.[raw],oldUi?.children?.[raw],value,newId);
  }
  return ui;
}
function buschSmartRuleUiList(oldRules=[],oldUi=[],newRules=[],newId){
  const used=new Set(),matches=new Array(newRules.length).fill(-1);
  for(const mode of ['identity','same','index'])for(let i=0;i<newRules.length;i++){
    if(matches[i]!==-1)continue;
    const index=oldRules.findIndex((old,j)=>!used.has(j)&&(
      mode==='same'?buschCoreKey(old)===buschCoreKey(newRules[i]):
      mode==='identity'?old===newRules[i]:j===i));
    if(index!==-1){matches[i]=index;used.add(index);}
  }
  return newRules.map((rule,i)=>{const j=matches[i];return buschSmartRuleUiNode(j<0?null:oldRules[j],j<0?null:oldUi[j],rule,newId);});
}
/* Recursive typed object editor: no YAML and no required source-code editing. */
function buschSmartObject(parent,value,change,t,label=t.value){
  const publish=change;change=(next,render=true)=>{const result=BuschUI.validateConfig(next);if(result.ok)publish(result.value,render);};
  const node=buschSmartElement('div');node.className='node';parent.append(node);
  const kind=Array.isArray(value)?'array':value===null?'null':typeof value;
  const row=buschSmartElement('div');row.className='row';node.append(row);
  const caption=buschSmartElement('span',label);caption.className='field-caption';row.append(caption,buschSmartSelect(['string','number','boolean','object','array','null'].map(k=>[k,t[k]]),kind,k=>change({string:'',number:0,boolean:false,object:{},array:[],null:null}[k]),t.kind));
  if(kind==='object'||kind==='array'){
    for(let [key,item]of Object.entries(value)){
      const wrap=buschSmartElement('div');node.append(wrap);const controls=buschSmartElement('div');controls.className='row';wrap.append(controls);
      if(kind==='object'){const name=buschSmartElement('input');name.value=key;name.setAttribute('aria-label',t.property);name.addEventListener('input',()=>{const candidate=name.value;if(!candidate||candidate===key||Object.hasOwn(value,candidate))return;const next={...value},current=next[key];delete next[key];Object.defineProperty(next,candidate,{value:current,enumerable:true,writable:true,configurable:true});value=next;key=candidate;const label=wrap.querySelector(':scope > .node > .row > span');if(label)label.textContent=candidate;change(next,false);});name.addEventListener('blur',()=>{if(name.value!==key)name.value=key;});controls.append(name);}
      controls.append(buschSmartButton(t.remove,()=>{const next=kind==='array'?[...value]:{...value};if(kind==='array')next.splice(Number(key),1);else delete next[key];change(next);}));
      buschSmartObject(wrap,item,(v,render=true)=>{const next=kind==='array'?[...value]:{...value};Object.defineProperty(next,key,{value:v,enumerable:true,writable:true,configurable:true});value=next;change(next,render);},t,kind==='array'?String(Number(key)+1):key);
    }
    node.append(buschSmartButton(t.add,()=>{if(kind==='array')change([...value,'']);else{let n=1;while(Object.hasOwn(value,'field_'+n))n++;change({...value,['field_'+n]:''});}}));
  }else if(kind==='boolean') row.append(buschSmartSelect([['true',t.boolTrue],['false',t.boolFalse]],value,v=>change(v==='true'),t.value));
  else if(kind!=='null'){const input=buschSmartElement('input');input.type=kind==='number'?'number':'text';input.value=value??'';input.setAttribute('aria-label',t.value);input.addEventListener('input',()=>change(kind==='number'?Number(input.value):input.value,false));row.append(input);}
}
function buschSmartFilterBuilder(parent,rule,change,t,fields=BUSCH_SMART_RULES,ui){
  const node=buschSmartElement('div');node.className='node';parent.append(node);
  for(const [raw,value] of Object.entries(rule)){
    const key=raw.trim().split(' ')[0],wrap=buschSmartElement('div');node.append(wrap);const row=buschSmartElement('div');row.className='row rule-row';if(ui)row.dataset.uiId=ui.id+':'+raw;wrap.append(row);
    const field=buschSmartElement('label',t.field);row.append(field);
    field.append(buschSmartSelect(fields.map(k=>[k,t.rules?.[k]||k]),key,next=>{const copy={...rule};delete copy[raw];let name=next,n=1;while(Object.hasOwn(copy,name))name=next+' '+n++;copy[name]=['and','or'].includes(next)?[{}]:next==='not'||['attributes','options','sort'].includes(next)?{}:'';change(copy);},t.field));row.append(buschSmartButton(t.remove,()=>{const copy={...rule};delete copy[raw];change(copy);}));
    const replace=(v,render=true)=>{rule={...rule,[raw]:v};change(rule,render);};
    if(key==='and'||key==='or'){
      value.forEach((child,i)=>{const container=buschSmartElement('div');wrap.append(container);buschSmartFilterBuilder(container,child,(v,render=true)=>replace(rule[raw].map((item,j)=>j===i?v:item),render),t,fields,ui?.children?.[raw]?.[i]);container.append(buschSmartButton(t.remove,()=>replace(rule[raw].filter((_,j)=>j!==i))));});
      wrap.append(buschSmartButton(t.add,()=>replace([...rule[raw],{}])));
    }else if(key==='not')buschSmartFilterBuilder(wrap,value,replace,t,fields,ui?.children?.[raw]);
    else if(typeof value==='string' && !['options','sort','attributes'].includes(key)) {
      const parsed=value.match(/^(<=|>=|==|!=|<|>|!|=)\s*(.*)$/), operator=parsed?.[1]||'is';
      const operatorSelect=buschSmartSelect([['is',t.is],...['<','<=','>','>=','=','==','!=','!'].map(op=>[op,op])],operator,op=>replace(op==='is'?input.value:op+' '+input.value),t.operator);
      const input=buschSmartElement('input');input.value=parsed?parsed[2]:value;input.setAttribute('aria-label',t.value);input.addEventListener('input',()=>replace(operatorSelect.value==='is'?input.value:operatorSelect.value+' '+input.value,false));const opLabel=buschSmartElement('label',t.operator);opLabel.className='rule-operator';opLabel.append(operatorSelect);const valueLabel=buschSmartElement('label',t.value);valueLabel.className='rule-value';valueLabel.append(input);row.append(opLabel,valueLabel);
    } else buschSmartObject(wrap,value,replace,t,t.value);
  }
  node.append(buschSmartButton(t.addRule,()=>{let name='domain',i=1;while(Object.hasOwn(rule,name))name='domain '+i++;change({...rule,[name]:'sensor'});}));
}
class BuschSmartEntities extends HTMLElement {
  static getConfigElement(){return document.createElement('busch-smart-entities-editor');}
  static getStubConfig(hass){
    const counts=buschStubIndex(hass).platforms;
    const integration=counts.has('sun')?'sun':[...counts].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]))[0]?.[0]||'sun';
    return {type:'custom:busch-smart-entities',filter:{include:[{integration}]},card:{type:'entities'},sort:{method:'name',count:6}};
  }
  getCardSize(){return this._child?.getCardSize?.()||1;}
  getGridOptions(){return {columns:12,rows:'auto'};}
  setConfig(config){this._config=buschSmartConfig(config);this._unsubscribe?.();this._unsubscribe=null;this._signature=null;this._trace=null;this._traceCalculation=null;this._generation=(this._generation||0)+1;this._connect();}
  set hass(hass){this._hass=hass;this._connect();if(this._child)this._child.hass=hass;}
  connectedCallback(){this._connect();}
  disconnectedCallback(){this._generation=(this._generation||0)+1;this._unsubscribe?.();this._unsubscribe=null;this._unwatch?.();this._unwatch=null;this._release?.();this._release=null;}
  _connect(){
    if(!this._hass||!this._config)return;
    this._core=ensureBuschCore(1, "busch-cards");
    if(!this._release){this._release=this._core.retain(this._hass);this._unwatch=this._core.watch(()=>this._update(this._query?.result||[]));}else this._core.attach(this._hass);
    if(!this._unsubscribe){this._query=this._core.smartQuery(this._config);this._unsubscribe=this._core.subscribe(this._query,rows=>this._update(rows));}
  }
  _message(text){this._generation=(this._generation||0)+1;if(this.hidden){this.hidden=false;this.dispatchEvent(new Event('card-visibility-changed',{bubbles:true}));}if(!this.shadowRoot)this.attachShadow({mode:'open'});/* M27: the shared error state block (role=alert) instead of a bare paragraph. */const style=buschSmartElement('style',BuschUI.cardStyles),card=buschSmartElement('ha-card'),block=buschZustand(buschZustandsRegion(buschSmartElement('div'),'message'),{kind:'error',title:text});card.append(block);this.shadowRoot.replaceChildren(style,card);this._child=null;this._signature=null;}
  async _update(rows){
    if(!this._query)return;const generation=++this._generation;const t=buschTexte(TEXTE_BUSCH_SMART_ENTITIES,this._hass);
    if(this._query.error){this._message(t.error+' '+(this._query.spec.filter?.template?t.template:''));return;}
    if(this._core.lastErrors.size){this._message(t.registry);return;}
    const empty=!rows.length||rows.every(row=>['section','divider'].includes(row?.type));
    const target=empty&&this._config.else?this._config.else:buschSmartCardConfig(this._config,rows);
    const visible=!empty||this._config.show_empty!==false||!!this._config.else;
    if(this.hidden===visible){this.hidden=!visible;this.dispatchEvent(new Event('card-visibility-changed',{bubbles:true}));}
    const signature=buschCoreKey(target);if(signature===this._signature){this._debug();return;}
    try{
      const helpers=await BuschUI.ha.cardHelpers();if(generation!==this._generation)return;
      if(!this.shadowRoot)this.attachShadow({mode:'open'});
      if(this._child&&this._childType===target.type)this._child.setConfig(target);else{
        const child=await helpers.createCardElement(target);if(generation!==this._generation)return;
        this._child=child;this._childType=target.type;this.shadowRoot.replaceChildren(child);
      }
      this._child.hass=this._hass;this._signature=signature;this._renders=(this._renders||0)+1;this._debug();
    }catch(error){if(generation===this._generation)this._message(t.error);}
  }
  _debug(){
    if(!this.shadowRoot||!this._config.debug)return;let output=this.shadowRoot.querySelector('[data-debug]');if(!output){output=buschSmartElement('pre');output.dataset.debug='';output.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;color:var(--secondary-text-color);font-size:var(--ha-font-size-s,12px)';this.shadowRoot.append(output);}
    const t=buschTexte(TEXTE_BUSCH_SMART_ENTITIES,this._hass);
    if(this._config.value&&this._traceCalculation!==this._query.metrics.calculations){this._traceCalculation=this._query.metrics.calculations;this._trace={};buschSmartResult(this._core,this._config,this._query.templateRows,this._query.matched.map(set=>[...set].sort((a,b)=>this._core.index.order.get(a)-this._core.index.order.get(b))),this._trace);}
    output.textContent=JSON.stringify({projection:this._trace,generated:this._config.item?buschSmartCardConfig(this._config,this._query.result):undefined,query:this._config.filter?.template?t.template:this._query.javascript?t.javascript:t.declarative,...this._query.metrics,result:this._query.result.length,targetConfigurations:this._renders,core:this._core.debugSnapshot()},null,2);
  }
}
const SCHEMA_BUSCH_SMART_ENTITIES = [
 {name:'item',selector:{object:{}}},{name:'item_enabled',selector:{boolean:{}}},
 {name:'item_type',selector:{select:{mode:'dropdown',custom_value:true,options:['tile','custom:busch-device-card'].map(value=>({value,label:value}))}}},
 {name:'item_param',selector:{text:{}}},
 {name:'filter',selector:{object:{}}},{name:'value',selector:{object:{}}},{name:'sort',selector:{object:{}}},{name:'else',selector:{object:{}}},{name:'card',selector:{object:{}}},
 {name:'entities',selector:{entity:{multiple:true}}},
 {name:'card_type',selector:{select:{mode:'dropdown',custom_value:true,options:['entities','grid','glance','map','vertical-stack','custom:apexcharts-card','custom:bubble-card'].map(value=>({value,label:value}))}}},
 {name:'card_param',selector:{text:{}}},{name:'template',selector:{text:{multiline:true}}},
 {name:'show_empty',selector:{boolean:{}}},{name:'unique',selector:{select:{mode:'dropdown',options:[{value:'false',label:'Off'},{value:'true',label:'Rows'},{value:'entity',label:'Entity'}]}}},
 {name:'debug',selector:{boolean:{}}},{name:'value_type',selector:{select:{mode:'dropdown',options:[{value:'rows',label:'Entity rows'},{value:'entity_id',label:'Entity ID'},{value:'device_id',label:'Device ID'},{value:'attribute',label:'Attribute'}]}}},
 {name:'attribute',selector:{text:{}}},{name:'missing',selector:{select:{mode:'dropdown',options:[{value:'skip',label:'Skip'},{value:'null',label:'Null'}]}}},{name:'unique_values',selector:{boolean:{}}},
 {name:'method',selector:{select:{mode:'dropdown',options:['none','domain','entity_id','name','device','device_name','area','state','attribute','last_changed','last_updated','last_triggered'].map(value=>({value,label:value}))}}},
 {name:'reverse',selector:{boolean:{}}},{name:'ignore_case',selector:{boolean:{}}},{name:'numeric',selector:{boolean:{}}},{name:'ip',selector:{boolean:{}}},{name:'sort_attribute',selector:{text:{}}},{name:'first',selector:{number:{min:0,mode:'box'}}},{name:'count',selector:{number:{min:0,mode:'box'}}}
];
class BuschSmartEntitiesEditor extends BuschEditorBase {
  _syncRuleUi(oldConfig,config){
    this._nextRuleUiId ||= 0;
    const newId=()=>`smart-rule-${++this._nextRuleUiId}`;
    this._ruleUiIds=Object.fromEntries(['include','exclude'].map(name=>[name,
      buschSmartRuleUiList(oldConfig?.filter?.[name]||[],this._ruleUiIds?.[name]||[],config?.filter?.[name]||[],newId)]));
  }
  setConfig(config){const previous=this._config;if(!this._acceptConfig(config||BuschSmartEntities.getStubConfig()))return;this._syncRuleUi(previous,this._config);this._render();}
  set hass(hass){const changed=buschSprache(this._hass)!==buschSprache(hass);this._hass=hass;if(!this.shadowRoot||changed)this._render();else for(const form of this.shadowRoot.querySelectorAll('ha-form,hui-entities-card-editor'))form.hass=hass;}
  _emit(config,render=true){const previous=this._config;this._publishConfig(config);this._syncRuleUi(previous,this._config);if(render)this._render();}
  _section(title,group='more',defaultOpen=false){const body=buschSmartElement('div');body.className='body';const details=BuschUI.section({title,content:body,open:this._sectionOpen?.get(title)??defaultOpen});details.className+=' editor-section';details.dataset.group=group;details.dataset.section=title;this.shadowRoot.append(details);return body;}
  _form(parent,names,data,change){const t=this._t,form=buschSmartElement('ha-form');form.computeLabel=s=>BuschUI.fieldText(TEXTE_BUSCH_SMART_ENTITIES,this._hass,s.name,{legacy:true}).label;form.computeHelper=s=>BuschUI.fieldText(TEXTE_BUSCH_SMART_ENTITIES,this._hass,s.name,{legacy:true}).helper;form.hass=this._hass;form.schema=buschSchemaMitTexten(SCHEMA_BUSCH_SMART_ENTITIES.filter(f=>names.includes(f.name)),t);
    if(names.includes('attribute')) {
      const attrs=new Set();const walk=(obj,prefix='',depth=0)=>{if(depth>4||!obj||typeof obj!=='object')return;for(const [key,value]of Object.entries(obj)){const path=prefix?prefix+'.'+key:key;attrs.add(path);if(attrs.size<300)walk(value,path,depth+1);}};
      for(const state of Object.values(this._hass.states||{})){walk(state.attributes);if(attrs.size>=300)break;}
      form.schema=form.schema.map(f=>f.name==='attribute'?{...f,selector:{select:{custom_value:true,options:[...attrs].sort().map(value=>({value,label:value}))}}}:f);
    }form.data=data;form.computeLabel=s=>BuschUI.fieldText(TEXTE_BUSCH_SMART_ENTITIES,this._hass,s.name,{legacy:true}).label;form.computeHelper=s=>BuschUI.fieldText(TEXTE_BUSCH_SMART_ENTITIES,this._hass,s.name,{legacy:true}).helper;form.addEventListener('value-changed',event=>{event.stopPropagation();change(event.detail.value);});parent.append(form);return form;}
  _render(){
    if(!this._hass||!this._config)return;this.classList?.add('busch-ui-editor');if(!this.shadowRoot)this.attachShadow({mode:'open'});this._t=buschTexte(TEXTE_BUSCH_SMART_ENTITIES,this._hass);const t=this._t,c=this._config;
    this._sectionOpen=new Map([...this.shadowRoot.querySelectorAll('.editor-section')].map(e=>[e.dataset.section,e.open]));this.shadowRoot.replaceChildren(buschSmartElement('style',BUSCH_SMART_EDITOR_CSS));
    const nav=buschSmartElement('div');nav.className='tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label',t.navigation);this.shadowRoot.append(nav);
    for(const [group,label]of [['filters',t.filters],['card',t.target],['more',t.moreTab]]){const button=buschSmartButton(label,()=>this._showGroup(group));button.dataset.group=group;button.setAttribute('role','tab');button.id='tab-'+group;button.setAttribute('aria-controls','panel-'+group);nav.append(button);}
    nav.addEventListener('keydown',event=>{const tabs=[...nav.children],index=tabs.indexOf(event.target);if(index<0)return;let next;if(event.key==='ArrowRight')next=(index+1)%3;else if(event.key==='ArrowLeft')next=(index+2)%3;else if(event.key==='Home')next=0;else if(event.key==='End')next=2;else return;event.preventDefault();tabs[next].click();tabs[next].focus();});
    const target=this._section(t.target,'card',true);this._form(target,['card_type','card_param'],{card_type:c.card?.type||'entities',card_param:c.card_param||'entities'},v=>this._emit({...this._config,card:{...this._config.card,type:v.card_type},card_param:v.card_param},v.card_type!==(this._config.card?.type||'entities')));
    const embedded=buschSmartElement('div');target.append(embedded);this._pendingTarget={host:embedded,config:c.card||{type:'entities'}};
    const advancedTarget=buschSmartElement('details');advancedTarget.append(buschSmartElement('summary',t.json));target.append(advancedTarget);buschSmartObject(advancedTarget,c.card||{type:'entities'},(v,render=true)=>this._emit({...this._config,card:v},render),t,t.labels.card);
    const itemBody=this._section(t.itemSection,'card',!!c.item);itemBody.append(buschSmartElement('p',t.itemHelp));
    this._form(itemBody,['item_enabled'],{item_enabled:!!c.item},v=>{const next={...this._config};if(v.item_enabled){next.item={type:'tile'};next.item_param='entity';if(!next.value)next.value={type:'entity_id',missing:'skip'};if(!next.card||next.card.type==='entities'){next.card={type:'vertical-stack'};next.card_param='cards';}}else{delete next.item;delete next.item_param;}this._emit(next);});
    if(c.item){
      this._form(itemBody,['item_type','item_param'],{item_type:c.item.type,item_param:c.item_param||''},v=>this._emit({...this._config,item:{...this._config.item,type:v.item_type},item_param:v.item_param},v.item_type!==this._config.item.type));
      const options=buschSmartElement('details');options.append(buschSmartElement('summary',t.json));itemBody.append(options);buschSmartObject(options,c.item,(v,render=true)=>this._emit({...this._config,item:v},render),t,t.labels.item);
    }
    const staticSection=this._section(t.static,'filters');
    this._form(staticSection,['entities'],{entities:(c.entities||[]).filter(e=>typeof e==='string')},v=>this._emit({...this._config,entities:[...(v.entities||[]),...(this._config.entities||[]).filter(e=>typeof e!=='string')]}));
    buschSmartObject(staticSection,c.entities||[],(v,render=true)=>this._emit({...this._config,entities:v},render),t);
    for(const name of ['include','exclude']){const body=this._section(t[name],'filters',name==='include');body.append(buschSmartElement('p',t.filterHelp));const rules=c.filter?.[name]||[];const currentRules=()=>this._config.filter?.[name]||[];rules.forEach((rule,i)=>{const wrap=buschSmartElement('div');body.append(wrap);buschSmartFilterBuilder(wrap,rule,(v,render=true)=>this._emit({...this._config,filter:{...this._config.filter,[name]:currentRules().map((r,j)=>i===j?v:r)}},render),t,BUSCH_SMART_RULES,this._ruleUiIds?.[name]?.[i]);wrap.append(buschSmartButton(t.remove,()=>this._emit({...this._config,filter:{...this._config.filter,[name]:currentRules().filter((_,j)=>i!==j)}})));});body.append(buschSmartButton(t.add,()=>this._emit({...this._config,filter:{...this._config.filter,[name]:[...currentRules(),{domain:'sensor'}]}})));}
    this._form(this._section(t.templateSection,'filters'),['template'],{template:c.filter?.template||''},v=>this._emit({...this._config,filter:{...this._config.filter,template:v.template}},false));
    const output=this._section(t.output,'more',true);output.append(buschSmartElement('p',t.valueHelp));const outputNames=['value_type','missing','unique_values'];if(c.value?.type==='attribute')outputNames.splice(1,0,'attribute');
    this._form(output,outputNames,{value_type:c.value?.type||'rows',attribute:c.value?.attribute||'',missing:c.value?.missing||'skip',unique_values:!!c.unique_values},v=>{const next={...this._config,unique_values:v.unique_values};if(v.value_type==='rows')delete next.value;else next.value={type:v.value_type,...(v.value_type==='attribute'?{attribute:v.attribute}:{}),missing:v.missing};this._emit(next,v.value_type!==(this._config.value?.type||'rows'));});
    const sortNames=['method','reverse','ignore_case','numeric','ip','sort_attribute','first','count'];this._form(this._section(t.sortSection),sortNames,{method:'none',first:0,...c.sort,sort_attribute:c.sort?.attribute||''},v=>{const sort={...v};sort.attribute=sort.sort_attribute;delete sort.sort_attribute;if(sort.method==='none')delete sort.method;this._emit({...this._config,sort},false);});
    const display=this._section(t.display);this._form(display,['show_empty','unique','debug'],{show_empty:c.show_empty!==false,unique:String(c.unique||false),debug:!!c.debug},v=>this._emit({...this._config,show_empty:v.show_empty,unique:v.unique==='true'?true:v.unique==='false'?false:v.unique,debug:v.debug},false));buschSmartObject(display,c.else||null,(v,render=true)=>{const next={...this._config};if(v===null)delete next.else;else next.else=v;this._emit(next,render);},t,'else');
    buschSmartObject(this._section(t.advanced),c,(v,render=true)=>this._emit(buschSmartConfig(v),render),t);
    const importer=this._section(t.import);importer.append(buschSmartElement('p',t.importHelp));const input=buschSmartElement('textarea');input.setAttribute('aria-label',t.import);importer.append(input);const error=buschSmartElement('p');error.className='busch-ui-validation';error.setAttribute('role','alert');importer.append(buschSmartButton(t.import,()=>{const result=BuschUI.validateConfig(input.value,{parse:true,normalize:buschSmartConfig});input.setAttribute('aria-invalid',String(!result.ok));error.textContent=result.ok?'':t.invalid;if(result.ok)this._emit(result.value);}),error);
    for(const group of ['filters','card','more']){const panel=buschSmartElement('div');panel.id='panel-'+group;panel.dataset.panel=group;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','tab-'+group);for(const section of [...this.shadowRoot.querySelectorAll('.editor-section')])if(section.dataset.group===group)panel.append(section);if(group==='filters'){const include=[...panel.children].find(e=>e.dataset.section===t.include);if(include)panel.prepend(include);}this.shadowRoot.append(panel);}
    this._showGroup(this._activeGroup||'filters');
  }
  _showGroup(group){this._activeGroup=group;for(const tab of this.shadowRoot.querySelectorAll('[role=tab]')){const selected=tab.dataset.group===group;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}for(const panel of this.shadowRoot.querySelectorAll('[role=tabpanel]'))panel.hidden=panel.dataset.panel!==group;if(group==='card'&&this._pendingTarget){const {host,config}=this._pendingTarget;this._pendingTarget=null;this._targetEditor(host,config);}}
  async _targetEditor(host,config){try{const helpers=await BuschUI.ha.cardHelpers(),parameter=this._config.card_param||'entities',preview={...config,[parameter]:config[parameter]||[]};const card=await helpers.createCardElement(preview);if(!host.isConnected||!card.constructor.getConfigElement)return;const editor=await card.constructor.getConfigElement();if(!host.isConnected)return;editor.hass=this._hass;editor.setConfig(preview);editor.addEventListener('config-changed',event=>{event.stopPropagation();const target={...event.detail.config};if(!Object.hasOwn(config,parameter)&&Array.isArray(target[parameter])&&!target[parameter].length)delete target[parameter];this._emit({...this._config,card:target},false);});host.append(editor);}catch(error){/* The typed object editor remains available. */}}
}
BuschUI.register('busch-smart-entities',BuschSmartEntities,{type:'busch-smart-entities',name:buschTexte(TEXTE_BUSCH_SMART_ENTITIES).name,description:buschTexte(TEXTE_BUSCH_SMART_ENTITIES).description,preview:false,documentationURL:'https://github.com/luukkii123/ha-busch-cards'});
BuschUI.register('busch-smart-entities-editor',BuschSmartEntitiesEditor);
/* Shared media/status helpers (formerly in the Unraid section; buschMedia/buschMediaResolve serve the device card). */
function buschMediaResolve(config={},metadata={},defaultIcon='mdi:devices'){return BuschUI.resolveMedia(config,metadata,defaultIcon);}
function buschMedia(config,metadata,defaultIcon,className='card-icon'){return BuschUI.media(config,metadata,defaultIcon,className);}

/* FRITZ Core 2026.9 adapter: registry identities, never display-name heuristics. */
const BUSCH_FRITZ_ROLES={connection:['binary_sensor','is_connected'],link:['binary_sensor','is_linked'],external_ip:['sensor','external_ip'],external_ipv6:['sensor','external_ipv6'],wan_uptime:['sensor','connection_uptime'],uptime:['sensor','device_uptime'],download:['sensor','kb_s_received'],upload:['sensor','kb_s_sent'],max_download:['sensor','max_kb_s_received'],max_upload:['sensor','max_kb_s_sent'],received:['sensor','gb_received'],sent:['sensor','gb_sent'],cpu_temperature:['sensor','cpu_temperature'],reboot:['button','reboot'],reconnect:['button','reconnect'],update:['update','update']};
function buschNetworkAvailable(info){return !!info?.stateObject&&!info.registry?.disabled_by&&info.state!=='unavailable'&&!info.attributes?.restored;}
function buschFritzDevices(core,entry){return [...(core?.devices?.values()||[])].filter(d=>core.getDeviceEntities(d.id).some(e=>e.platform==='fritz'&&!e.registry?.disabled_by&&e.domain!=='device_tracker'&&(!entry||e.config_entry_id===entry)&&(d.identifiers||[]).some(([namespace,id])=>namespace==='fritz'&&e.registry?.unique_id?.startsWith(id+'-'))));}
function buschFritzModel(core,config){
 const device=core?.devices?.get(config.device_id);if(!device)return {device:null,roles:{},wlan:[],ambiguous:[],config_entry_id:null};
 const infos=core.getDeviceEntities(device.id).filter(e=>e.platform==='fritz'&&!e.registry?.disabled_by&&device.config_entries?.includes(e.config_entry_id)),entries=[...new Set(infos.map(e=>e.config_entry_id).filter(Boolean))];
 if(!entries.length)return {device,roles:Object.fromEntries(Object.keys(BUSCH_FRITZ_ROLES).map(k=>[k,null])),wlan:[],ambiguous:[],config_entry_id:null,name:device.name_by_user||device.name};
 const entry=config.config_entry_id|| (entries.length===1?entries[0]:null);if(!entry||!entries.includes(entry))throw new Error('instance_ambiguous');
 const rows=infos.filter(e=>e.config_entry_id===entry),identifiers=(device.identifiers||[]).filter(([n])=>n==='fritz').map(([,id])=>id),roles={cpu:null},ambiguous=[];
 for(const [role,[domain,key]]of Object.entries(BUSCH_FRITZ_ROLES)){
  const manual=config.roles?.[role];let matches;
  if(manual){const selected=rows.find(e=>e.entity_id===manual&&e.domain===domain);if(!selected)throw new Error('role_scope');matches=[selected];}
  else matches=rows.filter(e=>e.domain===domain&&identifiers.some(id=>e.registry?.unique_id===id+'-'+key));
  roles[role]=matches.length===1?matches[0]:null;if(matches.length>1)ambiguous.push(role);
 }
 const wlan=config.roles?.wlan?config.roles.wlan.map(id=>{const row=rows.find(e=>e.entity_id===id&&e.domain==='switch');if(!row)throw new Error('role_scope');return row;}):rows.filter(e=>e.domain==='switch'&&identifiers.some(id=>e.registry?.unique_id?.startsWith(id+'-wi_fi_')));
 return {device,roles,wlan,ambiguous,config_entry_id:entry,name:device.name_by_user||device.name||device.id};
}
function buschNetworkIPv4(value){if(typeof value!=='string'||! /^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(value))return null;const parts=value.split('.').map(Number);return parts.some(n=>n>255)?null:parts.reduce((n,p)=>n*256+p,0);}
function buschNetworkCIDR(value){const match=typeof value==='string'&&value.match(/^(.+)\/(0|[1-9]\d?)$/),ip=match?buschNetworkIPv4(match[1]):null,prefix=match?Number(match[2]):33;if(ip===null||prefix>32)throw new Error('invalid_cidr');const size=2**(32-prefix),start=Math.floor(ip/size)*size;return value=>{const n=buschNetworkIPv4(value);return n!==null&&n>=start&&n<start+size;};}
function buschNetworkTime(value,now=Date.now()){if(typeof value!=='string'||!value.trim())return null;const stamp=Date.parse(value);return Number.isFinite(stamp)&&stamp<=now?now-stamp:null;}
function buschNetworkMac(value){const compact=typeof value==='string'?value.replace(/[:-]/g,'').toLowerCase():'';return /^[0-9a-f]{12}$/.test(compact)?compact:null;}
class BuschNetworkClientResolver {
 constructor(core){this.core=core;}
 resolve(id,now=Date.now()){
  const info=this.core.getEntity(id);if(!info||info.domain!=='device_tracker'||!info.stateObject||info.registry?.disabled_by)return null;
  const a=info.attributes,mac=buschNetworkMac(a.mac),uid=String(info.registry?.unique_id||''),native=info.platform==='fritz'&&uid.endsWith('_tracker')&&buschNetworkMac(uid.slice(0,-8))===mac&&mac!==null;
  const same=this.core.getDeviceEntities(info.device_id).filter(e=>e.platform==='fritz'&&e.config_entry_id===info.config_entry_id&&!e.registry?.disabled_by),capability=(suffix,domain)=>{const matches=native?same.filter(e=>e.domain===domain&&String(e.registry?.unique_id||'').endsWith(suffix)&&buschNetworkMac(e.registry.unique_id.slice(0,-suffix.length))===mac):[];return matches.length===1?matches[0]:null;};
  const resolved=(a.resolution_status===undefined||['resolved','known','verified'].includes(a.resolution_status))&&!['stale','expired','unknown'].includes(a.freshness);
  const device=this.core.devices.get(info.device_id),ap=resolved&&typeof a.connected_via_device_id==='string'&&this.core.devices.has(a.connected_via_device_id)?a.connected_via_device_id:null;
  const restored=!!a.restored,status=restored?'unknown':['home','not_home','unknown','unavailable'].includes(info.state)?info.state:'unknown';
  return {entity_id:id,info,device_id:info.device_id,config_entry_id:info.config_entry_id,platform:info.platform,name:info.registry?.name||a.friendly_name||device?.name_by_user||device?.name||id,hostname:a.host_name||'',ip:a.ip||'',mac:a.mac||'',status,network_device:ap,network_name:ap?(this.core.devices.get(ap).name_by_user||this.core.devices.get(ap).name||ap):null,connection_type:a.connection_type||null,ssid:a.ssid||null,unverified_connection:a.connected_to||null,last_changed:buschNetworkTime(info.stateObject.last_changed,now)===null?null:info.stateObject.last_changed,last_time_reachable:buschNetworkTime(a.last_time_reachable,now)===null?null:a.last_time_reachable,internet:capability('_internet_access','switch'),wol:capability('_wake_on_lan','button'),manufacturer:info.manufacturer||'',labels:info.labels||[],media:a};
 }
}
/* Network criteria wrap the declarative Core rule compiler; Smart compatibility stays unchanged. */
function buschNetworkRule(rule){
 if(!rule||typeof rule!=='object'||Array.isArray(rule))throw new Error('invalid_rule');const tests=[],times=[];
 for(const [key,value]of Object.entries(rule)){
  if(key==='and'||key==='or'){if(!Array.isArray(value)||!value.length)throw new Error('invalid_rule');const nested=value.map(buschNetworkRule);times.push(...nested.flatMap(n=>n.times));tests.push((row,now)=>key==='and'?nested.every(n=>n.test(row,now)):nested.some(n=>n.test(row,now)));}
  else if(key==='not'){const n=buschNetworkRule(value);times.push(...n.times);tests.push((row,now)=>!n.test(row,now));}
  else if(key==='cidr'){const test=buschNetworkCIDR(value);tests.push(row=>test(row.ip));}
  else if(key==='ip_range'){const from=buschNetworkIPv4(value?.from),to=buschNetworkIPv4(value?.to);if(from===null||to===null||from>to)throw new Error('invalid_range');tests.push(row=>{const ip=buschNetworkIPv4(row.ip);return ip!==null&&ip>=from&&ip<=to;});}
  else if(['last_changed','last_time_reachable'].includes(key)){
   const m=String(value).match(/^\s*(<=|>=|!=|==|<|>|=)?\s*(\d+(?:\.\d+)?)\s*(m|h|d)?(?:\s+ago)?\s*$/i);if(!m)throw new Error('invalid_time');const duration=Number(m[2])*({m:60000,h:3600000,d:86400000}[(m[3]||'m').toLowerCase()]);times.push({key,duration});tests.push((row,now)=>{const age=buschNetworkTime(row[key],now);return age!==null&&buschCoreMatch(age,(m[1]||'=')+' '+duration);});
  }else if(['status','ip','hostname','host_name','mac','network_device','connected_via_device_id'].includes(key)){const field=key==='host_name'?'hostname':key==='connected_via_device_id'?'network_device':key;buschSmartMatch('',value);tests.push((row,now)=>row[field]!==null&&buschSmartMatch(row[field],value,now));}
  else {
   const alias=key==='manufacturer'?'device_manufacturer':key,adapt=value;
   if(alias==='attributes'){buschCompileRule({attributes:adapt});for(const pattern of Object.values(adapt))buschSmartMatch('',pattern);tests.push((row,now)=>Object.entries(adapt).every(([path,pattern])=>buschSmartMatch(buschCorePath(row.info.attributes,path.split(' ')[0]),pattern,now)));}
   else {buschCompileRule({[alias]:adapt});const field=alias==='name'?'name':BUSCH_QUERY_FIELDS[alias];tests.push((row,now)=>alias==='label'?row.info.labels.some(v=>buschSmartMatch(v,adapt,now)):buschSmartMatch(alias==='name'?row.name:row.info[field],adapt,now)||(alias==='integration'&&buschSmartMatch(row.config_entry_id,adapt,now)));}
  }
 }
 return {test:(row,now=Date.now())=>!!row&&tests.every(fn=>fn(row,now)),times};
}
function buschNetworkIPVersion(value){
 if(buschNetworkIPv4(value)!==null)return 0;
 if(typeof value!=='string'||!value.includes(':')||value.includes(':::'))return 2;
 let address=value;
 if(address.includes('.')){const pos=address.lastIndexOf(':'),v4=address.slice(pos+1);if(buschNetworkIPv4(v4)===null)return 2;address=address.slice(0,pos+1)+'0:0';}
 const split=address.split('::');if(split.length>2)return 2;
 const parts=split.flatMap(v=>v?v.split(':'):[]);
 if(parts.some(p=>! /^[0-9a-f]{1,4}$/i.test(p)))return 2;
 return (split.length===2?parts.length<8:parts.length===8)?1:2;
}
// M4: one shared collator with the options the field comparison used with localeCompare.
const BUSCH_NETWORK_COLLATOR=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
function buschNetworkCompare(a,b,sort={}){
 const method=sort.method||'name',direction=sort.reverse?-1:1,tie=()=>a.entity_id.localeCompare(b.entity_id),empty=v=>v===null||v===undefined||v==='';
 if(method==='ip'){
  const version=r=>buschNetworkIPVersion(r.ip),va=version(a),vb=version(b);if(va!==vb)return va-vb;if(va===2)return tie();const n=va===0?buschNetworkIPv4(a.ip)-buschNetworkIPv4(b.ip):a.ip.localeCompare(b.ip);return n*direction||tie();
 }
 const field=method==='state'?'status':method==='network_device'?'network_name':method,va=a[field],vb=b[field];if(empty(va)!==empty(vb))return empty(va)?1:-1;
 const delta=['last_changed','last_time_reachable'].includes(field)?(Date.parse(va)-Date.parse(vb)):BUSCH_NETWORK_COLLATOR.compare(String(va??''),String(vb??''));return delta*direction||tie();
}
class BuschNetworkQueries {
 startTemplate(){}
 stop(){}
 constructor(core){this.core=core;this.resolver=new BuschNetworkClientResolver(core);}
 query(config={}){
  const spec=buschNetworkConfig(config),cacheSpec={config_entry_id:spec.config_entry_id,platform:spec.platform,source_type:spec.source_type,include_unavailable:spec.include_unavailable,filter:spec.filter,sort:spec.sort},key='network:'+buschCoreKey(cacheSpec),engine=this.core.engine;if(engine.cache.has(key))return engine.cache.get(key);
  const query={key,spec,smart:this,include:(spec.filter.include||[]).map(buschNetworkRule),exclude:(spec.filter.exclude||[]).map(buschNetworkRule),rows:new Map(),rowSignatures:new Map(),order:[],result:Object.freeze([]),subscribers:new Set(),nextDeadline:Infinity,deadlines:new Map(),metrics:{calculations:0,evaluated:0,candidates:0,executionMs:0,rowSignatures:0}};engine.cache.set(key,query);this.calculate(query);engine.evict();return query;
 }
 scope(query,info){return !!info&&info.domain==='device_tracker'&&!!info.stateObject&&!info.registry?.disabled_by&&(!query.spec.config_entry_id||info.config_entry_id===query.spec.config_entry_id)&&(!query.spec.platform||info.platform===query.spec.platform)&&(!query.spec.source_type||info.attributes.source_type===query.spec.source_type)&&(query.spec.include_unavailable||!['unknown','unavailable'].includes(info.state));}
 changed(query,change){this.changedBatch(query,[change]);}
 changedBatch(query,changes){
  const ids=new Set();
  for(const {id,old,next}of changes){
   if(this.scope(query,old)||this.scope(query,next))ids.add(id);
   else if([old,next].some(e=>e?.platform==='fritz'&&['switch','button'].includes(e.domain)))for(const sibling of this.core.index.indices.device.get(next?.device_id||old?.device_id)||[])if(query.rows.has(sibling))ids.add(sibling);
  }
  if(ids.size)this.calculate(query,[...ids]);else this.core.metrics.queriesSkipped++;
 }
 rowSignature(query,row){query.metrics.rowSignatures++;return buschCoreKey({id:row.entity_id,state:row.info.stateObject,registry:row.info.registry,name:row.name,manufacturer:row.manufacturer,labels:row.labels,ap:row.network_name,internet:row.internet?.state,wol:row.wol?.state});}
 // M4: binary search keeps query.order sorted without a full sort.
 insert(query,id){const order=query.order,row=query.rows.get(id),sort=query.spec.sort;let low=0,high=order.length;while(low<high){const mid=(low+high)>>1;if(buschNetworkCompare(query.rows.get(order[mid]),row,sort)<=0)low=mid+1;else high=mid;}order.splice(low,0,id);}
 calculate(query,ids){
  const start=performance.now(),now=Date.now();query.metrics.calculations++;this.core.metrics.queriesRecalculated++;
  const candidates=ids||[...(this.core.index.indices.domain.get('device_tracker')||[])],previous=ids?null:query.rowSignatures;if(!ids){query.rows.clear();query.rowSignatures=new Map();query.deadlines.clear();}query.metrics.candidates=candidates.length;
  // M4: per-row signatures; an incremental pass rebuilds only changed rows and moves a row only when its sort position changed.
  let changed=false;const drop=id=>{if(!query.rows.has(id))return;query.rows.delete(id);query.rowSignatures.delete(id);if(ids){const index=query.order.indexOf(id);if(index>=0)query.order.splice(index,1);}changed=true;};
  for(const id of candidates){query.metrics.evaluated++;query.deadlines.delete(id);if(!this.scope(query,this.core.getEntity(id))){drop(id);continue;}const row=this.resolver.resolve(id,now),match=(!query.include.length||query.include.some(r=>r.test(row,now)))&&!query.exclude.some(r=>r.test(row,now));
   if(!match)drop(id);
   else{const signature=this.rowSignature(query,row),before=query.rows.get(id),known=ids?query.rowSignatures.get(id):previous.get(id);query.rows.set(id,row);query.rowSignatures.set(id,signature);if(signature!==known)changed=true;
    if(ids&&!before)this.insert(query,id);else if(ids&&buschNetworkCompare(before,row,query.spec.sort)!==0){const index=query.order.indexOf(id);if(index>=0)query.order.splice(index,1);this.insert(query,id);}}
   let deadline=Infinity;for(const t of [...query.include,...query.exclude].flatMap(r=>r.times)){const stamp=Date.parse(t.key==='last_changed'?row?.info.stateObject.last_changed:row?.info.attributes.last_time_reachable);if(Number.isFinite(stamp))for(const at of [stamp,stamp+t.duration,stamp+t.duration+1])if(at>now)deadline=Math.min(deadline,at);}if(Number.isFinite(deadline))query.deadlines.set(id,deadline);
  }
  query.nextDeadline=Infinity;for(const at of query.deadlines.values())query.nextDeadline=Math.min(query.nextDeadline,at);
  if(!ids){const before=query.order;query.order=[...query.rows.values()].sort((a,b)=>buschNetworkCompare(a,b,query.spec.sort)).map(r=>r.entity_id);if(!changed)changed=query.rows.size!==previous.size||before.length!==query.order.length||before.some((id,index)=>id!==query.order[index]);}
  else if(!changed)changed=query.result.length!==query.order.length||query.order.some((id,index)=>id!==query.result[index].entity_id);
  if(changed){query.result=Object.freeze(query.order.map(id=>query.rows.get(id)));this.core.metrics.resultChanges++;for(const fn of query.subscribers){try{fn(query.result);}catch(error){console.warn('Busch Network subscriber failed',error?.name);}}}query.metrics.executionMs=performance.now()-start;
 }
}
/* A minute clock lives in the existing Core engine: one scheduler for all cards. */
class BuschNetworkClock {
 constructor(core){this.core=core;}
 query(){const key='network-clock',engine=this.core.engine;if(engine.cache.has(key))return engine.cache.get(key);const query={key,smart:this,result:Object.freeze([]),subscribers:new Set(),nextDeadline:Infinity,metrics:{calculations:0,evaluated:0,candidates:0,executionMs:0}};engine.cache.set(key,query);this.calculate(query);engine.evict();return query;}
 startTemplate(){}stop(){}
 changed(){this.core.metrics.queriesSkipped++;}
 calculate(query){const now=Date.now(),minute=Math.floor(now/60000);query.metrics.calculations++;query.nextDeadline=(minute+1)*60000;if(query.result[0]!==minute){query.result=Object.freeze([minute]);for(const callback of query.subscribers){try{callback(query.result);}catch(error){console.warn('Busch Network clock subscriber failed',error?.name);}}}}
}
const BUSCH_NETWORK_DEFAULTS={display_mode:'auto',layout:'detailed',show_header:true,show_status:true,show_details:true,show_clients:true,start_expanded:true,show_controls:true,show_wlan:true,show_reboot:true,show_reconnect:true,show_update:true,show_metrics:true,show_empty:true,include_unavailable:true,source_type:'router',show_ip:true,show_mac:true,show_hostname:true,show_network_device:true,show_last_changed:true,show_last_time_reachable:true,time_fallback:false,show_internet:true,show_wol:true,show_rename:false,show_labels:false,label_ids:[],confirm_reboot:true,confirm_reconnect:true,confirm_internet:true,confirm_wlan:false,admin_actions:false,count:12,columns:1,filter:{include:[],exclude:[]},sort:{method:'name',reverse:false},actions:[],roles:{},debug:false};
function buschNetworkConfig(config={},kind='network'){
 const result=BuschUI.validateConfig(config,{normalize:copy=>({...BUSCH_NETWORK_DEFAULTS,...copy,filter:{include:[],exclude:[],...copy.filter},sort:{method:'name',reverse:false,...copy.sort},roles:{...copy.roles}})});if(!result.ok)throw result.error;const value=result.value;
 if(!['auto','image','icon'].includes(value.display_mode)||!['compact','detailed'].includes(value.layout)||!Number.isInteger(value.count)||value.count<0||![1,2,3].includes(value.columns))throw new Error('invalid_config');
 if(!Array.isArray(value.filter.include)||!Array.isArray(value.filter.exclude)||Object.keys(value.filter).some(k=>!['include','exclude'].includes(k)))throw new Error('invalid_rule');[...value.filter.include,...value.filter.exclude].forEach(buschNetworkRule);
 if(!['name','hostname','status','state','ip','mac','manufacturer','last_changed','last_time_reachable','network_device'].includes(value.sort.method))throw new Error('invalid_sort');
 if(!Array.isArray(value.actions)||!Array.isArray(value.label_ids)||Object.keys(value.roles).some(k=>!Object.hasOwn(BUSCH_FRITZ_ROLES,k)&&k!=='wlan'))throw new Error('invalid_config');
 if(value.label_ids.some(id=>typeof id!=='string'||!id))throw new Error('invalid_config');
 for(const action of value.actions){if(action?.variant&&!['primary','secondary','danger','quiet','icon-only','overflow'].includes(action.variant))throw new Error('invalid_action');if(!action||typeof action!=='object'||typeof action.name!=='string'||!action.name.trim())throw new Error('invalid_action');for(const key of ['tap_action','hold_action','double_tap_action'])if(action[key])buschNetworkValidateAction(action[key]);}
 for(const key of ['tap_action','hold_action','double_tap_action'])if(value[key])buschNetworkValidateAction(value[key]);return value;
}
function buschNetworkValidateAction(action){if(!action||typeof action!=='object'||!['none','more-info','toggle','perform-action','call-service','navigate','url','assist'].includes(action.action))throw new Error('invalid_action');if(['perform-action','call-service'].includes(action.action)){const service=action.perform_action||action.service;if(!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(service||''))throw new Error('invalid_action');}if(action.target&&Object.keys(action.target).some(k=>!['entity_id','device_id','area_id','label_id','floor_id'].includes(k)))throw new Error('invalid_action');}
const TEXTE_BUSCH_NETWORK_CARD={
 de: {
 image: "Bild", icon: "Icon", primary: "Primär", secondary: "Sekundär", danger: "Destruktiv", quiet: "Ruhig", "icon-only": "Nur Icon", overflow: "Menü",
  network: "Netzwerk",
  fritz: "FRITZ! Gerät",
  network_description: "Zeigt Netzwerkclients mit belegten Zuordnungen und einstellbaren Aktionen.",
  fritz_description: "Zeigt eine FRITZ!Box oder einen Repeater mit ihren Funktionen und Clients.",
  waehler_network: "Busch Netzwerk",
  waehler_fritz: "Busch FRITZ!-Gerät",
  home: "Anwesend gemeldet",
  not_home: "Abwesend gemeldet",
  connected: "Verbunden",
  disconnected: "Getrennt",
  unknown: "Unbekannt",
  unavailable: "Nicht verfügbar",
  loading: "Geräteinformationen werden geladen.",
  empty: "Keine passenden Netzwerkclients.",
  choose: "Wähle ein FRITZ! Gerät im Editor.",
  failed: "Aktion fehlgeschlagen. Prüfe Zustand und Berechtigungen.",
  invalid_config: "Die Konfiguration ist ungültig.",
  config_error_title: "Die Clients können nicht angezeigt werden.",
  config_error_hint: "Karte bearbeiten und die Einstellung im Editor korrigieren.",
  invalid_cidr: "CIDR benötigt eine gültige IPv4-Adresse und ein Präfix von 0 bis 32.",
  invalid_range: "Der IPv4-Bereich benötigt gültige Grenzen: Anfang muss kleiner oder gleich Ende sein.",
  invalid_rule: "Die Filterregel ist ungültig oder enthält ein unbekanntes Feld.",
  invalid_time: "Zeitfilter benötigen einen Vergleich und eine Dauer in m, h oder d.",
  invalid_sort: "Wähle eine unterstützte Sortierung.",
  invalid_action: "Die Aktion oder ihr Ziel ist ungültig.",
  instance_ambiguous: "Wähle eine eindeutige FRITZ! Instanz im Editor.",
  role_scope: "Die manuelle Entität gehört nicht zur gewählten Gerätefunktion und Instanz.",
  ambiguous: "Mehrdeutige Funktionen: Wähle deren Entitäten im Editor.",
  registry_error: "Registrydaten konnten nicht geladen werden. Prüfe die Verbindung zu Home Assistant.",
  ap_unknown: "Verbindungspunkt unbekannt",
  legacy: "Die berichtende Instanz belegt keinen physischen Verbindungspunkt. Ohne eindeutige Gerätekennung bleibt er unbekannt.",
  presence: "Anwesenheit wird von Home Assistant gemeldet und kann eine Karenz enthalten.",
  clients: "Clients",
  metrics: "Messwerte",
  wlan: "WLAN",
  details: "Details",
  reboot: "Neu starten",
  reconnect: "WAN neu verbinden",
  update: "Aktualisieren",
  wol: "Aufwecken",
  internet_on: "Internet erlauben",
  internet_off: "Internet sperren",
  rename: "Anzeigename ändern",
  labels_action: "Labels ändern",
  apply: "Speichern",
  cancel: "Abbrechen",
  confirm: "Aktion bestätigen?",
  more: "{n} weitere anzeigen",
  search: "Suchen",
  search_placeholder: "Name, IP, Hostname oder MAC",
  filter_presence: "Anwesenheit",
  filter_all: "Alle",
  filter_home: "Anwesend",
  filter_not_home: "Abwesend",
  view_sort: "Sortierung",
  sort_default: "Wie eingerichtet",
  sort_name: "Name",
  sort_last_seen: "Zuletzt gesehen",
  result_count: "{shown} von {total} Clients",
  result_count_paged: "{shown} von {matches} Treffern, {total} Clients gesamt",
  all: "Alle",
  auto: "Automatisch",
  image_mode: "Bild",
  icon_mode: "Icon",
  compact: "Kompakt",
  detailed: "Detailliert",
  general: "Allgemein",
  source: "Datenquelle",
  display: "Anzeige",
  interaction: "Interaktion",
  filters: "Filter und Sortierung",
  advanced: "Erweitert",
  debug_section: "Diagnose",
  roles_section: "Manuelle Funktionen",
  include: "Einschließen",
  exclude: "Ausschließen",
  filter_help: "Include-Regeln sind ODER-verknüpft, Felder einer Regel UND. Leeres Include zeigt alle Clients im Scope; Excludes werden danach ausgeschlossen.",
  add: "Hinzufügen",
  remove: "Entfernen",
  field: "Feld",
  value: "Wert",
  from: "Anfang",
  to: "Ende",
  rule: "Regel",
  add_rule: "Regel hinzufügen",
  name: "Name",
  action_name: "Aktionsname",
  variant: "Darstellung",
  custom_actions: "Eigene Aktionen",
  custom_help: "Eigene HA-Aktionen verwenden den aktuellen Client als Standardziel. Native Aktionseditoren speichern Bestätigung und Ziele.",
  time_unknown: "Zeitpunkt unbekannt",
  time_fallback_label: "Zustandsänderung (Fallback)",
  last_changed: "Letzte Zustandsänderung",
  last_time_reachable: "Zuletzt als erreichbar erkannt",
  ip: "IP-Adresse",
  mac: "MAC-Adresse",
  hostname: "Hostname",
  network_device: "Verbindungspunkt",
  internet: "Internetzugang",
  allowed: "Erlaubt",
  blocked: "Gesperrt",
  yes: "Ein",
  no: "Aus",
  firmware: "Firmware",
  uptime: "Gerätelaufzeit",
  wan_uptime: "WAN-Verbindungsdauer",
  external_ip: "Externe IPv4",
  external_ipv6: "Externe IPv6",
  download: "Download",
  upload: "Upload",
  max_download: "Maximaler Download",
  max_upload: "Maximaler Upload",
  received: "Empfangen",
  sent: "Gesendet",
  cpu_temperature: "CPU-Temperatur",
  connection: "WAN-Verbindung",
  link: "WAN-Link",
  link_on: "Link vorhanden",
  link_off: "Kein Link",
  days: "Tage",
  hours: "Stunden",
  minutes: "Minuten",
  boolean: "Wahrheitswert",
  number: "Zahl",
  string: "Text",
  object: "Objekt",
  array: "Liste",
  null: "Leerwert",
  kind: "Werttyp",
  property: "Eigenschaft",
  item: "Eintrag",
  is: "Ist",
  operator: "Vergleich",
  scope_error: "Der Client ist nicht mehr im aktuellen Kartenbereich.",
  name_invalid: "Gib einen Anzeigenamen mit 1 bis 200 Zeichen ein.",
  label_invalid: "Wähle vorhandene Labels.",
  registry_readonly: "Anzeigenamen und Labels benötigen Administratorrechte.",
  labels: {
   title: "Titel",
   device_id: "FRITZ! Gerät",
   config_entry_id: "Berichtende Instanz",
   platform: "Integration",
   source_type: "Trackerquelle",
   image: "Eigenes Bild",
   icon: "Eigenes Icon",
   display_mode: "Darstellung",
   layout: "Layout",
   count: "Anfangs sichtbare Clients",
   columns: "Spalten",
   time_fallback: "Zeitfallback",
   label_ids: "Angebotene Labels",
   method: "Sortieren nach",
   reverse: "Umgekehrte Reihenfolge",
   name: "Aktionsname",
   variant: "Aktionsdarstellung",
   rename_value: "Anzeigename",
   labels_value: "Labels",
   show_header: "Kopfzeile anzeigen",
   show_status: "Status anzeigen",
   show_details: "Details anzeigen",
   show_clients: "Clients anzeigen",
   start_expanded: "Clients aufgeklappt",
   show_controls: "Aktionen anzeigen",
   show_wlan: "WLAN-Steuerung",
   show_reboot: "Neustart anbieten",
   show_reconnect: "WAN-Verbindung erneuern",
   show_update: "Update anbieten",
   show_metrics: "Messwerte anzeigen",
   show_empty: "Leerzustand anzeigen",
   include_unavailable: "Unbekannte Clients einschließen",
   show_ip: "IP anzeigen",
   show_mac: "MAC anzeigen",
   show_hostname: "Hostname anzeigen",
   show_network_device: "Verbindungspunkt anzeigen",
   show_last_changed: "Zustandsänderung anzeigen",
   show_last_time_reachable: "Erreichbar-Datum anzeigen",
   show_internet: "Internetzugang steuern",
   show_wol: "Aufwecken anbieten",
   show_rename: "Anzeigenamen ändern",
   show_labels: "Labels ändern",
   confirm_reboot: "Neustart bestätigen",
   confirm_reconnect: "WAN-Aktion bestätigen",
   confirm_internet: "Internetzugang bestätigen",
   confirm_wlan: "WLAN-Schalten bestätigen",
   admin_actions: "Router-Aktionen nur für Admins",
   debug: "Diagnose anzeigen",
   tap_action: "Antippen",
   hold_action: "Halten",
   double_tap_action: "Doppelt antippen",
   role_connection: "WAN-Verbindung",
   role_link: "WAN-Link",
   role_external_ip: "Externe IPv4",
   role_external_ipv6: "Externe IPv6",
   role_wan_uptime: "WAN-Verbindungsdauer",
   role_uptime: "Gerätelaufzeit",
   role_download: "Download",
   role_upload: "Upload",
   role_max_download: "Maximaler Download",
   role_max_upload: "Maximaler Upload",
   role_received: "Empfangen",
   role_sent: "Gesendet",
   role_cpu_temperature: "CPU-Temperatur",
   role_reboot: "Neu starten",
   role_reconnect: "WAN neu verbinden",
   role_update: "Aktualisieren",
   role_wlan: "WLAN",
   filter: "Filter",
   sort: "Sortierung",
   actions: "Eigene Aktionen",
   roles: "Manuelle Funktionen"
  },
  helpers: {
   title: "Leer verwendet den Gerätenamen oder Netzwerk.",
   device_id: "Wählt ein natives FRITZ! Gerät. Vorgabe: erstes eindeutiges Gerät nur im Kartenvorschlag.",
   config_entry_id: "Filtert die meldende Integration, nicht den physischen Verbindungspunkt. Leer: automatisch oder alle.",
   platform: "Filtert die Registryintegration. Leer zeigt alle Routertracker.",
   source_type: "Filtert source_type. Vorgabe router; leer erlaubt alle Quellen.",
   image: "Optionales Bild. Automatisch bevorzugt vorhandene Bilder. Vorgabe leer.",
   icon: "Optionales MDI-Icon. Vorgabe: Router oder Netzwerk.",
   display_mode: "Automatisch nutzt vorhandenes Bild, eigenes Bild, Icon. Vorgabe automatisch.",
   layout: "Kompakt reduziert sekundäre Angaben. Vorgabe detailliert.",
   count: "Ohne Angabe zeigt die Karte 12 Clients und darunter den Knopf „N weitere anzeigen“. 0 zeigt alle. Vorgabe 12.",
   columns: "Zeigt 1 bis 3 Spalten bei ausreichender Breite. Mobil eine. Vorgabe 1.",
   time_fallback: "Fehlendes Erreichbar-Datum darf explizit als Zustandsänderung erscheinen. Vorgabe aus.",
   label_ids: "Vorhandene HA-Labels für die Clientaktion. Vorgabe keine; nur Administratoren.",
   method: "Sortiert Clients. IPv4 wird numerisch, IPv6 getrennt, fehlende Werte zuletzt sortiert. Vorgabe Name.",
   reverse: "Kehrt Werte um; fehlende IPs bleiben zuletzt. Vorgabe aus.",
   name: "Sichtbarer Name der eigenen Aktion. Vorgabe leer.",
   variant: "Sekundär, ruhig oder destruktiv. Vorgabe sekundär.",
   rename_value: "Ändert nur den Anzeigenamen, keine Entity-ID. Vorgabe aktueller Name.",
   labels_value: "Ersetzt die Entitylabels durch vorhandene HA-Labels. Vorgabe aktuelle Labels.",
   show_header: "Kopfzeile anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_status: "Status anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_details: "Details anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_clients: "Clients anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   start_expanded: "Clients aufgeklappt bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_controls: "Aktionen anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_wlan: "WLAN-Steuerung bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_reboot: "Neustart anbieten bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_reconnect: "WAN-Verbindung erneuern bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_update: "Update anbieten bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_metrics: "Messwerte anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_empty: "Leerzustand anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   include_unavailable: "Unbekannte Clients einschließen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_ip: "IP anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_mac: "MAC anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_hostname: "Hostname anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_network_device: "Verbindungspunkt anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_last_changed: "Zustandsänderung anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_last_time_reachable: "Erreichbar-Datum anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_internet: "Internetzugang steuern bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_wol: "Aufwecken anbieten bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_rename: "Anzeigenamen ändern bei verfügbaren und belegten Daten. Vorgabe aus.",
   show_labels: "Labels ändern bei verfügbaren und belegten Daten. Vorgabe aus.",
   confirm_reboot: "Neustart bestätigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   confirm_reconnect: "WAN-Aktion bestätigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   confirm_internet: "Internetzugang bestätigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   confirm_wlan: "Fragt vor dem Ein- oder Ausschalten eines WLANs nach. Vorgabe aus.",
   admin_actions: "Neustart, WAN-Neuverbindung, Update, Internetzugang und WLAN nur für Administratoren anzeigen und ausführen. Die Karte ist keine Sicherheitsgrenze. Vorgabe aus.",
   debug: "Diagnose anzeigen bei verfügbaren und belegten Daten. Vorgabe aus.",
   tap_action: "Native HA-Aktion mit Ziel und Bestätigung. Vorgabe: Details beim Antippen, sonst nichts.",
   hold_action: "Native HA-Aktion mit Ziel und Bestätigung. Vorgabe: Details beim Antippen, sonst nichts.",
   double_tap_action: "Native HA-Aktion mit Ziel und Bestätigung. Vorgabe: Details beim Antippen, sonst nichts.",
   role_connection: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_link: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_external_ip: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_external_ipv6: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_wan_uptime: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_uptime: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_download: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_upload: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_max_download: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_max_upload: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_received: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_sent: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_cpu_temperature: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_reboot: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_reconnect: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_update: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_wlan: "Manuelle WLAN-Switches desselben Geräts und Eintrags. Leer verwendet belegte WLAN-IDs.",
   filter: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch.",
   sort: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch.",
   actions: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch.",
   roles: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch."
  },
  rules: {
   domain: "Domain",
   state: "Zustand",
   entity_id: "Entity-ID",
   name: "Name",
   group: "Gruppe",
   area: "Bereich",
   floor: "Etage",
   level: "Stockwerk",
   device: "Gerät",
   label: "Label",
   device_manufacturer: "Hersteller",
   device_model: "Modell",
   integration: "Integration",
   hidden_by: "Verborgen durch",
   attributes: "Attribute",
   last_changed: "Letzte Zustandsänderung",
   last_updated: "Letzte Aktualisierung",
   last_triggered: "Letzte Auslösung",
   entity_category: "Entity-Kategorie",
   not: "NICHT",
   or: "ODER",
   and: "UND",
   options: "Zeilenoptionen",
   type: "Zeilentyp",
   sort: "Lokale Sortierung",
   status: "Status",
   ip: "IP-Adresse",
   ip_range: "IPv4-Bereich",
   cidr: "IPv4 CIDR",
   hostname: "Hostname",
   mac: "MAC-Adresse",
   network_device: "Verbindungspunkt",
   config_entry: "Berichtende Instanz",
   manufacturer: "Hersteller",
   last_time_reachable: "Zuletzt als erreichbar erkannt"
  }
 },
 en: {
 image: "Image", icon: "Icon", primary: "Primary", secondary: "Secondary", danger: "Destructive", quiet: "Quiet", "icon-only": "Icon only", overflow: "Menu",
  network: "Network",
  fritz: "FRITZ! device",
  network_description: "Shows network clients with verified mappings and configurable actions.",
  fritz_description: "Shows a FRITZ!Box or repeater with its functions and clients.",
  waehler_network: "Busch network",
  waehler_fritz: "Busch FRITZ! device",
  home: "Reported present",
  not_home: "Reported absent",
  connected: "Connected",
  disconnected: "Disconnected",
  unknown: "Unknown",
  unavailable: "Unavailable",
  loading: "Loading device information.",
  empty: "No matching network clients.",
  choose: "Select a FRITZ! device in the editor.",
  failed: "Action failed. Check state and permissions.",
  invalid_config: "The configuration is invalid.",
  config_error_title: "The clients cannot be shown.",
  config_error_hint: "Edit the card and correct the setting in the editor.",
  invalid_cidr: "CIDR requires a valid IPv4 address and a prefix from 0 to 32.",
  invalid_range: "The IPv4 range needs valid boundaries: start must be less than or equal to end.",
  invalid_rule: "The filter rule is invalid or contains an unsupported field.",
  invalid_time: "Time filters require a comparison and duration in m, h or d.",
  invalid_sort: "Select a supported sorting method.",
  invalid_action: "The action or its target is invalid.",
  instance_ambiguous: "Select an unambiguous FRITZ! instance in the editor.",
  role_scope: "The manual entity does not belong to the selected device capability and instance.",
  ambiguous: "Ambiguous capabilities: select their entities in the editor.",
  registry_error: "Registry data could not be loaded. Check the Home Assistant connection.",
  ap_unknown: "Connection point unknown",
  legacy: "The reporting instance does not prove a physical connection point. It remains unknown without an unambiguous device identifier.",
  presence: "Presence is reported by Home Assistant and can include a grace period.",
  clients: "Clients",
  metrics: "Metrics",
  wlan: "Wi-Fi",
  details: "Details",
  reboot: "Restart",
  reconnect: "Reconnect WAN",
  update: "Update",
  wol: "Wake up",
  internet_on: "Allow internet",
  internet_off: "Block internet",
  rename: "Change display name",
  labels_action: "Change labels",
  apply: "Save",
  cancel: "Cancel",
  confirm: "Confirm action?",
  more: "Show {n} more",
  search: "Search",
  search_placeholder: "Name, IP, hostname or MAC",
  filter_presence: "Presence",
  filter_all: "All",
  filter_home: "Present",
  filter_not_home: "Absent",
  view_sort: "Sort",
  sort_default: "As configured",
  sort_name: "Name",
  sort_last_seen: "Last seen",
  result_count: "{shown} of {total} clients",
  result_count_paged: "{shown} of {matches} matches, {total} clients in total",
  all: "All",
  auto: "Automatic",
  image_mode: "Image",
  icon_mode: "Icon",
  compact: "Compact",
  detailed: "Detailed",
  general: "General",
  source: "Data source",
  display: "Display",
  interaction: "Interaction",
  filters: "Filters and sorting",
  advanced: "Advanced",
  debug_section: "Diagnostics",
  roles_section: "Manual capabilities",
  include: "Include",
  exclude: "Exclude",
  filter_help: "Include rules are OR-linked, fields within a rule AND-linked. An empty include shows all scoped clients; excludes apply afterwards.",
  add: "Add",
  remove: "Remove",
  field: "Field",
  value: "Value",
  from: "Start",
  to: "End",
  rule: "Rule",
  add_rule: "Add rule",
  name: "Name",
  action_name: "Action name",
  variant: "Presentation",
  custom_actions: "Custom actions",
  custom_help: "Custom HA actions use the current client as their default target. Native action editors persist confirmation and targets.",
  time_unknown: "Time unknown",
  time_fallback_label: "State change (fallback)",
  last_changed: "Last state change",
  last_time_reachable: "Last observed reachable",
  ip: "IP address",
  mac: "MAC address",
  hostname: "Hostname",
  network_device: "Connection point",
  internet: "Internet access",
  allowed: "Allowed",
  blocked: "Blocked",
  yes: "On",
  no: "Off",
  firmware: "Firmware",
  uptime: "Device uptime",
  wan_uptime: "WAN connection duration",
  external_ip: "External IPv4",
  external_ipv6: "External IPv6",
  download: "Download",
  upload: "Upload",
  max_download: "Maximum download",
  max_upload: "Maximum upload",
  received: "Received",
  sent: "Sent",
  cpu_temperature: "CPU temperature",
  connection: "WAN connection",
  link: "WAN link",
  link_on: "Link up",
  link_off: "Link down",
  days: "days",
  hours: "hours",
  minutes: "minutes",
  boolean: "Boolean",
  number: "Number",
  string: "Text",
  object: "Object",
  array: "Array",
  null: "Null",
  kind: "Value type",
  property: "Property",
  item: "Item",
  is: "Is",
  operator: "Comparison",
  scope_error: "The client is no longer in the current card scope.",
  name_invalid: "Enter a display name with 1 to 200 characters.",
  label_invalid: "Select existing labels.",
  registry_readonly: "Display names and labels require administrator permission.",
  labels: {
   title: "Title",
   device_id: "FRITZ! device",
   config_entry_id: "Reporting instance",
   platform: "Integration",
   source_type: "Tracker source",
   image: "Custom image",
   icon: "Custom icon",
   display_mode: "Media mode",
   layout: "Layout",
   count: "Initially visible clients",
   columns: "Columns",
   time_fallback: "Time fallback",
   label_ids: "Offered labels",
   method: "Sort by",
   reverse: "Reverse order",
   name: "Action name",
   variant: "Action presentation",
   rename_value: "Display name",
   labels_value: "Labels",
   show_header: "Show header",
   show_status: "Show status",
   show_details: "Show details",
   show_clients: "Show clients",
   start_expanded: "Clients expanded",
   show_controls: "Show actions",
   show_wlan: "Wi-Fi controls",
   show_reboot: "Offer restart",
   show_reconnect: "Offer WAN reconnect",
   show_update: "Offer update",
   show_metrics: "Show metrics",
   show_empty: "Show empty state",
   include_unavailable: "Include unknown clients",
   show_ip: "Show IP",
   show_mac: "Show MAC",
   show_hostname: "Show hostname",
   show_network_device: "Show connection point",
   show_last_changed: "Show state change",
   show_last_time_reachable: "Show reachable time",
   show_internet: "Control internet access",
   show_wol: "Offer wake up",
   show_rename: "Edit display names",
   show_labels: "Edit labels",
   confirm_reboot: "Confirm restart",
   confirm_reconnect: "Confirm WAN action",
   confirm_internet: "Confirm internet access",
   confirm_wlan: "Confirm Wi-Fi switching",
   admin_actions: "Admin-only router actions",
   debug: "Show diagnostics",
   tap_action: "Tap action",
   hold_action: "Hold action",
   double_tap_action: "Double tap action",
   role_connection: "WAN connection",
   role_link: "WAN link",
   role_external_ip: "External IPv4",
   role_external_ipv6: "External IPv6",
   role_wan_uptime: "WAN connection duration",
   role_uptime: "Device uptime",
   role_download: "Download",
   role_upload: "Upload",
   role_max_download: "Maximum download",
   role_max_upload: "Maximum upload",
   role_received: "Received",
   role_sent: "Sent",
   role_cpu_temperature: "CPU temperature",
   role_reboot: "Restart",
   role_reconnect: "Reconnect WAN",
   role_update: "Update",
   role_wlan: "Wi-Fi",
   filter: "Filter",
   sort: "Sorting",
   actions: "Custom actions",
   roles: "Manual capabilities"
  },
  helpers: {
   title: "Empty uses the device name or Network.",
   device_id: "Selects a native FRITZ! device. Default: first unambiguous device only in the card stub.",
   config_entry_id: "Filters the reporting integration, not the physical connection point. Empty: automatic or all.",
   platform: "Filters the registry integration. Empty shows all router trackers.",
   source_type: "Filters source_type. Default router; empty allows all sources.",
   image: "Optional image. Automatic prefers existing images. Default empty.",
   icon: "Optional MDI icon. Default: router or network.",
   display_mode: "Automatic uses available image, custom image, icon. Default automatic.",
   layout: "Compact reduces secondary information. Default detailed.",
   count: "Without a value the card shows 12 clients and a \"Show N more\" button below them. 0 shows all. Default 12.",
   columns: "Shows 1 to 3 columns when space permits. One on mobile. Default 1.",
   time_fallback: "Missing reachable time may appear explicitly as state change. Default off.",
   label_ids: "Existing HA labels for client actions. Default none; administrators only.",
   method: "Sorts clients. IPv4 is numeric, IPv6 separate, missing values last. Default name.",
   reverse: "Reverses values; missing IPs stay last. Default off.",
   name: "Visible name of the custom action. Default empty.",
   variant: "Secondary, quiet or destructive. Default secondary.",
   rename_value: "Changes the display name only, not entity ID. Default current name.",
   labels_value: "Replaces entity labels with existing HA labels. Default current labels.",
   show_header: "Show header when verified data and capabilities are available. Default on.",
   show_status: "Show status when verified data and capabilities are available. Default on.",
   show_details: "Show details when verified data and capabilities are available. Default on.",
   show_clients: "Show clients when verified data and capabilities are available. Default on.",
   start_expanded: "Clients expanded when verified data and capabilities are available. Default on.",
   show_controls: "Show actions when verified data and capabilities are available. Default on.",
   show_wlan: "Wi-Fi controls when verified data and capabilities are available. Default on.",
   show_reboot: "Offer restart when verified data and capabilities are available. Default on.",
   show_reconnect: "Offer WAN reconnect when verified data and capabilities are available. Default on.",
   show_update: "Offer update when verified data and capabilities are available. Default on.",
   show_metrics: "Show metrics when verified data and capabilities are available. Default on.",
   show_empty: "Show empty state when verified data and capabilities are available. Default on.",
   include_unavailable: "Include unknown clients when verified data and capabilities are available. Default on.",
   show_ip: "Show IP when verified data and capabilities are available. Default on.",
   show_mac: "Show MAC when verified data and capabilities are available. Default on.",
   show_hostname: "Show hostname when verified data and capabilities are available. Default on.",
   show_network_device: "Show connection point when verified data and capabilities are available. Default on.",
   show_last_changed: "Show state change when verified data and capabilities are available. Default on.",
   show_last_time_reachable: "Show reachable time when verified data and capabilities are available. Default on.",
   show_internet: "Control internet access when verified data and capabilities are available. Default on.",
   show_wol: "Offer wake up when verified data and capabilities are available. Default on.",
   show_rename: "Edit display names when verified data and capabilities are available. Default off.",
   show_labels: "Edit labels when verified data and capabilities are available. Default off.",
   confirm_reboot: "Confirm restart when verified data and capabilities are available. Default on.",
   confirm_reconnect: "Confirm WAN action when verified data and capabilities are available. Default on.",
   confirm_internet: "Confirm internet access when verified data and capabilities are available. Default on.",
   confirm_wlan: "Asks before switching a Wi-Fi network on or off. Default off.",
   admin_actions: "Show and run restart, WAN reconnect, update, internet access and Wi-Fi for administrators only. The card is not a security boundary. Default off.",
   debug: "Show diagnostics when verified data and capabilities are available. Default off.",
   tap_action: "Native HA action with target and confirmation. Default: details on tap, otherwise none.",
   hold_action: "Native HA action with target and confirmation. Default: details on tap, otherwise none.",
   double_tap_action: "Native HA action with target and confirmation. Default: details on tap, otherwise none.",
   role_connection: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_link: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_external_ip: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_external_ipv6: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_wan_uptime: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_uptime: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_download: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_upload: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_max_download: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_max_upload: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_received: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_sent: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_cpu_temperature: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_reboot: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_reconnect: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_update: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_wlan: "Manual Wi-Fi switches from the same device and entry. Empty uses verified Wi-Fi IDs.",
   filter: "Configured in the structured editor. Default empty or automatic.",
   sort: "Configured in the structured editor. Default empty or automatic.",
   actions: "Configured in the structured editor. Default empty or automatic.",
   roles: "Configured in the structured editor. Default empty or automatic."
  },
  rules: {
   domain: "Domain",
   state: "State",
   entity_id: "Entity ID",
   name: "Name",
   group: "Group",
   area: "Area",
   floor: "Floor",
   level: "Level",
   device: "Device",
   label: "Label",
   device_manufacturer: "Manufacturer",
   device_model: "Model",
   integration: "Integration",
   hidden_by: "Hidden by",
   attributes: "Attributes",
   last_changed: "Last state change",
   last_updated: "Last updated",
   last_triggered: "Last triggered",
   entity_category: "Entity category",
   not: "NOT",
   or: "OR",
   and: "AND",
   options: "Row options",
   type: "Row type",
   sort: "Local sorting",
   status: "Status",
   ip: "IP address",
   ip_range: "IPv4 range",
   cidr: "IPv4 CIDR",
   hostname: "Hostname",
   mac: "MAC address",
   network_device: "Connection point",
   config_entry: "Reporting instance",
   manufacturer: "Manufacturer",
   last_time_reachable: "Last observed reachable"
  }
 }
};
const TEXTE_BUSCH_FRITZ_DEVICE_CARD={
 de: {
 image: "Bild", icon: "Icon", primary: "Primär", secondary: "Sekundär", danger: "Destruktiv", quiet: "Ruhig", "icon-only": "Nur Icon", overflow: "Menü",
  network: "Netzwerk",
  fritz: "FRITZ! Gerät",
  network_description: "Zeigt Netzwerkclients mit belegten Zuordnungen und einstellbaren Aktionen.",
  fritz_description: "Zeigt eine FRITZ!Box oder einen Repeater mit ihren Funktionen und Clients.",
  waehler_network: "Busch Netzwerk",
  waehler_fritz: "Busch FRITZ!-Gerät",
  home: "Anwesend gemeldet",
  not_home: "Abwesend gemeldet",
  connected: "Verbunden",
  disconnected: "Getrennt",
  unknown: "Unbekannt",
  unavailable: "Nicht verfügbar",
  loading: "Geräteinformationen werden geladen.",
  empty: "Keine passenden Netzwerkclients.",
  choose: "Wähle ein FRITZ! Gerät im Editor.",
  failed: "Aktion fehlgeschlagen. Prüfe Zustand und Berechtigungen.",
  invalid_config: "Die Konfiguration ist ungültig.",
  config_error_title: "Das FRITZ! Gerät kann nicht angezeigt werden.",
  config_error_hint: "Karte bearbeiten und die Einstellung im Editor korrigieren.",
  invalid_cidr: "CIDR benötigt eine gültige IPv4-Adresse und ein Präfix von 0 bis 32.",
  invalid_range: "Der IPv4-Bereich benötigt gültige Grenzen: Anfang muss kleiner oder gleich Ende sein.",
  invalid_rule: "Die Filterregel ist ungültig oder enthält ein unbekanntes Feld.",
  invalid_time: "Zeitfilter benötigen einen Vergleich und eine Dauer in m, h oder d.",
  invalid_sort: "Wähle eine unterstützte Sortierung.",
  invalid_action: "Die Aktion oder ihr Ziel ist ungültig.",
  instance_ambiguous: "Wähle eine eindeutige FRITZ! Instanz im Editor.",
  role_scope: "Die manuelle Entität gehört nicht zur gewählten Gerätefunktion und Instanz.",
  ambiguous: "Mehrdeutige Funktionen: Wähle deren Entitäten im Editor.",
  registry_error: "Registrydaten konnten nicht geladen werden. Prüfe die Verbindung zu Home Assistant.",
  ap_unknown: "Verbindungspunkt unbekannt",
  legacy: "Die berichtende Instanz belegt keinen physischen Verbindungspunkt. Ohne eindeutige Gerätekennung bleibt er unbekannt.",
  presence: "Anwesenheit wird von Home Assistant gemeldet und kann eine Karenz enthalten.",
  clients: "Clients",
  metrics: "Messwerte",
  wlan: "WLAN",
  details: "Details",
  reboot: "Neu starten",
  reconnect: "WAN neu verbinden",
  update: "Aktualisieren",
  wol: "Aufwecken",
  internet_on: "Internet erlauben",
  internet_off: "Internet sperren",
  rename: "Anzeigename ändern",
  labels_action: "Labels ändern",
  apply: "Speichern",
  cancel: "Abbrechen",
  confirm: "Aktion bestätigen?",
  more: "{n} weitere anzeigen",
  search: "Suchen",
  search_placeholder: "Name, IP, Hostname oder MAC",
  filter_presence: "Anwesenheit",
  filter_all: "Alle",
  filter_home: "Anwesend",
  filter_not_home: "Abwesend",
  view_sort: "Sortierung",
  sort_default: "Wie eingerichtet",
  sort_name: "Name",
  sort_last_seen: "Zuletzt gesehen",
  result_count: "{shown} von {total} Clients",
  result_count_paged: "{shown} von {matches} Treffern, {total} Clients gesamt",
  all: "Alle",
  auto: "Automatisch",
  image_mode: "Bild",
  icon_mode: "Icon",
  compact: "Kompakt",
  detailed: "Detailliert",
  general: "Allgemein",
  source: "Datenquelle",
  display: "Anzeige",
  interaction: "Interaktion",
  filters: "Filter und Sortierung",
  advanced: "Erweitert",
  debug_section: "Diagnose",
  roles_section: "Manuelle Funktionen",
  include: "Einschließen",
  exclude: "Ausschließen",
  filter_help: "Include-Regeln sind ODER-verknüpft, Felder einer Regel UND. Leeres Include zeigt alle Clients im Scope; Excludes werden danach ausgeschlossen.",
  add: "Hinzufügen",
  remove: "Entfernen",
  field: "Feld",
  value: "Wert",
  from: "Anfang",
  to: "Ende",
  rule: "Regel",
  add_rule: "Regel hinzufügen",
  name: "Name",
  action_name: "Aktionsname",
  variant: "Darstellung",
  custom_actions: "Eigene Aktionen",
  custom_help: "Eigene HA-Aktionen verwenden den aktuellen Client als Standardziel. Native Aktionseditoren speichern Bestätigung und Ziele.",
  time_unknown: "Zeitpunkt unbekannt",
  time_fallback_label: "Zustandsänderung (Fallback)",
  last_changed: "Letzte Zustandsänderung",
  last_time_reachable: "Zuletzt als erreichbar erkannt",
  ip: "IP-Adresse",
  mac: "MAC-Adresse",
  hostname: "Hostname",
  network_device: "Verbindungspunkt",
  internet: "Internetzugang",
  allowed: "Erlaubt",
  blocked: "Gesperrt",
  yes: "Ein",
  no: "Aus",
  firmware: "Firmware",
  uptime: "Gerätelaufzeit",
  wan_uptime: "WAN-Verbindungsdauer",
  external_ip: "Externe IPv4",
  external_ipv6: "Externe IPv6",
  download: "Download",
  upload: "Upload",
  max_download: "Maximaler Download",
  max_upload: "Maximaler Upload",
  received: "Empfangen",
  sent: "Gesendet",
  cpu_temperature: "CPU-Temperatur",
  connection: "WAN-Verbindung",
  link: "WAN-Link",
  link_on: "Link vorhanden",
  link_off: "Kein Link",
  days: "Tage",
  hours: "Stunden",
  minutes: "Minuten",
  boolean: "Wahrheitswert",
  number: "Zahl",
  string: "Text",
  object: "Objekt",
  array: "Liste",
  null: "Leerwert",
  kind: "Werttyp",
  property: "Eigenschaft",
  item: "Eintrag",
  is: "Ist",
  operator: "Vergleich",
  scope_error: "Der Client ist nicht mehr im aktuellen Kartenbereich.",
  name_invalid: "Gib einen Anzeigenamen mit 1 bis 200 Zeichen ein.",
  label_invalid: "Wähle vorhandene Labels.",
  registry_readonly: "Anzeigenamen und Labels benötigen Administratorrechte.",
  labels: {
   title: "Titel",
   device_id: "FRITZ! Gerät",
   config_entry_id: "Berichtende Instanz",
   platform: "Integration",
   source_type: "Trackerquelle",
   image: "Eigenes Bild",
   icon: "Eigenes Icon",
   display_mode: "Darstellung",
   layout: "Layout",
   count: "Anfangs sichtbare Clients",
   columns: "Spalten",
   time_fallback: "Zeitfallback",
   label_ids: "Angebotene Labels",
   method: "Sortieren nach",
   reverse: "Umgekehrte Reihenfolge",
   name: "Aktionsname",
   variant: "Aktionsdarstellung",
   rename_value: "Anzeigename",
   labels_value: "Labels",
   show_header: "Kopfzeile anzeigen",
   show_status: "Status anzeigen",
   show_details: "Details anzeigen",
   show_clients: "Clients anzeigen",
   start_expanded: "Clients aufgeklappt",
   show_controls: "Aktionen anzeigen",
   show_wlan: "WLAN-Steuerung",
   show_reboot: "Neustart anbieten",
   show_reconnect: "WAN-Verbindung erneuern",
   show_update: "Update anbieten",
   show_metrics: "Messwerte anzeigen",
   show_empty: "Leerzustand anzeigen",
   include_unavailable: "Unbekannte Clients einschließen",
   show_ip: "IP anzeigen",
   show_mac: "MAC anzeigen",
   show_hostname: "Hostname anzeigen",
   show_network_device: "Verbindungspunkt anzeigen",
   show_last_changed: "Zustandsänderung anzeigen",
   show_last_time_reachable: "Erreichbar-Datum anzeigen",
   show_internet: "Internetzugang steuern",
   show_wol: "Aufwecken anbieten",
   show_rename: "Anzeigenamen ändern",
   show_labels: "Labels ändern",
   confirm_reboot: "Neustart bestätigen",
   confirm_reconnect: "WAN-Aktion bestätigen",
   confirm_internet: "Internetzugang bestätigen",
   confirm_wlan: "WLAN-Schalten bestätigen",
   admin_actions: "Router-Aktionen nur für Admins",
   debug: "Diagnose anzeigen",
   tap_action: "Antippen",
   hold_action: "Halten",
   double_tap_action: "Doppelt antippen",
   role_connection: "WAN-Verbindung",
   role_link: "WAN-Link",
   role_external_ip: "Externe IPv4",
   role_external_ipv6: "Externe IPv6",
   role_wan_uptime: "WAN-Verbindungsdauer",
   role_uptime: "Gerätelaufzeit",
   role_download: "Download",
   role_upload: "Upload",
   role_max_download: "Maximaler Download",
   role_max_upload: "Maximaler Upload",
   role_received: "Empfangen",
   role_sent: "Gesendet",
   role_cpu_temperature: "CPU-Temperatur",
   role_reboot: "Neu starten",
   role_reconnect: "WAN neu verbinden",
   role_update: "Aktualisieren",
   role_wlan: "WLAN",
   filter: "Filter",
   sort: "Sortierung",
   actions: "Eigene Aktionen",
   roles: "Manuelle Funktionen"
  },
  helpers: {
   title: "Leer verwendet den Gerätenamen oder Netzwerk.",
   device_id: "Wählt ein natives FRITZ! Gerät. Vorgabe: erstes eindeutiges Gerät nur im Kartenvorschlag.",
   config_entry_id: "Filtert die meldende Integration, nicht den physischen Verbindungspunkt. Leer: automatisch oder alle.",
   platform: "Filtert die Registryintegration. Leer zeigt alle Routertracker.",
   source_type: "Filtert source_type. Vorgabe router; leer erlaubt alle Quellen.",
   image: "Optionales Bild. Automatisch bevorzugt vorhandene Bilder. Vorgabe leer.",
   icon: "Optionales MDI-Icon. Vorgabe: Router oder Netzwerk.",
   display_mode: "Automatisch nutzt vorhandenes Bild, eigenes Bild, Icon. Vorgabe automatisch.",
   layout: "Kompakt reduziert sekundäre Angaben. Vorgabe detailliert.",
   count: "Ohne Angabe zeigt die Karte 12 Clients und darunter den Knopf „N weitere anzeigen“. 0 zeigt alle. Vorgabe 12.",
   columns: "Zeigt 1 bis 3 Spalten bei ausreichender Breite. Mobil eine. Vorgabe 1.",
   time_fallback: "Fehlendes Erreichbar-Datum darf explizit als Zustandsänderung erscheinen. Vorgabe aus.",
   label_ids: "Vorhandene HA-Labels für die Clientaktion. Vorgabe keine; nur Administratoren.",
   method: "Sortiert Clients. IPv4 wird numerisch, IPv6 getrennt, fehlende Werte zuletzt sortiert. Vorgabe Name.",
   reverse: "Kehrt Werte um; fehlende IPs bleiben zuletzt. Vorgabe aus.",
   name: "Sichtbarer Name der eigenen Aktion. Vorgabe leer.",
   variant: "Sekundär, ruhig oder destruktiv. Vorgabe sekundär.",
   rename_value: "Ändert nur den Anzeigenamen, keine Entity-ID. Vorgabe aktueller Name.",
   labels_value: "Ersetzt die Entitylabels durch vorhandene HA-Labels. Vorgabe aktuelle Labels.",
   show_header: "Kopfzeile anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_status: "Status anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_details: "Details anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_clients: "Clients anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   start_expanded: "Clients aufgeklappt bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_controls: "Aktionen anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_wlan: "WLAN-Steuerung bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_reboot: "Neustart anbieten bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_reconnect: "WAN-Verbindung erneuern bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_update: "Update anbieten bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_metrics: "Messwerte anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_empty: "Leerzustand anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   include_unavailable: "Unbekannte Clients einschließen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_ip: "IP anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_mac: "MAC anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_hostname: "Hostname anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_network_device: "Verbindungspunkt anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_last_changed: "Zustandsänderung anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_last_time_reachable: "Erreichbar-Datum anzeigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_internet: "Internetzugang steuern bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_wol: "Aufwecken anbieten bei verfügbaren und belegten Daten. Vorgabe ein.",
   show_rename: "Anzeigenamen ändern bei verfügbaren und belegten Daten. Vorgabe aus.",
   show_labels: "Labels ändern bei verfügbaren und belegten Daten. Vorgabe aus.",
   confirm_reboot: "Neustart bestätigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   confirm_reconnect: "WAN-Aktion bestätigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   confirm_internet: "Internetzugang bestätigen bei verfügbaren und belegten Daten. Vorgabe ein.",
   confirm_wlan: "Fragt vor dem Ein- oder Ausschalten eines WLANs nach. Vorgabe aus.",
   admin_actions: "Neustart, WAN-Neuverbindung, Update, Internetzugang und WLAN nur für Administratoren anzeigen und ausführen. Die Karte ist keine Sicherheitsgrenze. Vorgabe aus.",
   debug: "Diagnose anzeigen bei verfügbaren und belegten Daten. Vorgabe aus.",
   tap_action: "Native HA-Aktion mit Ziel und Bestätigung. Vorgabe: Details beim Antippen, sonst nichts.",
   hold_action: "Native HA-Aktion mit Ziel und Bestätigung. Vorgabe: Details beim Antippen, sonst nichts.",
   double_tap_action: "Native HA-Aktion mit Ziel und Bestätigung. Vorgabe: Details beim Antippen, sonst nichts.",
   role_connection: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_link: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_external_ip: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_external_ipv6: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_wan_uptime: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_uptime: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_download: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_upload: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_max_download: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_max_upload: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_received: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_sent: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_cpu_temperature: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_reboot: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_reconnect: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_update: "Manuelle Entität desselben Geräts und derselben Instanz. Leer verwendet eine eindeutige belegte Rolle.",
   role_wlan: "Manuelle WLAN-Switches desselben Geräts und Eintrags. Leer verwendet belegte WLAN-IDs.",
   filter: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch.",
   sort: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch.",
   actions: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch.",
   roles: "Im strukturierten Editor einrichtbar. Vorgabe leer oder automatisch."
  },
  rules: {
   domain: "Domain",
   state: "Zustand",
   entity_id: "Entity-ID",
   name: "Name",
   group: "Gruppe",
   area: "Bereich",
   floor: "Etage",
   level: "Stockwerk",
   device: "Gerät",
   label: "Label",
   device_manufacturer: "Hersteller",
   device_model: "Modell",
   integration: "Integration",
   hidden_by: "Verborgen durch",
   attributes: "Attribute",
   last_changed: "Letzte Zustandsänderung",
   last_updated: "Letzte Aktualisierung",
   last_triggered: "Letzte Auslösung",
   entity_category: "Entity-Kategorie",
   not: "NICHT",
   or: "ODER",
   and: "UND",
   options: "Zeilenoptionen",
   type: "Zeilentyp",
   sort: "Lokale Sortierung",
   status: "Status",
   ip: "IP-Adresse",
   ip_range: "IPv4-Bereich",
   cidr: "IPv4 CIDR",
   hostname: "Hostname",
   mac: "MAC-Adresse",
   network_device: "Verbindungspunkt",
   config_entry: "Berichtende Instanz",
   manufacturer: "Hersteller",
   last_time_reachable: "Zuletzt als erreichbar erkannt"
  }
 },
 en: {
 image: "Image", icon: "Icon", primary: "Primary", secondary: "Secondary", danger: "Destructive", quiet: "Quiet", "icon-only": "Icon only", overflow: "Menu",
  network: "Network",
  fritz: "FRITZ! device",
  network_description: "Shows network clients with verified mappings and configurable actions.",
  fritz_description: "Shows a FRITZ!Box or repeater with its functions and clients.",
  waehler_network: "Busch network",
  waehler_fritz: "Busch FRITZ! device",
  home: "Reported present",
  not_home: "Reported absent",
  connected: "Connected",
  disconnected: "Disconnected",
  unknown: "Unknown",
  unavailable: "Unavailable",
  loading: "Loading device information.",
  empty: "No matching network clients.",
  choose: "Select a FRITZ! device in the editor.",
  failed: "Action failed. Check state and permissions.",
  invalid_config: "The configuration is invalid.",
  config_error_title: "The FRITZ! device cannot be shown.",
  config_error_hint: "Edit the card and correct the setting in the editor.",
  invalid_cidr: "CIDR requires a valid IPv4 address and a prefix from 0 to 32.",
  invalid_range: "The IPv4 range needs valid boundaries: start must be less than or equal to end.",
  invalid_rule: "The filter rule is invalid or contains an unsupported field.",
  invalid_time: "Time filters require a comparison and duration in m, h or d.",
  invalid_sort: "Select a supported sorting method.",
  invalid_action: "The action or its target is invalid.",
  instance_ambiguous: "Select an unambiguous FRITZ! instance in the editor.",
  role_scope: "The manual entity does not belong to the selected device capability and instance.",
  ambiguous: "Ambiguous capabilities: select their entities in the editor.",
  registry_error: "Registry data could not be loaded. Check the Home Assistant connection.",
  ap_unknown: "Connection point unknown",
  legacy: "The reporting instance does not prove a physical connection point. It remains unknown without an unambiguous device identifier.",
  presence: "Presence is reported by Home Assistant and can include a grace period.",
  clients: "Clients",
  metrics: "Metrics",
  wlan: "Wi-Fi",
  details: "Details",
  reboot: "Restart",
  reconnect: "Reconnect WAN",
  update: "Update",
  wol: "Wake up",
  internet_on: "Allow internet",
  internet_off: "Block internet",
  rename: "Change display name",
  labels_action: "Change labels",
  apply: "Save",
  cancel: "Cancel",
  confirm: "Confirm action?",
  more: "Show {n} more",
  search: "Search",
  search_placeholder: "Name, IP, hostname or MAC",
  filter_presence: "Presence",
  filter_all: "All",
  filter_home: "Present",
  filter_not_home: "Absent",
  view_sort: "Sort",
  sort_default: "As configured",
  sort_name: "Name",
  sort_last_seen: "Last seen",
  result_count: "{shown} of {total} clients",
  result_count_paged: "{shown} of {matches} matches, {total} clients in total",
  all: "All",
  auto: "Automatic",
  image_mode: "Image",
  icon_mode: "Icon",
  compact: "Compact",
  detailed: "Detailed",
  general: "General",
  source: "Data source",
  display: "Display",
  interaction: "Interaction",
  filters: "Filters and sorting",
  advanced: "Advanced",
  debug_section: "Diagnostics",
  roles_section: "Manual capabilities",
  include: "Include",
  exclude: "Exclude",
  filter_help: "Include rules are OR-linked, fields within a rule AND-linked. An empty include shows all scoped clients; excludes apply afterwards.",
  add: "Add",
  remove: "Remove",
  field: "Field",
  value: "Value",
  from: "Start",
  to: "End",
  rule: "Rule",
  add_rule: "Add rule",
  name: "Name",
  action_name: "Action name",
  variant: "Presentation",
  custom_actions: "Custom actions",
  custom_help: "Custom HA actions use the current client as their default target. Native action editors persist confirmation and targets.",
  time_unknown: "Time unknown",
  time_fallback_label: "State change (fallback)",
  last_changed: "Last state change",
  last_time_reachable: "Last observed reachable",
  ip: "IP address",
  mac: "MAC address",
  hostname: "Hostname",
  network_device: "Connection point",
  internet: "Internet access",
  allowed: "Allowed",
  blocked: "Blocked",
  yes: "On",
  no: "Off",
  firmware: "Firmware",
  uptime: "Device uptime",
  wan_uptime: "WAN connection duration",
  external_ip: "External IPv4",
  external_ipv6: "External IPv6",
  download: "Download",
  upload: "Upload",
  max_download: "Maximum download",
  max_upload: "Maximum upload",
  received: "Received",
  sent: "Sent",
  cpu_temperature: "CPU temperature",
  connection: "WAN connection",
  link: "WAN link",
  link_on: "Link up",
  link_off: "Link down",
  days: "days",
  hours: "hours",
  minutes: "minutes",
  boolean: "Boolean",
  number: "Number",
  string: "Text",
  object: "Object",
  array: "Array",
  null: "Null",
  kind: "Value type",
  property: "Property",
  item: "Item",
  is: "Is",
  operator: "Comparison",
  scope_error: "The client is no longer in the current card scope.",
  name_invalid: "Enter a display name with 1 to 200 characters.",
  label_invalid: "Select existing labels.",
  registry_readonly: "Display names and labels require administrator permission.",
  labels: {
   title: "Title",
   device_id: "FRITZ! device",
   config_entry_id: "Reporting instance",
   platform: "Integration",
   source_type: "Tracker source",
   image: "Custom image",
   icon: "Custom icon",
   display_mode: "Media mode",
   layout: "Layout",
   count: "Initially visible clients",
   columns: "Columns",
   time_fallback: "Time fallback",
   label_ids: "Offered labels",
   method: "Sort by",
   reverse: "Reverse order",
   name: "Action name",
   variant: "Action presentation",
   rename_value: "Display name",
   labels_value: "Labels",
   show_header: "Show header",
   show_status: "Show status",
   show_details: "Show details",
   show_clients: "Show clients",
   start_expanded: "Clients expanded",
   show_controls: "Show actions",
   show_wlan: "Wi-Fi controls",
   show_reboot: "Offer restart",
   show_reconnect: "Offer WAN reconnect",
   show_update: "Offer update",
   show_metrics: "Show metrics",
   show_empty: "Show empty state",
   include_unavailable: "Include unknown clients",
   show_ip: "Show IP",
   show_mac: "Show MAC",
   show_hostname: "Show hostname",
   show_network_device: "Show connection point",
   show_last_changed: "Show state change",
   show_last_time_reachable: "Show reachable time",
   show_internet: "Control internet access",
   show_wol: "Offer wake up",
   show_rename: "Edit display names",
   show_labels: "Edit labels",
   confirm_reboot: "Confirm restart",
   confirm_reconnect: "Confirm WAN action",
   confirm_internet: "Confirm internet access",
   confirm_wlan: "Confirm Wi-Fi switching",
   admin_actions: "Admin-only router actions",
   debug: "Show diagnostics",
   tap_action: "Tap action",
   hold_action: "Hold action",
   double_tap_action: "Double tap action",
   role_connection: "WAN connection",
   role_link: "WAN link",
   role_external_ip: "External IPv4",
   role_external_ipv6: "External IPv6",
   role_wan_uptime: "WAN connection duration",
   role_uptime: "Device uptime",
   role_download: "Download",
   role_upload: "Upload",
   role_max_download: "Maximum download",
   role_max_upload: "Maximum upload",
   role_received: "Received",
   role_sent: "Sent",
   role_cpu_temperature: "CPU temperature",
   role_reboot: "Restart",
   role_reconnect: "Reconnect WAN",
   role_update: "Update",
   role_wlan: "Wi-Fi",
   filter: "Filter",
   sort: "Sorting",
   actions: "Custom actions",
   roles: "Manual capabilities"
  },
  helpers: {
   title: "Empty uses the device name or Network.",
   device_id: "Selects a native FRITZ! device. Default: first unambiguous device only in the card stub.",
   config_entry_id: "Filters the reporting integration, not the physical connection point. Empty: automatic or all.",
   platform: "Filters the registry integration. Empty shows all router trackers.",
   source_type: "Filters source_type. Default router; empty allows all sources.",
   image: "Optional image. Automatic prefers existing images. Default empty.",
   icon: "Optional MDI icon. Default: router or network.",
   display_mode: "Automatic uses available image, custom image, icon. Default automatic.",
   layout: "Compact reduces secondary information. Default detailed.",
   count: "Without a value the card shows 12 clients and a \"Show N more\" button below them. 0 shows all. Default 12.",
   columns: "Shows 1 to 3 columns when space permits. One on mobile. Default 1.",
   time_fallback: "Missing reachable time may appear explicitly as state change. Default off.",
   label_ids: "Existing HA labels for client actions. Default none; administrators only.",
   method: "Sorts clients. IPv4 is numeric, IPv6 separate, missing values last. Default name.",
   reverse: "Reverses values; missing IPs stay last. Default off.",
   name: "Visible name of the custom action. Default empty.",
   variant: "Secondary, quiet or destructive. Default secondary.",
   rename_value: "Changes the display name only, not entity ID. Default current name.",
   labels_value: "Replaces entity labels with existing HA labels. Default current labels.",
   show_header: "Show header when verified data and capabilities are available. Default on.",
   show_status: "Show status when verified data and capabilities are available. Default on.",
   show_details: "Show details when verified data and capabilities are available. Default on.",
   show_clients: "Show clients when verified data and capabilities are available. Default on.",
   start_expanded: "Clients expanded when verified data and capabilities are available. Default on.",
   show_controls: "Show actions when verified data and capabilities are available. Default on.",
   show_wlan: "Wi-Fi controls when verified data and capabilities are available. Default on.",
   show_reboot: "Offer restart when verified data and capabilities are available. Default on.",
   show_reconnect: "Offer WAN reconnect when verified data and capabilities are available. Default on.",
   show_update: "Offer update when verified data and capabilities are available. Default on.",
   show_metrics: "Show metrics when verified data and capabilities are available. Default on.",
   show_empty: "Show empty state when verified data and capabilities are available. Default on.",
   include_unavailable: "Include unknown clients when verified data and capabilities are available. Default on.",
   show_ip: "Show IP when verified data and capabilities are available. Default on.",
   show_mac: "Show MAC when verified data and capabilities are available. Default on.",
   show_hostname: "Show hostname when verified data and capabilities are available. Default on.",
   show_network_device: "Show connection point when verified data and capabilities are available. Default on.",
   show_last_changed: "Show state change when verified data and capabilities are available. Default on.",
   show_last_time_reachable: "Show reachable time when verified data and capabilities are available. Default on.",
   show_internet: "Control internet access when verified data and capabilities are available. Default on.",
   show_wol: "Offer wake up when verified data and capabilities are available. Default on.",
   show_rename: "Edit display names when verified data and capabilities are available. Default off.",
   show_labels: "Edit labels when verified data and capabilities are available. Default off.",
   confirm_reboot: "Confirm restart when verified data and capabilities are available. Default on.",
   confirm_reconnect: "Confirm WAN action when verified data and capabilities are available. Default on.",
   confirm_internet: "Confirm internet access when verified data and capabilities are available. Default on.",
   confirm_wlan: "Asks before switching a Wi-Fi network on or off. Default off.",
   admin_actions: "Show and run restart, WAN reconnect, update, internet access and Wi-Fi for administrators only. The card is not a security boundary. Default off.",
   debug: "Show diagnostics when verified data and capabilities are available. Default off.",
   tap_action: "Native HA action with target and confirmation. Default: details on tap, otherwise none.",
   hold_action: "Native HA action with target and confirmation. Default: details on tap, otherwise none.",
   double_tap_action: "Native HA action with target and confirmation. Default: details on tap, otherwise none.",
   role_connection: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_link: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_external_ip: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_external_ipv6: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_wan_uptime: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_uptime: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_download: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_upload: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_max_download: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_max_upload: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_received: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_sent: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_cpu_temperature: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_reboot: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_reconnect: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_update: "Manual entity from the same device and instance. Empty uses an unambiguous verified role.",
   role_wlan: "Manual Wi-Fi switches from the same device and entry. Empty uses verified Wi-Fi IDs.",
   filter: "Configured in the structured editor. Default empty or automatic.",
   sort: "Configured in the structured editor. Default empty or automatic.",
   actions: "Configured in the structured editor. Default empty or automatic.",
   roles: "Configured in the structured editor. Default empty or automatic."
  },
  rules: {
   domain: "Domain",
   state: "State",
   entity_id: "Entity ID",
   name: "Name",
   group: "Group",
   area: "Area",
   floor: "Floor",
   level: "Level",
   device: "Device",
   label: "Label",
   device_manufacturer: "Manufacturer",
   device_model: "Model",
   integration: "Integration",
   hidden_by: "Hidden by",
   attributes: "Attributes",
   last_changed: "Last state change",
   last_updated: "Last updated",
   last_triggered: "Last triggered",
   entity_category: "Entity category",
   not: "NOT",
   or: "OR",
   and: "AND",
   options: "Row options",
   type: "Row type",
   sort: "Local sorting",
   status: "Status",
   ip: "IP address",
   ip_range: "IPv4 range",
   cidr: "IPv4 CIDR",
   hostname: "Hostname",
   mac: "MAC address",
   network_device: "Connection point",
   config_entry: "Reporting instance",
   manufacturer: "Manufacturer",
   last_time_reachable: "Last observed reachable"
  }
 }
};
const BUSCH_NETWORK_TEXT=TEXTE_BUSCH_NETWORK_CARD;
const SCHEMA_BUSCH_NETWORK_CARD=[
 {
  name: "title",
  selector: {
   text: {}
  }
 },
 {
  name: "config_entry_id",
  selector: {
   select: {
    options: [],
    custom_value: true,
    mode: "dropdown"
   }
  }
 },
 {
  name: "platform",
  selector: {
   text: {}
  }
 },
 {
  name: "source_type",
  selector: {
   text: {}
  }
 },
 {
  name: "display_mode",
  selector: {
   select: {
    options: [
     "auto",
     "image",
     "icon"
    ],
    custom_value: false,
    mode: "dropdown"
   }
  }
 },
 {
  name: "image",
  selector: {
   text: {}
  }
 },
 {
  name: "icon",
  selector: {
   icon: {}
  }
 },
 {
  name: "layout",
  selector: {
   select: {
    options: [
     "compact",
     "detailed"
    ],
    custom_value: false,
    mode: "dropdown"
   }
  }
 },
 {
  name: "show_header",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_status",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_details",
  selector: {
   boolean: {}
  }
 },
 {
  name: "start_expanded",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_controls",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_empty",
  selector: {
   boolean: {}
  }
 },
 {
  name: "include_unavailable",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_ip",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_mac",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_hostname",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_network_device",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_last_changed",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_last_time_reachable",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_internet",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_wol",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_rename",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_labels",
  selector: {
   boolean: {}
  }
 },
 {
  name: "confirm_internet",
  selector: {
   boolean: {}
  }
 },
 {
  name: "admin_actions",
  selector: {
   boolean: {}
  }
 },
 {
  name: "debug",
  selector: {
   boolean: {}
  }
 },
 {
  name: "time_fallback",
  selector: {
   boolean: {}
  }
 },
 {
  name: "count",
  selector: {
   number: {
    min: 0,
    mode: "box"
   }
  }
 },
 {
  name: "columns",
  selector: {
   number: {
    min: 1,
    max: 3,
    mode: "box"
   }
  }
 },
 {
  name: "method",
  selector: {
   select: {
    options: [
     "name",
     "hostname",
     "status",
     "ip",
     "mac",
     "manufacturer",
     "last_changed",
     "last_time_reachable",
     "network_device"
    ],
    custom_value: false,
    mode: "dropdown"
   }
  }
 },
 {
  name: "reverse",
  selector: {
   boolean: {}
  }
 },
 {
  name: "label_ids",
  selector: {
   label: {
    multiple: true
   }
  }
 },
 {
  name: "tap_action",
  selector: {
   ui_action: {}
  }
 },
 {
  name: "hold_action",
  selector: {
   ui_action: {}
  }
 },
 {
  name: "double_tap_action",
  selector: {
   ui_action: {}
  }
 },
 {
  name: "filter",
  selector: {
   object: {}
  }
 },
 {
  name: "sort",
  selector: {
   object: {}
  }
 },
 {
  name: "actions",
  selector: {
   object: {}
  }
 },
 {
  name: "roles",
  selector: {
   object: {}
  }
 }
];
const SCHEMA_BUSCH_FRITZ_DEVICE_CARD=[
 {
  name: "title",
  selector: {
   text: {}
  }
 },
 {
  name: "config_entry_id",
  selector: {
   select: {
    options: [],
    custom_value: true,
    mode: "dropdown"
   }
  }
 },
 {
  name: "device_id",
  selector: {
   device: {
    filter: {
     integration: "fritz"
    }
   }
  }
 },
 {
  name: "display_mode",
  selector: {
   select: {
    options: [
     "auto",
     "image",
     "icon"
    ],
    custom_value: false,
    mode: "dropdown"
   }
  }
 },
 {
  name: "image",
  selector: {
   text: {}
  }
 },
 {
  name: "icon",
  selector: {
   icon: {}
  }
 },
 {
  name: "layout",
  selector: {
   select: {
    options: [
     "compact",
     "detailed"
    ],
    custom_value: false,
    mode: "dropdown"
   }
  }
 },
 {
  name: "show_header",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_status",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_details",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_clients",
  selector: {
   boolean: {}
  }
 },
 {
  name: "start_expanded",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_controls",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_wlan",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_reboot",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_reconnect",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_update",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_metrics",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_empty",
  selector: {
   boolean: {}
  }
 },
 {
  name: "include_unavailable",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_ip",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_mac",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_hostname",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_network_device",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_last_changed",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_last_time_reachable",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_internet",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_wol",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_rename",
  selector: {
   boolean: {}
  }
 },
 {
  name: "show_labels",
  selector: {
   boolean: {}
  }
 },
 {
  name: "confirm_reboot",
  selector: {
   boolean: {}
  }
 },
 {
  name: "confirm_reconnect",
  selector: {
   boolean: {}
  }
 },
 {
  name: "confirm_internet",
  selector: {
   boolean: {}
  }
 },
 {
  name: "confirm_wlan",
  selector: {
   boolean: {}
  }
 },
 {
  name: "admin_actions",
  selector: {
   boolean: {}
  }
 },
 {
  name: "debug",
  selector: {
   boolean: {}
  }
 },
 {
  name: "time_fallback",
  selector: {
   boolean: {}
  }
 },
 {
  name: "count",
  selector: {
   number: {
    min: 0,
    mode: "box"
   }
  }
 },
 {
  name: "columns",
  selector: {
   number: {
    min: 1,
    max: 3,
    mode: "box"
   }
  }
 },
 {
  name: "method",
  selector: {
   select: {
    options: [
     "name",
     "hostname",
     "status",
     "ip",
     "mac",
     "manufacturer",
     "last_changed",
     "last_time_reachable",
     "network_device"
    ],
    custom_value: false,
    mode: "dropdown"
   }
  }
 },
 {
  name: "reverse",
  selector: {
   boolean: {}
  }
 },
 {
  name: "label_ids",
  selector: {
   label: {
    multiple: true
   }
  }
 },
 {
  name: "tap_action",
  selector: {
   ui_action: {}
  }
 },
 {
  name: "hold_action",
  selector: {
   ui_action: {}
  }
 },
 {
  name: "double_tap_action",
  selector: {
   ui_action: {}
  }
 },
 {
  name: "role_connection",
  selector: {
   entity: {
    filter: {
     domain: "binary_sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_link",
  selector: {
   entity: {
    filter: {
     domain: "binary_sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_external_ip",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_external_ipv6",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_wan_uptime",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_uptime",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_download",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_upload",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_max_download",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_max_upload",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_received",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_sent",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_cpu_temperature",
  selector: {
   entity: {
    filter: {
     domain: "sensor",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_reboot",
  selector: {
   entity: {
    filter: {
     domain: "button",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_reconnect",
  selector: {
   entity: {
    filter: {
     domain: "button",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_update",
  selector: {
   entity: {
    filter: {
     domain: "update",
     integration: "fritz"
    },
    include_entities: []
   }
  }
 },
 {
  name: "role_wlan",
  selector: {
   entity: {
    filter: {
     domain: "switch",
     integration: "fritz"
    },
    multiple: true,
    include_entities: []
   }
  }
 },
 {
  name: "filter",
  selector: {
   object: {}
  }
 },
 {
  name: "sort",
  selector: {
   object: {}
  }
 },
 {
  name: "actions",
  selector: {
   object: {}
  }
 },
 {
  name: "roles",
  selector: {
   object: {}
  }
 }
];
const BUSCH_NETWORK_SCHEMA_CACHE=new WeakMap();
function buschNetworkSchema(core,config,kind='network'){
 const base=kind==='fritz'?SCHEMA_BUSCH_FRITZ_DEVICE_CARD:SCHEMA_BUSCH_NETWORK_CARD;
 let cached=core?BUSCH_NETWORK_SCHEMA_CACHE.get(core):null;
 if(!cached||cached.registry!==core?.index?.registry){cached={registry:core?.index?.registry,entries:[...new Set([...(core?.entities?.values()||[])].filter(e=>e.domain==='device_tracker'||e.platform==='fritz').map(e=>e.config_entry_id).filter(Boolean))]};if(core)BUSCH_NETWORK_SCHEMA_CACHE.set(core,cached);}
 const entries=cached.entries;
 return base.map(field=>{
  if(field.name==='config_entry_id')return {...field,selector:{select:{...field.selector.select,options:entries}}};
  if(field.name.startsWith('role_')){
   const domain=field.name==='role_wlan'?'switch':BUSCH_FRITZ_ROLES[field.name.slice(5)][0],ids=core?.getDeviceEntities(config.device_id).filter(e=>e.domain===domain&&e.platform==='fritz'&&(!config.config_entry_id||e.config_entry_id===config.config_entry_id)&&!e.registry?.disabled_by).map(e=>e.entity_id)||[];
   return {...field,selector:{entity:{...field.selector.entity,include_entities:ids}}};
  }
  return field;
 });
}

const BUSCH_NETWORK_STYLE=BuschUI.cardStyles+BuschUI.editorStyles+`
:host{display:block;min-width:0;container-type:inline-size;color:var(--primary-text-color);font-family:var(--ha-font-family-body,inherit);--network-columns:1;--network-media-size:var(--ha-space-12,48px)}*{box-sizing:border-box;min-width:0}ha-card{display:block;overflow:hidden;padding:var(--ha-space-4,16px);color:var(--primary-text-color);background:var(--card-background-color)}
.header{display:grid;grid-template-columns:var(--network-media-size) minmax(0,1fr);gap:var(--ha-space-3,12px);align-items:center;margin-bottom:var(--ha-space-4,16px)}.header-status{grid-column:2}.main{display:grid;gap:var(--ha-space-1,4px)}/* M61: the card title takes BuschUI.header level 1; rows keep their own step. E12: up to two lines, then cut; the full name is the tooltip. */.header h2{margin:0;min-width:0;line-height:1.2;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;overflow-wrap:anywhere}.client-name{font-size:var(--ha-font-size-l,18px);font-weight:var(--ha-font-weight-medium,500);margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.client-name{font-size:var(--ha-font-size-m,14px)}p,.detail,.message{margin:0;overflow-wrap:anywhere;font-size:var(--ha-font-size-m,14px)}.detail,.hint{color:var(--secondary-text-color)}.hint{font-size:var(--ha-font-size-s,12px)}.message{padding-block:var(--ha-space-2,8px)}.error{color:color-mix(in srgb,var(--error-color) 70%,var(--primary-text-color))}
/* M79 (#1320): theme colour 60 % with the text colour, >= 3:1 on the grey tile (was 2.09:1). */
.card-icon,.row-icon{display:grid;place-items:center;overflow:hidden;background:var(--secondary-background-color);border-radius:var(--ha-card-border-radius,12px);color:color-mix(in srgb,var(--primary-color) 60%,var(--primary-text-color))}.card-icon{width:var(--network-media-size);height:var(--network-media-size)}.row-icon{width:var(--ha-space-10,40px);height:var(--ha-space-10,40px)}.busch-media img{width:100%;height:100%;object-fit:contain}.busch-media ha-icon{--mdc-icon-size:var(--ha-space-6,24px)}
.status-badge{justify-self:start;display:inline-flex;align-items:center;gap:var(--ha-space-1,4px);border-radius:var(--ha-card-border-radius,12px);padding:var(--ha-space-1,4px) var(--ha-space-2,8px);font-size:var(--ha-font-size-s,12px);max-width:100%;overflow-wrap:anywhere;background:var(--secondary-background-color)}.status-dot{width:var(--ha-space-2,8px);height:var(--ha-space-2,8px);border-radius:50%;background:currentColor;flex:none}.status-success{color:color-mix(in srgb,var(--success-color) 50%,var(--primary-text-color))}.status-warning{color:color-mix(in srgb,var(--warning-color) 40%,var(--primary-text-color))}.status-error{color:color-mix(in srgb,var(--error-color) 70%,var(--primary-text-color))}.status-unknown,.status-unavailable,.status-neutral{color:color-mix(in srgb,var(--secondary-text-color) 60%,var(--primary-text-color))}
.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--ha-space-30,120px)),1fr));gap:var(--ha-space-3,12px);margin-block:var(--ha-space-4,16px)}.metric{display:grid;gap:var(--ha-space-1,4px);overflow-wrap:anywhere}.metric-label{font-size:var(--ha-font-size-s,12px);color:var(--secondary-text-color)}.metric-value{font-size:var(--ha-font-size-m,14px);font-weight:var(--ha-font-weight-medium,500)}
.actions{display:flex;flex-wrap:wrap;gap:var(--ha-space-2,8px);margin-block:var(--ha-space-2,8px)}/* M62: buttons are the shared .busch-btn (frame, radius, variants, M26 colours); only the 44 px width survives the reset above. */.actions .busch-btn{min-width:var(--ha-space-11,44px);overflow-wrap:anywhere}
.busch-ui-section{margin-block:var(--ha-space-4,16px)}summary{padding-block:var(--ha-space-2,8px);min-height:var(--ha-space-11,44px);overflow-wrap:anywhere}.clients{display:grid;grid-template-columns:repeat(var(--network-columns,1),minmax(0,1fr));gap:var(--ha-space-4,16px)}.clients{gap:var(--ha-space-1,4px)}.client{display:grid;align-content:start;gap:var(--ha-space-1,4px);padding-block:var(--ha-space-1,4px);border-bottom:1px solid var(--divider-color,transparent)}.client:last-of-type{border-bottom:0}.client-line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--ha-space-2,8px);align-items:start}.client-line>.busch-ui-action{align-self:start;min-width:var(--ha-space-11,44px)}.client-entry{min-width:0}.client-entry>summary.client-head{list-style:none;display:grid;grid-template-columns:var(--ha-space-4,16px) var(--ha-space-10,40px) minmax(0,1fr);gap:var(--ha-space-2,8px);align-items:center;min-height:var(--ha-space-11,44px);padding-block:var(--ha-space-1,4px);cursor:pointer;border-radius:var(--ha-card-border-radius,12px)}.client-entry>summary.client-head::-webkit-details-marker{display:none}.client-entry>summary.client-head::before{content:'';justify-self:center;width:var(--ha-space-2,8px);height:var(--ha-space-2,8px);border-right:2px solid var(--secondary-text-color);border-bottom:2px solid var(--secondary-text-color);transform:rotate(-45deg)}.client-entry[open]>summary.client-head::before{transform:rotate(45deg)}.client-entry>summary.client-head:focus-visible{outline:2px solid ${BuschUI.tokens.focusColor};outline-offset:2px}.client-meta{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ha-space-1,4px) var(--ha-space-2,8px)}.client-ip{font-size:var(--ha-font-size-s,12px);color:var(--secondary-text-color);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.client-details{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:var(--ha-space-1,4px) var(--ha-space-3,12px);margin:var(--ha-space-1,4px) 0 var(--ha-space-2,8px);padding-inline-start:calc(var(--ha-space-4,16px) + var(--ha-space-2,8px))}.client-details>div{display:contents}.client-details dt{color:var(--secondary-text-color);overflow-wrap:anywhere;font-size:var(--ha-font-size-s,12px)}.client-details dd{margin:0;overflow-wrap:anywhere;font-size:var(--ha-font-size-m,14px)}.compact .client-details dd{font-size:var(--ha-font-size-s,12px)}.client>.actions{margin-block:0 var(--ha-space-1,4px);padding-inline-start:calc(var(--ha-space-4,16px) + var(--ha-space-2,8px))}.client-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:var(--ha-space-2,8px);margin-block-end:var(--ha-space-2,8px)}.client-tools label{display:grid;gap:var(--ha-space-1,4px);font-size:var(--ha-font-size-s,12px);color:var(--secondary-text-color);overflow-wrap:anywhere}.client-tools .tool-search{grid-column:1/-1}.client-tools input,.client-tools select{font:inherit;font-size:var(--ha-font-size-m,14px);min-height:var(--ha-space-11,44px);width:100%;padding-inline:var(--ha-space-3,12px);border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);background:var(--card-background-color);color:var(--primary-text-color)}.client-tools input:focus-visible,.client-tools select:focus-visible{outline:2px solid ${BuschUI.tokens.focusColor};outline-offset:1px}.client-count{grid-column:1/-1;margin:0;font-size:var(--ha-font-size-s,12px);color:var(--secondary-text-color);overflow-wrap:anywhere}.clients>.more-actions{justify-content:flex-start}.registry-form{display:grid;gap:var(--ha-space-2,8px)}pre{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--secondary-text-color);font-size:var(--ha-font-size-s,12px)}[hidden]{display:none!important}@container(max-width:600px){.clients{grid-template-columns:minmax(0,1fr)}}@container (max-width:400px){.client-details{grid-template-columns:minmax(0,1fr);row-gap:0}.client-details dd{margin-block-end:var(--ha-space-1,4px)}}
`;
function buschNetworkNode(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
/* M62: a hint that needs attention is the shared notice (icon, frame, text), not a bare paragraph. */
function buschNetworkNotice(text,tone='info'){const node=buschNetworkNode('div',undefined,'busch-notice'),icon=BuschUI.ha.icon(tone==='info'?'mdi:information-outline':'mdi:alert-outline');node.dataset.tone=tone;icon.className='busch-notice-icon';icon.setAttribute('aria-hidden','true');node.appendChild(icon);node.appendChild(buschNetworkNode('div',text,'busch-notice-text'));return node;}
function buschNetworkDuration(stamp,t,now=Date.now()){const age=buschNetworkTime(stamp,now);if(age===null)return t.time_unknown;const minutes=Math.floor(age/60000),hours=Math.floor(minutes/60),days=Math.floor(hours/24);return `${days?days+' '+t.days+' ':''}${hours%24} ${t.hours} ${minutes%60} ${t.minutes}`;}
function buschNetworkTimestamp(stamp,hass,t){return stamp?new Date(stamp).toLocaleString(BuschUI.language(hass,{legacy:true})):t.time_unknown;}
/* M30: view state of the client list (search, presence filter, sort). Filter and sort are remembered per card (R21);
   the search is not, so a forgotten term never hides clients after a reload. Storage failures fall back to defaults. */
const BUSCH_NETWORK_VIEW_FILTERS=['all','home','not_home'],BUSCH_NETWORK_VIEW_SORTS=['default','name','last_seen'],BUSCH_NETWORK_TOOLBAR_MIN=5;
function buschNetworkViewStorage(){try{return globalThis.localStorage||null;}catch(error){return null;}}
function buschNetworkViewLoad(key){try{const raw=buschNetworkViewStorage()?.getItem(key),value=raw?JSON.parse(raw):{};return {filter:BUSCH_NETWORK_VIEW_FILTERS.includes(value?.filter)?value.filter:'all',sort:BUSCH_NETWORK_VIEW_SORTS.includes(value?.sort)?value.sort:'default'};}catch(error){return {filter:'all',sort:'default'};}}
function buschNetworkViewSave(key,view){try{buschNetworkViewStorage()?.setItem(key,JSON.stringify({filter:view.filter,sort:view.sort}));}catch(error){}}
function buschNetworkViewRows(rows,view){
 const needle=view.search.trim().toLowerCase(),compact=needle.replace(/[:-]/g,'');
 let result=view.filter==='all'?rows:rows.filter(row=>row.status===view.filter);
 if(needle)result=result.filter(row=>[row.name,row.ip,row.hostname,row.network_name].some(v=>typeof v==='string'&&v.toLowerCase().includes(needle))||(compact.length>1&&typeof row.mac==='string'&&row.mac.replace(/[:-]/g,'').toLowerCase().includes(compact)));
 if(view.sort==='name')result=[...result].sort((a,b)=>BUSCH_NETWORK_COLLATOR.compare(String(a.name??''),String(b.name??''))||a.entity_id.localeCompare(b.entity_id));
 else if(view.sort==='last_seen'){const stamp=row=>{const value=Date.parse(row.last_time_reachable||'');return Number.isFinite(value)?value:-Infinity;};result=[...result].sort((a,b)=>stamp(b)-stamp(a)||a.entity_id.localeCompare(b.entity_id));}
 return result;
}
class BuschNetworkBaseCard extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});this._config=buschNetworkConfig({});this._rows=[];this._rowNodes=new Map();this._sectionOpen=new Map();this._registryDrafts=new Map();this._rowOpen=new Set();this._view={search:'',filter:'all',sort:'default'};this._generation=0;}
 get _kind(){return 'network';}
 setConfig(config){try{const accepted=buschNetworkConfig(config,this._kind),key=buschCoreKey(accepted);if(!this._configError&&key===this._acceptedConfigKey)return;this._acceptedConfigKey=key;this._config=accepted;this._configError=null;}catch(error){this._configError=error.message;this._unsubscribe?.();this._unsubscribe=null;this._unsubscribeClock?.();this._unsubscribeClock=null;this._clockQuery=null;this._query=null;this._rows=[];}this._generation++;this._visible=this._config.count;this._viewKey='busch-network-view:'+this._kind+':'+(this._config.device_id||'')+':'+(this._config.title||'');this._view={...buschNetworkViewLoad(this._viewKey),search:this._view?.search||''};this._viewMemo=null;this._syncToolbar?.();this._configureQuery();this._render();}
 set hass(hass){this._hass=hass;if(this.isConnected)this._connect();this._core?.attach(hass);this._render();}get hass(){return this._hass;}
 connectedCallback(){this._connect();this._configureQuery();this._render();}
 disconnectedCallback(){this._generation++;this._unsubscribe?.();this._unsubscribeClock?.();this._unsubscribeClock=null;this._clockQuery=null;this._unwatch?.();this._unwatchDevice?.();this._deviceWatchId=null;this._release?.();this._unsubscribe=this._unwatch=this._unwatchDevice=this._release=null;this._query=null;this._shellSignature=null;this._rowNodes.clear();for(const cleanup of this._gestures?.values()||[])cleanup();this._gestures?.clear();}
 _connect(){if(!this._hass||this._release)return;this._core=ensureBuschCore(1, "busch-cards");this._release=this._core.retain(this._hass);this._unwatch=this._core.watch(()=>{this._configureQuery();this._render();});this._configureQuery();}
 _scopeConfig(){if(this._kind==='network')return this._config;const m=buschFritzModel(this._core,this._config);return {...this._config,platform:'fritz',config_entry_id:m.config_entry_id||'__no_selected_fritz_entry__'};}
 _configureQuery(){if(!this._core||this._configError)return;try{const spec=this._scopeConfig(),query=new BuschNetworkQueries(this._core).query(spec);this._queryError=null;if(query!==this._query){this._unsubscribe?.();this._query=query;this._rows=query.result;this._unsubscribe=this._core.subscribe(query,rows=>{this._rows=rows;this._renderClients();});}const timed=this._kind==='fritz'&&this._config.show_metrics&&Object.entries(buschFritzModel(this._core,this._config).roles).some(([role,e])=>['uptime','wan_uptime'].includes(role)&&e);if(timed&&!this._unsubscribeClock){this._clockQuery=new BuschNetworkClock(this._core).query();this._unsubscribeClock=this._core.subscribe(this._clockQuery,result=>{this._clockEpoch=result[0];this._render();});}else if(!timed&&this._unsubscribeClock){this._unsubscribeClock();this._unsubscribeClock=null;this._clockQuery=null;}if(this._deviceWatchId!==this._config.device_id){this._unwatchDevice?.();this._deviceWatchId=this._config.device_id;this._unwatchDevice=this._deviceWatchId?this._core.watchDevice(this._deviceWatchId,()=>this._render()):null;}}catch(error){this._queryError=error.message;this._rows=[];}}
 getCardSize(){return 3+Math.min(6,this._rows.length);}getGridOptions(){return {columns:12,min_columns:3};}
 _text(){return BuschUI.dictionary(this._kind==='fritz'?TEXTE_BUSCH_FRITZ_DEVICE_CARD:TEXTE_BUSCH_NETWORK_CARD,this._hass,{legacy:true});}
 _button(parent,label,onClick,variant='secondary',icon){/* M62: the shared .busch-btn gives every card button its frame and 44 px. */const button=BuschUI.action({node:buschNetworkNode('button',undefined,'busch-btn'),label,...(icon?{icon}:{text:label}),onClick,variant,disabled:!!this._busy});parent.appendChild(button);return button;}
 _section(parent,key,title,body,open=true){const section=BuschUI.section({title,content:body,open:this._sectionOpen.get(key)??open});section.addEventListener('toggle',()=>this._sectionOpen.set(key,section.open));parent.appendChild(section);return section;}
 _details(id){if(id)this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:id},bubbles:true,composed:true}));}
 _freshClient(id){const spec=this._scopeConfig(),query=new BuschNetworkQueries(this._core).query(spec),row=new BuschNetworkClientResolver(this._core).resolve(id);if(!row||!query.smart.scope(query,row.info)||!(!query.include.length||query.include.some(r=>r.test(row)))||query.exclude.some(r=>r.test(row)))return null;return row;}
 async _nativeAction(kind,id){
  if(this._configError||this._busy||!this._hass||!this._core||!this._config.show_controls)return;let entity,domain,service,confirm;
  try{
   if(id){const row=this._freshClient(id);if(!row)return;if(kind==='internet'&&this._config.show_internet){entity=row.internet;domain='switch';service=entity?.state==='on'?'turn_off':'turn_on';confirm=this._config.confirm_internet;}else if(kind==='wol'&&this._config.show_wol){entity=row.wol;domain='button';service='press';}}
   else{const model=buschFritzModel(this._core,this._config);if(!this._config['show_'+kind])return;entity=model.roles[kind];domain=kind==='update'?'update':'button';service=kind==='update'?'install':'press';confirm=kind==='reboot'?this._config.confirm_reboot:kind==='reconnect'?this._config.confirm_reconnect:true;if(kind==='update'&&(!(Number(entity?.attributes.supported_features)&1)||entity?.state!=='on'||entity?.attributes.in_progress))return;}
   if(!buschNetworkAvailable(entity)||entity.domain!==domain||(domain==='switch'&&!['on','off'].includes(entity.state)))return;
   /* M17: re-checked at click time, so a button rendered while the user was still an admin cannot act. WOL stays a user action. */
   if(kind!=='wol'&&!BuschUI.mayAct(this._hass,this._config,'admin'))return;
   if(confirm&&!window.confirm(this._text().confirm))return;const generation=this._generation;this._busy=true;await this._hass.callService(domain,service,{entity_id:entity.entity_id});if(generation===this._generation)this._error=null;
  }catch(error){this._error='failed';}finally{this._busy=false;this._render();}
 }
 async _wlanAction(id){if(this._configError||this._busy||!this._config.show_controls||!this._config.show_wlan||!BuschUI.mayAct(this._hass,this._config,'admin'))return;try{const model=buschFritzModel(this._core,this._config),e=model.wlan.find(e=>e.entity_id===id);if(!buschNetworkAvailable(e)||!['on','off'].includes(e.state))return;if(this._config.confirm_wlan&&!window.confirm(this._text().confirm))return;this._busy=true;await this._hass.callService('switch',e.state==='on'?'turn_off':'turn_on',{entity_id:id});}catch(error){this._error='failed';}finally{this._busy=false;this._render();}}
 async _registryAction(kind,id,value){
  if(this._configError||this._busy||!this._hass?.user?.is_admin||!this._config['show_'+(kind==='rename'?'rename':'labels')])return;
  try{const row=this._freshClient(id);if(!row)throw new Error('scope_error');let update;if(kind==='rename'){if(typeof value!=='string'||!value.trim()||value.trim().length>200||/[\x00-\x1f]/.test(value))throw new Error('name_invalid');update={name:value.trim()};}else if(kind==='labels'){if(!Array.isArray(value)||value.some(id=>typeof id!=='string'||!this._core.labels.has(id)||(this._config.label_ids.length&&!this._config.label_ids.includes(id)&&!row.info.registry.labels?.includes(id))))throw new Error('label_invalid');update={labels:[...new Set(value)]};}else return;this._busy=true;await this._hass.callWS({type:'config/entity_registry/update',entity_id:id,...update});this._error=null;
  }catch(error){this._error=['name_invalid','label_invalid','scope_error'].includes(error.message)?error.message:'failed';}finally{this._busy=false;this._render();}
 }
 _registryForm(parent,row,kind){const t=this._text(),isName=kind==='rename',name=isName?'rename_value':'labels_value',key=row.entity_id+':'+kind,body=buschNetworkNode('div',undefined,'registry-form'),form=BuschUI.ha.form();let draft=this._registryDrafts.get(key)??(isName?row.name:[...(row.info.registry.labels||[])]);form.hass=this._hass;form.schema=[{name,selector:isName?{text:{}}:this._config.label_ids.length?{select:{multiple:true,mode:'dropdown',options:[...new Set([...this._config.label_ids,...(row.info.registry.labels||[])])].filter(id=>this._core.labels.has(id)).map(id=>({value:id,label:this._core.labels.get(id).name||id}))}}:{label:{multiple:true}}}];form.data={[name]:draft};form.computeLabel=s=>BuschUI.fieldText(BUSCH_NETWORK_TEXT,this._hass,s.name,{legacy:true}).label;form.computeHelper=s=>BuschUI.fieldText(BUSCH_NETWORK_TEXT,this._hass,s.name,{legacy:true}).helper;form.addEventListener('value-changed',event=>{event.stopPropagation();draft=event.detail.value[name];this._registryDrafts.set(key,draft);});body.appendChild(form);const actions=buschNetworkNode('div',undefined,'actions');this._button(actions,t.apply,()=>this._registryAction(kind,row.entity_id,draft));body.appendChild(actions);this._section(parent,key,isName?t.rename:t.labels_action,body,false);}
 async _customAction(action,id){if(this._configError||this._busy||!action||action.action==='none')return;try{
  buschNetworkValidateAction(action);const row=id?this._freshClient(id):null,model=!id&&this._kind==='fritz'?buschFritzModel(this._core,this._config):null,info=row?.info||model?.roles.connection;if(id&&!row)return;const context={entity:info?.entity_id,device:info?.device_id||model?.device?.id,area:info?.area_id};
  if(action.confirmation&&!action.confirmation.exemptions?.some(e=>e.user===this._hass.user?.id)&&!window.confirm(action.confirmation.text||this._text().confirm))return;
  const configured=devPlatzhalterErsetzen(action,context),kind=configured.action;if(kind==='more-info'){this._details(configured.entity||context.entity);return;}if(kind==='navigate'){if(typeof configured.navigation_path!=='string'||!configured.navigation_path.startsWith('/'))throw new Error('invalid_action');devNavigiere(configured.navigation_path);return;}if(kind==='url'){if(!/^https?:\/\//i.test(configured.url_path||''))throw new Error('invalid_action');window.open(configured.url_path,'_blank','noreferrer');return;}if(kind==='assist'){this.dispatchEvent(new CustomEvent('hass-start-voice-command',{bubbles:true,composed:true,detail:{pipeline_id:configured.pipeline_id,start_listening:configured.start_listening}}));return;}
  let service=configured.perform_action||configured.service,target=configured.target&&Object.keys(configured.target).length?configured.target:{entity_id:context.entity},data=configured.data||configured.service_data||{};
  if(kind==='toggle'){if(!buschNetworkAvailable(info)||!['switch','light','input_boolean','fan'].includes(info.domain))return;service='homeassistant.toggle';target={entity_id:context.entity};}
  if(!service)return;for(const [key,value]of Object.entries(target)){const values=Array.isArray(value)?value:[value],map=key==='entity_id'?this._core.entities:key==='device_id'?this._core.devices:key==='area_id'?this._core.areas:key==='label_id'?this._core.labels:this._core.floors;if(!values.length||values.some(id=>typeof id!=='string'||!map.has(id)))throw new Error('invalid_action');}
  const [domain,name]=service.split('.');if(this._hass.services&&!this._hass.services[domain]?.[name])throw new Error('invalid_action');this._busy=true;await this._hass.callService(domain,name,data,target);
 }catch(error){this._error=error.message==='invalid_action'?'invalid_action':'failed';}finally{this._busy=false;if(this.isConnected)this._render();}}
 _bindActions(node,config,id){const generation=this._generation;const execute=action=>{if(this.isConnected&&generation===this._generation)this._customAction(action,id);};let holdTimer=null,held=false,tapTimer=null;const clearHold=()=>{if(holdTimer!==null)clearTimeout(holdTimer);holdTimer=null;};node.addEventListener('pointerdown',event=>{event.stopPropagation();held=false;clearHold();if(config.hold_action&&config.hold_action.action!=='none')holdTimer=setTimeout(()=>{holdTimer=null;held=true;execute(config.hold_action);},500);});node.addEventListener('pointerup',clearHold);node.addEventListener('pointercancel',clearHold);node.addEventListener('pointerleave',clearHold);node.addEventListener('contextmenu',event=>{if(config.hold_action)event.preventDefault();});node.addEventListener('click',event=>{event.stopPropagation();if(held){held=false;return;}if(config.double_tap_action&&config.double_tap_action.action!=='none'){if(tapTimer!==null){clearTimeout(tapTimer);tapTimer=null;execute(config.double_tap_action);}else tapTimer=setTimeout(()=>{tapTimer=null;execute(config.tap_action||{action:'more-info'});},250);}else execute(config.tap_action||{action:'more-info'});});const cleanup=()=>{clearHold();if(tapTimer!==null)clearTimeout(tapTimer);tapTimer=null;};this._gestures||=new Map();this._gestures.set(node,cleanup);return cleanup;}
 _customButtons(parent,id){for(const action of this._config.actions){const icon=['icon-only','overflow'].includes(action.variant)?action.icon||'mdi:dots-horizontal':undefined;const button=this._button(parent,action.name,()=>{},action.variant||'secondary',icon);this._bindActions(button,action,id);}}
 _clientNode(row){const t=this._text(),c=this._config,id=row.entity_id,root=buschNetworkNode('article',undefined,'client '+c.layout),line=buschNetworkNode('div',undefined,'client-line'),entry=buschNetworkNode('details',undefined,'client-entry'),head=buschNetworkNode('summary',undefined,'client-head'),main=buschNetworkNode('div',undefined,'main');root.dataset.entityId=id;
  /* M30: the summary is the head (name, status, IP); Enter and Space toggle it natively. The open state survives row rebuilds. */
  entry.open=this._rowOpen.has(id);entry.addEventListener('toggle',()=>{if(entry.open)this._rowOpen.add(id);else this._rowOpen.delete(id);});
  head.appendChild(BuschUI.media({},row.media,'mdi:devices','row-icon'));const title=buschNetworkNode('p',row.name,'client-name');title.title=row.name;main.appendChild(title);const meta=buschNetworkNode('div',undefined,'client-meta');if(c.show_status)meta.appendChild(BuschUI.statusBadge(row.status==='home'?'online':row.status==='not_home'?'offline':row.status,t[row.status]));if(c.show_ip&&row.ip)meta.appendChild(buschNetworkNode('span',row.ip,'client-ip'));if(meta.children.length)main.appendChild(meta);head.appendChild(main);entry.appendChild(head);
  const details=buschNetworkNode('dl',undefined,'client-details'),add=(label,value)=>{const pair=buschNetworkNode('div');pair.appendChild(buschNetworkNode('dt',label));pair.appendChild(buschNetworkNode('dd',value));details.appendChild(pair);};
  if(c.show_ip&&!row.ip)add(t.ip,t.unknown);if(c.show_hostname&&row.hostname)add(t.hostname,row.hostname);if(c.show_mac&&c.layout!=='compact')add(t.mac,row.mac||t.unknown);if(c.show_network_device)add(t.network_device,row.network_name||t.unknown);if(c.show_last_changed&&c.layout!=='compact')add(t.last_changed,buschNetworkTimestamp(row.last_changed,this._hass,t));if(c.show_last_time_reachable){const stamp=row.last_time_reachable|| (c.time_fallback?row.last_changed:null);add(row.last_time_reachable||!c.time_fallback?t.last_time_reachable:t.time_fallback_label,buschNetworkTimestamp(stamp,this._hass,t));}if(c.show_internet&&row.internet)add(t.internet,row.internet.state==='on'?t.allowed:row.internet.state==='off'?t.blocked:t.unavailable);if(c.layout!=='compact'){if(row.connection_type)add(t.network_device,row.connection_type);if(row.ssid)add(t.wlan,row.ssid);}if(details.children.length)entry.appendChild(details);line.appendChild(entry);
  if(c.show_details){const button=this._button(line,t.details,()=>{},'quiet','mdi:information-outline');this._bindActions(button,c,id);}root.appendChild(line);
  const actions=buschNetworkNode('div',undefined,'actions');if(c.show_controls){if(c.show_internet&&BuschUI.mayAct(this._hass,c,'admin')&&buschNetworkAvailable(row.internet)&&['on','off'].includes(row.internet.state))this._button(actions,row.internet.state==='on'?t.internet_off:t.internet_on,()=>this._nativeAction('internet',id),row.internet.state==='on'?'danger':'secondary');if(c.show_wol&&buschNetworkAvailable(row.wol))this._button(actions,t.wol,()=>this._nativeAction('wol',id));this._customButtons(actions,id);}if(actions.children.length)root.appendChild(actions);
  if(this._hass?.user?.is_admin){if(c.show_rename)this._registryForm(root,row,'rename');if(c.show_labels)this._registryForm(root,row,'labels');}return root;
 }
 /* M30: one toolbar node per card instance; it moves into each new shell, so typing is never interrupted by a rebuild. */
 _toolbarNode(){if(this._toolbar)return this._toolbar;const bar=buschNetworkNode('div',undefined,'client-tools'),field=(className,caption,control)=>{const label=buschNetworkNode('label',undefined,className),span=buschNetworkNode('span');label.appendChild(span);label.appendChild(control);bar.appendChild(label);return span;};
  const search=BuschUI.ha.input({native:true});search.type='search';search.dataset.control='search';search.autocomplete='off';search.addEventListener('input',()=>{this._view.search=String(search.value||'');this._viewChanged(false);});
  const select=(name,values)=>{const node=buschNetworkNode('select');node.dataset.control=name;for(const value of values){const option=buschNetworkNode('option');option.value=value;node.appendChild(option);}node.addEventListener('change',()=>{if(values.includes(node.value)){this._view[name]=node.value;this._viewChanged(true);}});return node;};
  const filter=select('filter',BUSCH_NETWORK_VIEW_FILTERS),sort=select('sort',BUSCH_NETWORK_VIEW_SORTS),count=buschNetworkNode('p',undefined,'client-count');count.dataset.control='count';count.setAttribute('role','status');count.setAttribute('aria-live','polite');
  this._toolbarParts={search,filter,sort,count,captions:[field('tool-search',undefined,search),field('tool-filter',undefined,filter),field('tool-sort',undefined,sort)]};bar.appendChild(count);this._toolbar=bar;this._toolbarLocale=null;this._syncToolbar();return bar;}
 _syncToolbar(){const parts=this._toolbarParts;if(!parts)return;const t=this._text(),locale=BuschUI.language(this._hass,{legacy:true});
  if(this._toolbarLocale!==locale){this._toolbarLocale=locale;const [search,filter,sort]=parts.captions;search.textContent=t.search;filter.textContent=t.filter_presence;sort.textContent=t.view_sort;parts.search.placeholder=t.search_placeholder;Array.from(parts.filter.children).forEach((o,i)=>{o.textContent=t['filter_'+BUSCH_NETWORK_VIEW_FILTERS[i]];});Array.from(parts.sort.children).forEach((o,i)=>{o.textContent=t['sort_'+BUSCH_NETWORK_VIEW_SORTS[i]];});}
  for(const name of ['search','filter','sort'])if(parts[name].value!==this._view[name])parts[name].value=this._view[name];}
 _viewChanged(remember){if(remember)buschNetworkViewSave(this._viewKey,this._view);this._visible=this._config.count;this._renderClients();}
 _viewRows(){const memo=this._viewMemo,view=this._view;if(memo&&memo.rows===this._rows&&memo.search===view.search&&memo.filter===view.filter&&memo.sort===view.sort)return memo.result;const result=buschNetworkViewRows(this._rows,view);this._viewMemo={rows:this._rows,search:view.search,filter:view.filter,sort:view.sort,result};return result;}
 _renderClients(){if(!this._clientBody)return;const c=this._config,t=this._text(),all=this._viewRows(),rows=c.count?all.slice(0,this._visible??c.count):all;if(this._clientBody.style.getPropertyValue?.('--network-columns')!==String(c.columns))this._clientBody.style.setProperty?.('--network-columns',String(c.columns));const used=new Set(),nodes=[];for(const row of rows){used.add(row.entity_id);const signature=buschCoreKey({info:row.info.stateObject,registry:row.info.registry,name:row.name,ap:row.network_name,internet:row.internet?.state,wol:row.wol?.state,locale:BuschUI.language(this._hass),admin:this._hass?.user?.is_admin,busy:this._busy,labelChoices:c.label_ids.map(id=>this._core.labels.get(id)),config:c});let item=this._rowNodes.get(row.entity_id);if(!item||item.signature!==signature){item={signature,node:this._clientNode(row)};this._rowNodes.set(row.entity_id,item);}nodes.push(item.node);}for(const id of this._rowNodes.keys())if(!used.has(id))this._rowNodes.delete(id);for(const id of this._rowOpen)if(!this._rows.some(row=>row.entity_id===id))this._rowOpen.delete(id);if(!rows.length&&c.show_empty){this._emptyNode||=buschZustandsRegion(buschNetworkNode('div'),'empty-state');if(this._emptyNode.dataset.title!==t.empty){this._emptyNode.dataset.title=t.empty;buschZustand(this._emptyNode,{kind:'empty',title:t.empty});}nodes.push(this._emptyNode);}
  /* M30: a real button that names how many rows the next step reveals (after search and filter). */
  if(rows.length<all.length){const label=t.more.replace('{n}',String(Math.min(c.count,all.length-rows.length))),key=label+'|'+this._busy;if(this._moreNodeKey!==key){this._moreNodeKey=key;this._moreNode=buschNetworkNode('div',undefined,'actions more-actions');this._button(this._moreNode,label,()=>{this._visible=Math.min(all.length,(this._visible??this._config.count)+this._config.count);this._renderClients();},'secondary');}nodes.push(this._moreNode);}
  if(this._clientBody.children.length!==nodes.length||nodes.some((n,i)=>this._clientBody.children[i]!==n))this._clientBody.replaceChildren(...nodes);if(this._clientBody.isConnected)this._pruneGestures();
  if(this._toolbar){const view=this._view,hidden=this._rows.length<=BUSCH_NETWORK_TOOLBAR_MIN&&!view.search&&view.filter==='all';if(this._toolbar.hidden!==hidden)this._toolbar.hidden=hidden;this._syncToolbar();/* Bildprüfung 19.11.: count the rows actually shown; while "N more" hides matches of a search/filter, name both. */const count=(rows.length<all.length&&all.length<this._rows.length?t.result_count_paged.replace('{matches}',String(all.length)):t.result_count).replace('{shown}',String(rows.length)).replace('{total}',String(this._rows.length));if(this._toolbarParts.count.textContent!==count)this._toolbarParts.count.textContent=count;}
  if(this._clientSection?.firstChild){const text=t.clients+' ('+this._rows.length+')';if(this._clientSection.firstChild.textContent!==text)this._clientSection.firstChild.textContent=text;}}
 _render(){if(!this._hass||!this._config)return;const t=this._text(),c=this._config;let model;try{model=this._kind==='fritz'&&this._core?buschFritzModel(this._core,c):null;}catch(error){this._queryError=error.message;}const signature=buschCoreKey({config:c,clock:this._clockEpoch,locale:BuschUI.language(this._hass),model:model?{device:model.device,roles:Object.fromEntries(Object.entries(model.roles).map(([k,e])=>[k,e?.stateObject])),wlan:model.wlan.map(e=>e.stateObject),ambiguous:model.ambiguous}:null,busy:this._busy,error:this._error,configError:this._configError,queryError:this._queryError,registryError:[...(this._core?.lastErrors?.keys()||[])],admin:this._hass.user?.is_admin});if(signature===this._shellSignature){this._renderClients();return;}this._shellSignature=signature;
  /* M30: the toolbar moves into the new shell; keep focus and caret in it across rebuilds (router sensors, clock, busy state). */
  const active=this.shadowRoot.activeElement,caret=active&&this._toolbar?.contains?.(active)?[active.selectionStart??null,active.selectionEnd??null]:null;
  const style=buschNetworkNode('style',BUSCH_NETWORK_STYLE),card=buschNetworkNode('ha-card'),name=c.title||model?.name||t[this._kind];
  if(c.show_header){const header=buschNetworkNode('div',undefined,'header'),main=buschNetworkNode('div',undefined,'main'),title=buschNetworkNode('h2',name);title.title=name;header.appendChild(BuschUI.media(c,model?.device||{},this._kind==='fritz'?'mdi:router-wireless':'mdi:lan','card-icon'));main.appendChild(title);if(model?.device?.model)main.appendChild(buschNetworkNode('p',model.device.model,'detail'));header.appendChild(main);if(c.show_status&&model?.roles.connection){const state=model.roles.connection.state,label=state==='on'?t.connected:state==='off'?t.disconnected:t[state]||t.unknown,badge=BuschUI.statusBadge(state==='on'?'connected':state==='off'?'offline':state,label);badge.className+=' header-status';header.appendChild(badge);}if(c.show_status&&model?.roles.link){const state=model.roles.link.state,label=state==='on'?t.link_on:state==='off'?t.link_off:t[state]||t.unknown,badge=BuschUI.statusBadge(state==='on'?'online':state==='off'?'offline':state,t.link+': '+label);badge.className+=' header-status';header.appendChild(badge);}BuschUI.header({node:header,titleNode:title,level:1});card.appendChild(header);}
  /* M27: one live region per card; an error replaces the loading line instead of standing next to it. */
  const error=this._configError||this._queryError||this._error;this._stateNode||=buschZustandsRegion(buschNetworkNode('div'),'card-state');
  /* M27 (Abschlusstor 20.11.): a configuration error reads like the Unraid/Arrstack blocks: the title names the effect, the hint the concrete
   * problem and the next step. No retry button: the same configuration fails again, the fix is in the editor. Action failures keep their text. */
  const configProblem=!!(this._configError||this._queryError);
  const configHint=configProblem?(t[error]||t.invalid_config)+' '+t.config_error_hint:null;
  const stateSpec=error?(configProblem?{kind:'error',title:t.config_error_title,hint:configHint}:{kind:'error',title:t[error]||t.failed})
   :!this._core?{kind:'loading',title:t.loading}
   :this._kind==='fritz'&&!this._configError&&!model?.device?{kind:'empty',icon:'mdi:router-wireless',title:t.choose}:null;
  buschZustand(this._stateNode,stateSpec);card.appendChild(this._stateNode);
  if(this._core?.lastErrors?.size)card.appendChild(buschZustand(buschNetworkNode('div',undefined,'registry-state'),{kind:'error',icon:'mdi:database-alert-outline',title:t.registry_error}));
  if(this._kind==='fritz'&&!this._configError){
   if(this._core&&model?.device){if(model.ambiguous.length)card.appendChild(buschNetworkNotice(t.ambiguous,'warning'));const metrics=buschNetworkNode('div',undefined,'metrics');if(c.show_metrics)for(const [role,e]of Object.entries(model.roles)){if(!e||['reboot','reconnect','update','connection','link','cpu'].includes(role))continue;let value;if(!buschNetworkAvailable(e)||['unknown',''].includes(e.state))value=t.unavailable;else if(['uptime','wan_uptime'].includes(role))value=buschNetworkDuration(e.state,t);else if(['external_ip','external_ipv6'].includes(role))value=e.state;else{const number=Number(e.state);value=Number.isFinite(number)&&e.state.trim()?BuschUI.formatNumber(number,BuschUI.language(this._hass),{maximumFractionDigits:1})+(e.attributes.unit_of_measurement?' '+e.attributes.unit_of_measurement:''):t.unknown;}metrics.appendChild(BuschUI.metric(t[role],value));}if(model.roles.update)metrics.appendChild(BuschUI.metric(t.firmware,model.roles.update.attributes.installed_version||t.unknown));if(metrics.children.length)card.appendChild(metrics);
    const actions=buschNetworkNode('div',undefined,'actions');if(c.show_controls&&BuschUI.mayAct(this._hass,c,'admin')){for(const role of ['reboot','reconnect','update']){const e=model.roles[role];if(c['show_'+role]&&buschNetworkAvailable(e)&&(role!=='update'||(e.state==='on'&&(Number(e.attributes.supported_features)&1)&&!e.attributes.in_progress)))this._button(actions,t[role],()=>this._nativeAction(role),role==='reconnect'?'danger':'secondary');}}if(c.show_controls)this._customButtons(actions,null);if(c.show_details){const e=model.roles.connection||model.roles.uptime||model.roles.update;if(e)this._button(actions,t.details,()=>this._details(e.entity_id),'secondary');}if(actions.children.length)card.appendChild(actions);
    if(c.show_wlan&&model.wlan.length){const body=buschNetworkNode('div',undefined,'actions');for(const e of model.wlan){const label=e.registry?.name||e.attributes.friendly_name||e.entity_id;const known=buschNetworkAvailable(e)&&['on','off'].includes(e.state);if(c.show_controls&&known&&BuschUI.mayAct(this._hass,c,'admin'))this._button(body,label+' · '+(e.state==='on'?t.yes:t.no),()=>this._wlanAction(e.entity_id));else body.appendChild(buschNetworkNode('p',label+' · '+(known?(e.state==='on'?t.yes:t.no):(t[e.state]||t.unavailable)),'detail'));}this._section(card,'wlan',t.wlan,body);}
   }
  }
  this._clientBody=null;this._clientSection=null;if(!this._configError&&(this._kind==='network'||(c.show_clients&&model?.device))){card.appendChild(buschNetworkNode('p',t.presence,'message hint'));this._clientBody=buschNetworkNode('div',undefined,'clients');const content=buschNetworkNode('div',undefined,'client-list');content.appendChild(this._toolbarNode());content.appendChild(this._clientBody);this._clientSection=this._section(card,'clients',t.clients,content,c.start_expanded);card.appendChild(buschNetworkNode('p',t.legacy,'message hint'));this._renderClients();}
  if(c.debug&&this._query)card.appendChild(buschNetworkNode('pre',JSON.stringify({scope:{entry:this._query.spec.config_entry_id,platform:this._query.spec.platform},clients:this._rows.length,...this._query.metrics},null,2)));
  this.shadowRoot.replaceChildren(style,card);this._pruneGestures();if(caret&&active.isConnected){active.focus?.({preventScroll:true});try{if(active.type==='search'&&caret[0]!==null)active.setSelectionRange(caret[0],caret[1]);}catch(error){}}
 }
 _pruneGestures(){if(!this.isConnected)return;for(const [node,cleanup]of this._gestures||[])if(!node.isConnected){cleanup();this._gestures.delete(node);}}
}
class BuschNetworkCard extends BuschNetworkBaseCard {static getConfigElement(){return document.createElement('busch-network-card-editor');}static getStubConfig(){return {type:'custom:busch-network-card'};}}
class BuschFritzDeviceCard extends BuschNetworkBaseCard {get _kind(){return 'fritz';}static getConfigElement(){return document.createElement('busch-fritz-device-card-editor');}static getStubConfig(hass){/* #641/#1011: the shared one-pass stub index instead of O(devices × entities) per card. */const index=hass?buschStubIndex(hass):null;const devices=index?buschFritzDevices({devices:index.deviceMap(),getDeviceEntities:id=>index.byDevice.get(id)||[]}):[];return {type:'custom:busch-fritz-device-card',...(devices.length?{device_id:devices[0].id}:{})};}}
const BUSCH_NETWORK_RULE_FIELDS=['state','status','ip','ip_range','cidr','hostname','mac','network_device','integration','config_entry','label','manufacturer','device','area','name','attributes','last_changed','last_time_reachable','and','or','not'];

/* Structured recursive network editor. Invalid intermediate text is a local draft, never an unrestricted saved query. */
function buschNetworkRuleEditor(parent,initial,change,t){
 let rule=initial;const body=buschNetworkNode('div',undefined,'node');parent.appendChild(body);const publish=(next,structural=false)=>{rule=next;change(next,structural);};
 for(const [key,value]of Object.entries(rule)){
  const wrap=buschNetworkNode('div'),row=buschNetworkNode('div',undefined,'row');wrap.appendChild(row);body.appendChild(wrap);
  const field=buschSmartSelect(BUSCH_NETWORK_RULE_FIELDS.map(k=>[k,t.rules[k]||k]),key,next=>{const copy={...rule};delete copy[key];if(Object.hasOwn(copy,next))return;const defaults={ip_range:{from:'192.0.2.0',to:'192.0.2.255'},cidr:'192.0.2.0/24',and:[{}],or:[{}],not:{},attributes:{},last_changed:'> 1 h',last_time_reachable:'> 1 h'};copy[next]=defaults[next]??'';publish(copy,true);},t.field);row.appendChild(field);row.appendChild(BuschUI.action({label:t.remove,text:t.remove,onClick:()=>{const next={...rule};delete next[key];publish(next,true);}}));
  const replace=(v,structural=false)=>publish({...rule,[key]:v},structural);
  if(['and','or'].includes(key)){value.forEach((child,i)=>{const container=buschNetworkNode('div');wrap.appendChild(container);buschNetworkRuleEditor(container,child,(v,s)=>replace(rule[key].map((r,j)=>j===i?v:r),s),t);container.appendChild(BuschUI.action({label:t.remove,text:t.remove,onClick:()=>replace(rule[key].filter((_,j)=>j!==i),true)}));});wrap.appendChild(BuschUI.action({label:t.add,text:t.add,onClick:()=>replace([...rule[key],{}],true)}));}
  else if(key==='not')buschNetworkRuleEditor(wrap,value,replace,t);
  else if(key==='ip_range'){const form=BuschUI.ha.form();form.schema=['from','to'].map(name=>({name,selector:{text:{}}}));form.data=value;form.computeLabel=s=>t[s.name];form.computeHelper=()=>t.invalid_range;form.addEventListener('value-changed',event=>{event.stopPropagation();replace({...rule[key],...event.detail.value});});wrap.appendChild(form);}
  else if(key==='attributes')buschSmartObject(wrap,value,replace,t,t.value);
  else{const label=buschNetworkNode('label',t.value),input=BuschUI.ha.input({native:true});input.value=String(value);input.setAttribute('aria-label',(t.rules[key]||key)+' · '+t.value);input.addEventListener('input',()=>replace(input.value));label.appendChild(input);wrap.appendChild(label);}
 }
 body.appendChild(BuschUI.action({label:t.add_rule,text:t.add_rule,onClick:()=>{const field=BUSCH_NETWORK_RULE_FIELDS.find(k=>!Object.hasOwn(rule,k)&&!['and','or','not','ip_range','cidr','attributes','last_changed','last_time_reachable'].includes(k));if(field)publish({...rule,[field]:''},true);}}));
}
class BuschNetworkBaseEditor extends BuschEditorBase {
 constructor(){super();this._echo=BuschUI.createEchoState();this._forms=[];this._sectionOpen=new Map();}
 get _kind(){return 'network';}
 setConfig(config){const result=BuschUI.validateConfig(config||{},{normalize:c=>buschNetworkConfig(c,this._kind)});if(!result.ok){this._validationError=result.error.message;this._showError();return;}if(!BuschUI.acceptEcho(this._echo,result.value,this._config))return;const previous=this._config;this._acceptConfig(result.value,BuschUI.cloneConfig,{echo:false});this._validationError=null;const structural=!previous||buschCoreKey(previous.filter)!==buschCoreKey(this._config.filter)||buschCoreKey(previous.actions)!==buschCoreKey(this._config.actions)||previous.device_id!==this._config.device_id||previous.config_entry_id!==this._config.config_entry_id;if(structural)this._render();else this._syncForms();}
 set hass(hass){const languageChanged=BuschUI.language(this._hass,{legacy:true})!==BuschUI.language(hass,{legacy:true});this._hass=hass;if(this.isConnected)this._connect();if(!this.shadowRoot||languageChanged)this._render();else this._syncForms(false);}get hass(){return this._hass;}
 connectedCallback(){this._connect();this._render();}disconnectedCallback(){this._unwatch?.();this._release?.();this._unwatch=this._release=null;}
 _connect(){if(!this._hass||this._release)return;this._core=ensureBuschCore(1, "busch-cards");this._release=this._core.retain(this._hass);this._unwatch=this._core.watch(()=>this._syncForms());}
 _change(patch,structural=false){const next={...this._config,...patch},result=BuschUI.validateConfig(next,{normalize:c=>buschNetworkConfig(c,this._kind)});if(!result.ok){this._validationError=result.error.message;this._showError();return false;}this._validationError=null;BuschUI.queueEcho(this._echo,result.value);this._publishConfig(result.value,{echo:false});if(structural)this._render();else this._syncForms();return true;}
 _showError(){if(this._errorNode){const t=BuschUI.dictionary(BUSCH_NETWORK_TEXT,this._hass,{legacy:true});this._errorNode.textContent=this._validationError?(t[this._validationError]||t.invalid_config):'';this._errorNode.hidden=!this._validationError;}for(const input of this.shadowRoot?.querySelectorAll('input')||[])input.setAttribute('aria-invalid',String(!!this._validationError));}
 _section(key,title,open=false){const body=buschNetworkNode('div',undefined,'body'),section=BuschUI.section({title,content:body,open:this._sectionOpen.get(key)??open});section.dataset.section=key;section.addEventListener('toggle',()=>this._sectionOpen.set(key,section.open));this.shadowRoot.appendChild(section);return body;}
 _form(body,fields,getData,onChange){const form=BuschUI.ha.form();form.hass=this._hass;form.schema=fields;form.data=getData();form.computeLabel=s=>BuschUI.fieldText(BUSCH_NETWORK_TEXT,this._hass,s.name,{legacy:true}).label;form.computeHelper=s=>BuschUI.fieldText(BUSCH_NETWORK_TEXT,this._hass,s.name,{legacy:true}).helper;form.addEventListener('value-changed',event=>{event.stopPropagation();onChange(event.detail.value);});body.appendChild(form);this._forms.push({form,getData,fields});return form;}
 // M48: a hass update (full=false) recomputes schema and data only when config, language or the registry changed; every form gets new data/schema objects only when their content differs.
 _syncForms(full=true){if(!this._config||!this._hass)return;const language=BuschUI.language(this._hass,{legacy:true}),registry=this._core?.index?.registry,stale=full||this._syncConfig!==this._config||this._syncLanguage!==language||this._syncRegistry!==registry;if(stale){this._syncConfig=this._config;this._syncLanguage=language;this._syncRegistry=registry;const schema=buschNetworkSchema(this._core,this._config,this._kind),t=BuschUI.dictionary(BUSCH_NETWORK_TEXT,this._hass,{legacy:true});for(const f of this._forms){const data=f.getData(),dataKey=buschCoreKey(data),fields=f.fields.map(s=>this._localizedSchema(schema.find(n=>n.name===s.name)||s,t)),schemaKey=buschCoreKey(fields);if(f.dataKey!==dataKey){f.dataKey=dataKey;f.form.data=data;}if(f.schemaKey!==schemaKey){f.schemaKey=schemaKey;f.form.schema=fields;}}}for(const form of this.shadowRoot?.querySelectorAll('ha-form')||[])form.hass=this._hass;this._showError();}
 _localizedSchema(schema,t){if(!schema.selector?.select)return schema;return {...schema,selector:{select:{...schema.selector.select,options:schema.selector.select.options.map(o=>typeof o==='string'?{value:o,label:t[o]||t.rules?.[o]||o}:o)}}};}
 _render(){if(!this._hass||!this._config)return;this.classList?.add('busch-ui-editor');if(!this.shadowRoot)this.attachShadow({mode:'open'});const t=BuschUI.dictionary(BUSCH_NETWORK_TEXT,this._hass,{legacy:true}),schema=buschNetworkSchema(this._core,this._config,this._kind);this._forms=[];this.shadowRoot.replaceChildren(buschNetworkNode('style',BUSCH_SMART_EDITOR_CSS));this._errorNode=buschNetworkNode('p',undefined,'busch-ui-validation');this._errorNode.setAttribute('role','alert');this.shadowRoot.appendChild(this._errorNode);
  const groups=[['general',['title'],true],['source',['device_id','config_entry_id','platform','source_type'],true],['display',['display_mode','image','icon','layout','show_header','show_status','show_details','show_clients','start_expanded','show_metrics','show_ip','show_mac','show_hostname','show_network_device','show_last_changed','show_last_time_reachable','time_fallback','count','columns','show_empty'],false],['interaction',['show_controls','show_wlan','show_reboot','show_reconnect','show_update','show_internet','show_wol','show_rename','show_labels','label_ids','confirm_reboot','confirm_reconnect','confirm_internet','confirm_wlan','admin_actions','tap_action','hold_action','double_tap_action'],false],['filters',['method','reverse','include_unavailable'],false],['debug_section',['debug'],false]];
  for(const [key,names,open]of groups){const fields=schema.filter(s=>names.includes(s.name));if(!fields.length)continue;const body=this._section(key,t[key],open);const getData=()=>Object.fromEntries(fields.map(f=>[f.name,['method','reverse'].includes(f.name)?this._config.sort[f.name]:this._config[f.name]]));this._form(body,fields,getData,value=>{const patch={...value};if(names.includes('method')){patch.sort={...this._config.sort,...(Object.hasOwn(patch,'method')?{method:patch.method}:{}),...(Object.hasOwn(patch,'reverse')?{reverse:patch.reverse}:{})};delete patch.method;delete patch.reverse;}const sourceChange=(Object.hasOwn(patch,'device_id')&&patch.device_id!==this._config.device_id)||(Object.hasOwn(patch,'config_entry_id')&&patch.config_entry_id!==this._config.config_entry_id);if(sourceChange)patch.roles={};this._change(patch,sourceChange);});
   if(key==='filters'){body.appendChild(buschNetworkNode('p',t.filter_help));for(const name of ['include','exclude']){const section=buschNetworkNode('div');body.appendChild(section);section.appendChild(buschNetworkNode('p',t[name]));const rules=this._config.filter[name],draft=[...rules];const update=(i,value,structural)=>{draft[i]=value;this._change({filter:{...this._config.filter,[name]:[...draft]}},structural);};rules.forEach((rule,i)=>{const host=buschNetworkNode('div');section.appendChild(host);buschNetworkRuleEditor(host,rule,(value,structural)=>update(i,value,structural),t);host.appendChild(BuschUI.action({label:t.remove,text:t.remove,onClick:()=>this._change({filter:{...this._config.filter,[name]:this._config.filter[name].filter((_,j)=>j!==i)}},true)}));});section.appendChild(BuschUI.action({label:t.add+' · '+t[name],text:t.add+' · '+t[name],onClick:()=>this._change({filter:{...this._config.filter,[name]:[...this._config.filter[name],{}]}},true)}));}}
  }
  if(this._kind==='fritz'){const body=this._section('roles',t.roles_section),fields=schema.filter(s=>s.name.startsWith('role_'));this._form(body,fields,()=>Object.fromEntries(fields.map(f=>[f.name,this._config.roles[f.name.slice(5)]])),value=>{const roles={...this._config.roles};for(const [key,v]of Object.entries(value))if(v===undefined||v===null||v==='')delete roles[key.slice(5)];else roles[key.slice(5)]=v;this._change({roles});});}
  const actionsBody=this._section('custom',t.custom_actions);actionsBody.appendChild(buschNetworkNode('p',t.custom_help));this._config.actions.forEach((action,i)=>{const fields=[{name:'name',selector:{text:{}}},{name:'variant',selector:{select:{mode:'dropdown',options:['primary','secondary','danger','quiet','icon-only','overflow']}}},{name:'icon',selector:{icon:{}}},...['tap_action','hold_action','double_tap_action'].map(name=>({name,selector:{ui_action:{}}}))];this._form(actionsBody,fields,()=>this._config.actions[i]||{},value=>this._change({actions:this._config.actions.map((a,j)=>j===i?{...a,...value}:a)}));actionsBody.appendChild(BuschUI.action({label:t.remove,text:t.remove,onClick:()=>this._change({actions:this._config.actions.filter((_,j)=>j!==i)},true)}));});actionsBody.appendChild(BuschUI.action({label:t.add,text:t.add,onClick:()=>this._change({actions:[...this._config.actions,{name:t.details,variant:'secondary',tap_action:{action:'more-info'}}]},true)}));this._syncForms();
 }
}
class BuschNetworkEditor extends BuschNetworkBaseEditor {}
class BuschFritzDeviceEditor extends BuschNetworkBaseEditor {get _kind(){return 'fritz';}}
BuschUI.register('busch-network-card',BuschNetworkCard,{type:'busch-network-card',name:BuschUI.dictionary(TEXTE_BUSCH_NETWORK_CARD,null).waehler_network,description:BuschUI.dictionary(TEXTE_BUSCH_NETWORK_CARD,null).network_description,preview:false,documentationURL:'https://github.com/luukkii123/ha-busch-cards'});
BuschUI.register('busch-fritz-device-card',BuschFritzDeviceCard,{type:'busch-fritz-device-card',name:BuschUI.dictionary(TEXTE_BUSCH_FRITZ_DEVICE_CARD,null).waehler_fritz,description:BuschUI.dictionary(TEXTE_BUSCH_FRITZ_DEVICE_CARD,null).fritz_description,preview:false,documentationURL:'https://github.com/luukkii123/ha-busch-cards'});
BuschUI.register('busch-network-card-editor',BuschNetworkEditor);
BuschUI.register('busch-fritz-device-card-editor',BuschFritzDeviceEditor);
