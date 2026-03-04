import { useState, useEffect, useMemo, useCallback, useRef } from "react";

const CODES_COMMENTAIRE = ["[PANNE]", "[SOLDE]", "[DOCS]", "[MALADE]", "[RAPPEL]", "[RÉSOLU]"];
const AGENTS = ["Ndeye Khady","RAMATA GAYE","ALIOU CISSE","ADAMA MBAYE","COUMBA BA","NDONGO GAYE","MAISSA SALL","Thierno sadou Diallo","COUMBA NIANG","NDÉYE FALL"];

/* ─── WhatsApp helpers ─── */
const WA_TEMPLATES = {
  ROUGE: (nom) => `Bonjour ${nom} 👋, nous avons remarqué que vous n'avez pas effectué de course depuis plusieurs jours. Votre compte risque d'être archivé sous 48h. Pouvez-vous nous contacter pour qu'on vous aide ? 🚖`,
  ORANGE: (nom) => `Bonjour ${nom} 😊, nous espérons que tout va bien ! Saviez-vous que des *bonus sont disponibles* cette semaine sur Yango ? N'hésitez pas à vous connecter pour en profiter 🎯`,
  NOUVEAU: (nom) => `Bienvenue sur Yango ${nom} ! 🎉 Nous sommes ravis de vous compter parmi nos chauffeurs. Besoin d'aide pour votre première connexion ? Répondez à ce message, nous sommes là pour vous 🙌`,
  OK: (nom) => `Bonjour ${nom}, merci pour votre activité sur Yango ! 🌟 N'hésitez pas si vous avez des questions.`,
  SOLDE: (nom) => `Bonjour ${nom}, votre solde actuel ne vous permet plus de prendre des courses. Veuillez effectuer un versement pour reprendre votre activité. Pour tout renseignement, contactez-nous 📞`,
};

function waUrl(tel, message) {
  const clean = tel.replace(/\s+/g, "").replace(/^00/, "+");
  return `https://wa.me/${clean.replace("+","")}?text=${encodeURIComponent(message)}`;
}

const ZONE_CONFIG = {
  ROUGE:   {
    label:"Zone Rouge", color:"#ef4444", bg:"#fef2f2", border:"#fca5a5", priority:1,
    icon:"🚨", joursMin:7, joursMax:12,
    risque:"Archivage automatique imminent (J+15)",
    action:"Appel téléphonique OBLIGATOIRE dans la journée",
    causes:["Panne véhicule","Accident","Départ vers la concurrence","Problème personnel","Document expiré"],
    conseil:"Proposer une solution concrète : avance sur solde, aide document, mise en relation garage partenaire.",
    urgence:"CRITIQUE",
  },
  ORANGE:  {
    label:"Zone Orange", color:"#f97316", bg:"#fff7ed", border:"#fed7aa", priority:2,
    icon:"⚠️", joursMin:3, joursMax:6,
    risque:"Glissement possible vers Zone Rouge si pas de contact sous 48h",
    action:"Appel ou SMS groupé — rappeler les avantages actifs",
    causes:["Démotivation passagère","Solde insuffisant","Problème technique mineur","Manque de courses dans la zone"],
    conseil:"Rappeler les bonus en cours. Vérifier le solde et proposer un rechargement si nécessaire.",
    urgence:"MODÉRÉE",
  },
  NOUVEAU: {
    label:"Nouveau", color:"#8b5cf6", bg:"#f5f3ff", border:"#c4b5fd", priority:3,
    icon:"🆕", joursMin:null, joursMax:null,
    risque:"Abandon avant la 1ère course — taux d'activation faible",
    action:"Appel de bienvenue dans les 48h suivant l'inscription",
    causes:["Problème de connexion à l'app","Documents non validés","Ne comprend pas le fonctionnement","Peur de commencer"],
    conseil:"Guider pas à pas : connexion app, première zone recommandée, heure de pointe, premier bonus débloqué.",
    urgence:"IMPORTANT",
  },
  OK:      {
    label:"Actif", color:"#22c55e", bg:"#f0fdf4", border:"#86efac", priority:4,
    icon:"✅", joursMin:0, joursMax:2,
    risque:"Aucun risque immédiat",
    action:"Maintenir la relation — appel de fidélisation mensuel recommandé",
    causes:[],
    conseil:"Informer des nouveaux bonus, recueillir les retours terrain, valoriser les bons chauffeurs.",
    urgence:"FAIBLE",
  },
  INCONNU: {
    label:"Inconnu", color:"#6b7280", bg:"#f9fafb", border:"#d1d5db", priority:5,
    icon:"❓", joursMin:null, joursMax:null,
    risque:"Données manquantes — impossible d'évaluer le risque",
    action:"Vérifier les données dans Yango Admin",
    causes:["Date de dernière course absente","Compte jamais activé","Erreur de synchronisation CSV"],
    conseil:"Mettre à jour les données et reclassifier manuellement.",
    urgence:"À VÉRIFIER",
  },
};

function generateSampleDrivers() {
  const names = ["Moussa Diallo","Fatou Ndiaye","Ibrahima Seck","Aissatou Ba","Mamadou Diop","Rokhaya Fall","Cheikh Mbaye","Ndéye Sarr","Alioune Diagne","Mariama Sy","Oumar Cissé","Bineta Diouf","Lamine Gaye","Sokhna Thiaw","Abdoulaye Niang","Adja Kane","Pape Faye","Khady Mbaye","Seydou Drame","Ramatoulaye Barry"];
  const vehicles = ["Toyota Corolla","Hyundai Elantra","KIA Picanto","Renault Logan","Peugeot 301","Daewoo Matiz","Toyota Camry","Nissan Sentra","Honda Civic","Suzuki Swift"];
  const responsables = ["Ndeye Khady","RAMATA GAYE","ALIOU CISSE","ADAMA MBAYE","COUMBA BA","NDONGO GAYE","MAISSA SALL"];
  const zones = ["ROUGE","ROUGE","ROUGE","ORANGE","ORANGE","NOUVEAU","NOUVEAU","NOUVEAU","OK","OK","OK","OK"];
  const commentaires = ["INJOIGNABLE","","[PANNE] Sortie prévue vendredi","[SOLDE] Recharge en cours","[RAPPEL] Rappeler cet après-midi","","[MALADE] Retour lundi","","Bon chauffeur","[DOCS] Permis expiré","",""];
  return Array.from({length:200},(_,i)=>{
    const zone=zones[i%zones.length];
    const jours=zone==="ROUGE"?7+(i%6):zone==="ORANGE"?3+(i%4):zone==="OK"?(i%2):null;
    const solde=Math.round((Math.random()*1200-600)*100)/100;
    const limite=[-600,-100,100][i%3];
    return {
      id:`driver-${i}`,
      nom:names[i%names.length]+(i>19?` ${i}`:""),
      tel:`+221${7}${String(60000000+i*13).slice(0,8)}`,
      solde,limite,
      derniere_commande:jours?new Date(Date.now()-jours*86400000).toISOString().slice(0,10):"",
      jours_inactif:jours,
      commandes:zone==="NOUVEAU"?0:10+i*3,
      zone,
      responsable:responsables[i%responsables.length],
      commentaire:commentaires[i%commentaires.length],
      vehicule:vehicles[i%vehicles.length],
      plaque:`AA${String(100+i).slice(1)}JF`,
      note:(3.5+Math.random()*1.5).toFixed(1),
      date_ajout:new Date(Date.now()-(30+i)*86400000).toISOString().slice(0,10),
      fin_bloque:limite<0&&solde<=limite,
      ville:["Dakar","Pikine","Guédiawaye","Thiès","Saint-Louis"][i%5],
      _called:false, _callCount:0, _callLog:[],
    };
  });
}

/* ─── Animated number ─── */
function AnimatedNumber({value,color,size=28}){
  const [d,setD]=useState(value);
  const p=useRef(value);
  useEffect(()=>{
    if(p.current===value)return;
    const diff=value-p.current,steps=14;let step=0,start=p.current;
    const id=setInterval(()=>{step++;setD(Math.round(start+diff*(step/steps)));if(step>=steps){clearInterval(id);p.current=value;}},25);
    return()=>clearInterval(id);
  },[value]);
  return <span style={{color,fontSize:size,fontWeight:800,lineHeight:1}}>{d}</span>;
}

/* ─── Ripple btn ─── */
function RippleBtn({onClick,children,style,disabled}){
  const [rps,setRps]=useState([]);
  const h=e=>{
    if(disabled)return;
    const r=e.currentTarget.getBoundingClientRect();
    const id=Date.now();
    setRps(v=>[...v,{id,x:e.clientX-r.left,y:e.clientY-r.top}]);
    setTimeout(()=>setRps(v=>v.filter(x=>x.id!==id)),600);
    onClick&&onClick(e);
  };
  return(
    <button onClick={h} disabled={disabled} style={{position:"relative",overflow:"hidden",cursor:disabled?"not-allowed":"pointer",...style}}>
      {rps.map(r=><span key={r.id} style={{position:"absolute",left:r.x-40,top:r.y-40,width:80,height:80,borderRadius:"50%",background:"rgba(255,255,255,0.35)",pointerEvents:"none",animation:"ripple 0.6s ease-out forwards"}}/>)}
      {children}
    </button>
  );
}

/* ─── AGENT MODAL — pops after clicking "Appeler" ─── */
function AgentModal({driver, onConfirm, onClose, currentAgent}){
  const [agent, setAgent]=useState(currentAgent||"");
  const [custom, setCustom]=useState("");
  const [comment, setComment]=useState(driver.commentaire||"");
  const [outcome, setOutcome]=useState("");
  const inputRef=useRef();

  useEffect(()=>{ setTimeout(()=>inputRef.current?.focus(),100); },[]);

  const finalAgent = agent === "__custom__" ? custom.trim() : agent;
  const canConfirm = finalAgent.trim() !== "";

  const submit = () => {
    if(!canConfirm) return;
    onConfirm({ agent: finalAgent, comment, outcome });
  };

  const outcomes = [
    {code:"[RÉSOLU]", label:"✅ Problème résolu", color:"#22c55e"},
    {code:"[RAPPEL]", label:"📵 Pas répondu", color:"#6b7280"},
    {code:"[PANNE]",  label:"🔧 En panne", color:"#dc2626"},
    {code:"[SOLDE]",  label:"💳 Problème solde", color:"#d97706"},
    {code:"[DOCS]",   label:"📄 Docs expirés", color:"#7c3aed"},
    {code:"[MALADE]", label:"🤒 Indisponible", color:"#0891b2"},
  ];

  return(
    <div style={{position:"fixed",inset:0,background:"rgba(15,23,42,0.55)",zIndex:10000,display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}
      onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:"#fff",borderRadius:20,padding:0,width:460,maxWidth:"95vw",
        boxShadow:"0 25px 80px rgba(0,0,0,0.25)",overflow:"hidden",
        animation:"modalIn 0.25s cubic-bezier(0.34,1.56,0.64,1)"
      }}>
        {/* Header */}
        <div style={{background:"linear-gradient(135deg,#1e3a5f,#1d4ed8)",padding:"18px 24px",color:"#fff"}}>
          <div style={{fontSize:12,opacity:0.7,marginBottom:2,letterSpacing:"0.06em",fontWeight:600}}>APPEL ENREGISTRÉ · {new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</div>
          <div style={{fontWeight:800,fontSize:17}}>{driver.nom}</div>
          <div style={{fontSize:13,opacity:0.75,marginTop:2}}>{driver.tel} · Appel #{driver._callCount+1}</div>
        </div>

        <div style={{padding:"20px 24px",display:"flex",flexDirection:"column",gap:18}}>

          {/* Agent selection */}
          <div>
            <div style={{fontSize:12,fontWeight:700,color:"#374151",letterSpacing:"0.06em",marginBottom:8}}>👤 QUI A PASSÉ CET APPEL ?</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
              {AGENTS.map(a=>(
                <button key={a} onClick={()=>setAgent(a)} style={{
                  padding:"9px 12px",borderRadius:8,border:`2px solid ${agent===a?"#1d4ed8":"#e5e7eb"}`,
                  background:agent===a?"#eff6ff":"#f9fafb",color:agent===a?"#1d4ed8":"#374151",
                  cursor:"pointer",fontSize:13,fontWeight:agent===a?700:500,textAlign:"left",
                  transition:"all 0.15s",
                }}>
                  {agent===a ? "✓ " : ""}{a}
                </button>
              ))}
              <button onClick={()=>setAgent("__custom__")} style={{
                padding:"9px 12px",borderRadius:8,border:`2px dashed ${agent==="__custom__"?"#1d4ed8":"#d1d5db"}`,
                background:agent==="__custom__"?"#eff6ff":"#fff",color:agent==="__custom__"?"#1d4ed8":"#9ca3af",
                cursor:"pointer",fontSize:13,fontWeight:500,textAlign:"left",
              }}>
                ✏️ Autre agent...
              </button>
            </div>
            {agent==="__custom__" && (
              <input ref={inputRef} value={custom} onChange={e=>setCustom(e.target.value)}
                placeholder="Saisir le nom de l'agent..."
                style={{marginTop:8,width:"100%",padding:"10px 12px",border:"2px solid #1d4ed8",borderRadius:8,fontSize:14,boxSizing:"border-box"}}/>
            )}
          </div>

          {/* Outcome */}
          <div>
            <div style={{fontSize:12,fontWeight:700,color:"#374151",letterSpacing:"0.06em",marginBottom:8}}>📋 RÉSULTAT DE L'APPEL</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {outcomes.map(o=>(
                <button key={o.code} onClick={()=>{setOutcome(o.code);setComment(o.code+" ");}} style={{
                  padding:"7px 12px",borderRadius:8,border:`2px solid ${outcome===o.code?o.color:"#e5e7eb"}`,
                  background:outcome===o.code?o.color+"18":"#f9fafb",
                  color:outcome===o.code?o.color:"#374151",
                  cursor:"pointer",fontSize:12,fontWeight:outcome===o.code?700:500,
                  transition:"all 0.15s",
                }}>{o.label}</button>
              ))}
            </div>
          </div>

          {/* Comment */}
          <div>
            <div style={{fontSize:12,fontWeight:700,color:"#374151",letterSpacing:"0.06em",marginBottom:6}}>💬 NOTE RAPIDE (optionnel)</div>
            <textarea value={comment} onChange={e=>setComment(e.target.value)}
              placeholder="Ex: Chauffeur dit qu'il reprend lundi, panne réparée..."
              style={{width:"100%",padding:"10px 12px",border:"1px solid #d1d5db",borderRadius:8,fontSize:13,resize:"vertical",minHeight:56,boxSizing:"border-box"}}/>
          </div>

          {/* Actions */}
          <div style={{display:"flex",gap:8}}>
            <RippleBtn onClick={submit} disabled={!canConfirm} style={{
              flex:1,padding:"12px",background:canConfirm?"#1d4ed8":"#e5e7eb",color:canConfirm?"#fff":"#9ca3af",
              border:"none",borderRadius:10,fontSize:15,fontWeight:800,transition:"background 0.2s",
            }}>
              ✅ Confirmer l'appel
            </RippleBtn>
            <a href={waUrl(driver.tel, WA_TEMPLATES[driver.zone]?.(driver.nom)||WA_TEMPLATES.OK(driver.nom))}
              target="_blank" rel="noreferrer"
              onClick={e=>e.stopPropagation()}
              style={{padding:"12px 14px",background:"#25d366",color:"#fff",border:"none",borderRadius:10,fontSize:20,cursor:"pointer",textDecoration:"none",display:"flex",alignItems:"center"}}
              title="Ouvrir WhatsApp">
              💬
            </a>
            <button onClick={onClose} style={{padding:"12px 16px",background:"#f3f4f6",color:"#6b7280",border:"none",borderRadius:10,fontSize:14,cursor:"pointer",fontWeight:600}}>
              Annuler
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── WhatsApp Modal ─── */
function WhatsAppModal({driver, onClose}){
  const defaultMsg = (WA_TEMPLATES[driver.fin_bloque?"SOLDE":driver.zone]||WA_TEMPLATES.OK)(driver.nom);
  const [msg, setMsg] = useState(defaultMsg);
  const [sent, setSent] = useState(false);

  const templates = [
    {label:"Zone Rouge 🔴", msg: WA_TEMPLATES.ROUGE(driver.nom)},
    {label:"Zone Orange 🟠", msg: WA_TEMPLATES.ORANGE(driver.nom)},
    {label:"Nouveau 🆕",     msg: WA_TEMPLATES.NOUVEAU(driver.nom)},
    {label:"Solde bloqué 💳",msg: WA_TEMPLATES.SOLDE(driver.nom)},
    {label:"Général ✅",     msg: WA_TEMPLATES.OK(driver.nom)},
  ];

  const handleSend = () => {
    window.open(waUrl(driver.tel, msg), "_blank");
    setSent(true);
    setTimeout(()=>{setSent(false);onClose();}, 1500);
  };

  return(
    <div style={{position:"fixed",inset:0,background:"rgba(15,23,42,0.55)",zIndex:10001,display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}
      onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:"#fff",borderRadius:20,width:500,maxWidth:"95vw",maxHeight:"90vh",overflow:"hidden",
        boxShadow:"0 25px 80px rgba(0,0,0,0.25)",animation:"modalIn 0.25s cubic-bezier(0.34,1.56,0.64,1)",
        display:"flex",flexDirection:"column",
      }}>
        {/* Header */}
        <div style={{background:"linear-gradient(135deg,#075e54,#25d366)",padding:"18px 24px",color:"#fff",flexShrink:0}}>
          <div style={{fontSize:12,opacity:0.8,marginBottom:2,letterSpacing:"0.06em",fontWeight:600}}>WHATSAPP · {driver.tel}</div>
          <div style={{fontWeight:800,fontSize:17,display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:22}}>💬</span> {driver.nom}
          </div>
          <div style={{fontSize:12,opacity:0.7,marginTop:2}}>Choisissez un modèle ou rédigez votre message</div>
        </div>

        <div style={{padding:"18px 24px",display:"flex",flexDirection:"column",gap:16,overflowY:"auto"}}>
          {/* Templates */}
          <div>
            <div style={{fontSize:12,fontWeight:700,color:"#374151",letterSpacing:"0.06em",marginBottom:8}}>📋 MODÈLES DE MESSAGE</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {templates.map(t=>(
                <button key={t.label} onClick={()=>setMsg(t.msg)} style={{
                  padding:"6px 12px",borderRadius:8,fontSize:12,fontWeight:600,cursor:"pointer",
                  background: msg===t.msg?"#dcfce7":"#f9fafb",
                  color: msg===t.msg?"#15803d":"#374151",
                  border:`2px solid ${msg===t.msg?"#22c55e":"#e5e7eb"}`,
                  transition:"all 0.15s",
                }}>{t.label}</button>
              ))}
            </div>
          </div>

          {/* Message editor */}
          <div>
            <div style={{fontSize:12,fontWeight:700,color:"#374151",letterSpacing:"0.06em",marginBottom:6}}>✏️ MESSAGE</div>
            <textarea value={msg} onChange={e=>setMsg(e.target.value)}
              style={{width:"100%",padding:"12px",border:"2px solid #e5e7eb",borderRadius:10,fontSize:13,resize:"vertical",minHeight:120,lineHeight:1.6,boxSizing:"border-box",fontFamily:"inherit"}}/>
            <div style={{fontSize:11,color:"#9ca3af",marginTop:4}}>{msg.length} caractères</div>
          </div>

          {/* Preview bubble */}
          <div style={{background:"#dcfce7",borderRadius:"12px 12px 0 12px",padding:"12px 14px",fontSize:13,color:"#111827",lineHeight:1.6,border:"1px solid #bbf7d0",position:"relative"}}>
            <div style={{fontSize:10,color:"#6b7280",marginBottom:4,fontWeight:600}}>APERÇU</div>
            {msg}
            <div style={{fontSize:10,color:"#6b7280",textAlign:"right",marginTop:4}}>
              {new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})} ✓✓
            </div>
          </div>

          {/* Actions */}
          <div style={{display:"flex",gap:8}}>
            <RippleBtn onClick={handleSend} style={{
              flex:1,padding:"13px",borderRadius:10,border:"none",cursor:"pointer",fontSize:15,fontWeight:800,
              background: sent?"#15803d":"#25d366", color:"#fff",
              transition:"background 0.3s",
              display:"flex",alignItems:"center",justifyContent:"center",gap:8,
            }}>
              {sent ? "✅ Ouvert !" : <><span style={{fontSize:18}}>💬</span> Ouvrir WhatsApp</>}
            </RippleBtn>
            <button onClick={onClose} style={{padding:"13px 16px",background:"#f3f4f6",color:"#6b7280",border:"none",borderRadius:10,fontSize:14,cursor:"pointer",fontWeight:600}}>
              Annuler
            </button>
          </div>
          <div style={{fontSize:11,color:"#9ca3af",textAlign:"center"}}>
            WhatsApp s'ouvrira avec ce message pré-rempli. Vous pouvez l'envoyer ou le modifier.
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Call btn in table row ─── */
function CallBtn({driver, onCallClick, compact}){
  const [state,setState]=useState("idle");
  const handle=e=>{
    e.stopPropagation();
    if(state==="ringing")return;
    setState("ringing");
    setTimeout(()=>setState("idle"),600);
    onCallClick(driver.id);
  };
  const bg=state==="ringing"?"#1e40af":"#1d4ed8";
  return(
    <RippleBtn onClick={handle} style={{
      padding:compact?"5px 10px":"8px 14px",borderRadius:8,border:"none",
      background:bg,color:"#fff",fontSize:compact?12:13,fontWeight:700,
      transition:"background 0.2s",
      animation:state==="ringing"?"pulsate 0.6s ease-in-out":"none",
    }}>
      📞 {compact?driver._callCount:`Appeler (${driver._callCount})`}
    </RippleBtn>
  );
}

/* ─── Zone badge ─── */
function ZoneBadge({zone}){
  const c=ZONE_CONFIG[zone]||ZONE_CONFIG.INCONNU;
  return <span style={{padding:"3px 10px",borderRadius:99,fontSize:12,fontWeight:700,background:c.bg,color:c.color,border:`1px solid ${c.border}`}}>{c.label}</span>;
}

/* ─── Solde bar ─── */
function SoldeBar({solde,limite}){
  if(limite>=0)return <span style={{fontSize:13,color:solde>=0?"#22c55e":"#ef4444",fontWeight:700}}>{solde.toFixed(0)} XOF</span>;
  const pct=Math.min(100,Math.max(0,((solde-limite)/(-limite))*100));
  const col=pct<20?"#ef4444":pct<50?"#f97316":"#22c55e";
  return(
    <div style={{display:"flex",flexDirection:"column",gap:3}}>
      <span style={{fontSize:12,fontWeight:700,color:"#374151"}}>{solde.toFixed(0)} / {limite} XOF</span>
      <div style={{height:6,background:"#f3f4f6",borderRadius:99,overflow:"hidden",width:80}}>
        <div style={{height:"100%",width:`${pct}%`,background:col,borderRadius:99,transition:"width 0.4s"}}/>
      </div>
    </div>
  );
}

/* ─── Driver row ─── */
function DriverRow({driver, onComment, onCallClick, onWaClick}){
  const [expanded,setExpanded]=useState(false);
  const [editComment,setEditComment]=useState(false);
  const [localComment,setLocalComment]=useState(driver.commentaire||"");
  const [flash,setFlash]=useState(false);
  const prevCount=useRef(driver._callCount);

  useEffect(()=>{
    if(driver._callCount>prevCount.current){setFlash(true);setTimeout(()=>setFlash(false),700);prevCount.current=driver._callCount;}
  },[driver._callCount]);

  const saveComment=e=>{e.stopPropagation();onComment(driver.id,localComment);setEditComment(false);};

  return(
    <>
      <tr onClick={()=>setExpanded(v=>!v)} style={{
        cursor:"pointer",borderBottom:"1px solid #f3f4f6",
        background:flash?"#dbeafe":driver._called?"#f0fdf4":driver.fin_bloque?"#fff0f0":"#fff",
        transition:"background 0.5s",
      }}>
        <td style={{padding:"10px 12px",width:38,textAlign:"center"}}>
          <div style={{
            width:26,height:26,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
            background:driver._callCount>0?"#1d4ed8":"#f3f4f6",
            color:driver._callCount>0?"#fff":"#9ca3af",
            fontSize:12,fontWeight:800,
            transform:flash?"scale(1.4)":"scale(1)",
            transition:"transform 0.2s",
            boxShadow:driver._callCount>0?"0 0 0 3px rgba(29,78,216,0.18)":"none",
          }}>{driver._callCount}</div>
        </td>
        <td style={{padding:"10px 12px"}}>
          <div style={{fontWeight:700,fontSize:14,color:"#111827"}}>{driver.nom}</div>
          <div style={{fontSize:12,color:"#6b7280"}}>{driver.tel}</div>
        </td>
        <td style={{padding:"10px 12px"}}><ZoneBadge zone={driver.zone}/></td>
        <td style={{padding:"10px 12px",fontSize:13,fontWeight:700,color:driver.jours_inactif>=7?"#ef4444":driver.jours_inactif>=3?"#f97316":"#374151"}}>
          {driver.jours_inactif!=null?`${driver.jours_inactif}j`:"—"}
        </td>
        <td style={{padding:"10px 12px"}}><SoldeBar solde={driver.solde} limite={driver.limite}/></td>
        <td style={{padding:"10px 12px",fontSize:13,maxWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
          color:driver.commentaire?.startsWith("[")?"#1d4ed8":"#6b7280",
          fontStyle:driver.commentaire?.startsWith("[")?"normal":"italic"}}>
          {driver.commentaire||<span style={{color:"#d1d5db"}}>—</span>}
        </td>
        <td style={{padding:"10px 12px",fontSize:12,color:"#6b7280"}}>{driver.responsable||"—"}</td>
        <td style={{padding:"10px 12px"}} onClick={e=>e.stopPropagation()}>
          <div style={{display:"flex",gap:4}}>
            <CallBtn driver={driver} onCallClick={onCallClick} compact/>
            <button onClick={e=>{e.stopPropagation();onWaClick(driver.id);}} style={{
              padding:"5px 8px",borderRadius:8,border:"none",background:"#25d366",color:"#fff",
              fontSize:14,cursor:"pointer",fontWeight:700,lineHeight:1,
            }} title="WhatsApp">💬</button>
          </div>
        </td>
        <td style={{padding:"10px 12px"}}>
          {driver.fin_bloque&&<span style={{fontSize:11,background:"#fee2e2",color:"#b91c1c",borderRadius:99,padding:"2px 7px",fontWeight:700}}>💳</span>}
          {driver._called&&<span style={{fontSize:11,background:"#dcfce7",color:"#15803d",borderRadius:99,padding:"2px 7px",fontWeight:700,marginLeft:3}}>✅</span>}
        </td>
      </tr>
      {expanded&&(
        <tr style={{background:"#f9fafb",borderBottom:"2px solid #e5e7eb"}}>
          <td colSpan={9} style={{padding:"16px 24px"}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:20}}>
              {/* Info + historique */}
              <div>
                <div style={{fontSize:11,color:"#9ca3af",fontWeight:700,marginBottom:6,letterSpacing:"0.08em"}}>INFOS CHAUFFEUR</div>
                <div style={{fontWeight:700,marginBottom:4}}>{driver.vehicule||"—"} <span style={{color:"#6b7280",fontWeight:400}}>· {driver.plaque||"—"}</span></div>
                {[["Ville",driver.ville||"—"],["Note",`⭐ ${driver.note||"—"}`],["Courses",driver.commandes],["Dernière course",driver.derniere_commande||"Jamais"]].map(([l,v])=>(
                  <div key={l} style={{fontSize:12,color:"#6b7280",marginTop:3}}><span style={{color:"#374151",fontWeight:600}}>{l} :</span> {v}</div>
                ))}
                {driver._callLog.length>0&&(
                  <div style={{marginTop:12}}>
                    <div style={{fontSize:11,color:"#9ca3af",fontWeight:700,marginBottom:6,letterSpacing:"0.08em"}}>HISTORIQUE DES APPELS</div>
                    <div style={{display:"flex",flexDirection:"column",gap:4,maxHeight:130,overflowY:"auto"}}>
                      {[...driver._callLog].reverse().map((entry,i)=>(
                        <div key={i} style={{
                          background:"#fff",border:"1px solid #e5e7eb",borderRadius:8,
                          padding:"7px 10px",fontSize:12,
                          borderLeft:`3px solid ${entry.outcome?"#1d4ed8":"#d1d5db"}`,
                        }}>
                          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                            <span style={{fontWeight:700,color: entry.via==="wa"?"#25d366":"#1d4ed8"}}>
                              {entry.via==="wa"?"💬 WhatsApp #":"📞 Appel #"}{driver._callLog.length-i}
                            </span>
                            <span style={{color:"#9ca3af",fontSize:11}}>{entry.time}</span>
                          </div>
                          <div style={{display:"flex",justifyContent:"space-between",marginTop:3,alignItems:"center"}}>
                            <span style={{color:"#374151",fontWeight:600,fontSize:12}}>👤 {entry.agent}</span>
                            {entry.outcome&&<span style={{fontSize:11,color:"#1d4ed8",fontFamily:"monospace",fontWeight:700}}>{entry.outcome}</span>}
                          </div>
                          {entry.comment&&entry.comment!==entry.outcome+" "&&(
                            <div style={{color:"#6b7280",fontSize:11,marginTop:2,fontStyle:"italic"}}>{entry.comment}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {/* Commentaire */}
              <div>
                <div style={{fontSize:11,color:"#9ca3af",fontWeight:700,marginBottom:6,letterSpacing:"0.08em"}}>COMMENTAIRE</div>
                {editComment?(
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                      {CODES_COMMENTAIRE.map(code=>(
                        <button key={code} onClick={e=>{e.stopPropagation();setLocalComment(code+" ");}}
                          style={{fontSize:11,padding:"3px 8px",background:"#eff6ff",color:"#1d4ed8",border:"1px solid #bfdbfe",borderRadius:6,cursor:"pointer",fontWeight:700}}>{code}</button>
                      ))}
                    </div>
                    <textarea value={localComment} onChange={e=>setLocalComment(e.target.value)} onClick={e=>e.stopPropagation()}
                      style={{width:"100%",padding:8,border:"1px solid #d1d5db",borderRadius:8,fontSize:13,resize:"vertical",minHeight:60}}/>
                    <div style={{display:"flex",gap:6}}>
                      <button onClick={saveComment} style={{padding:"5px 14px",background:"#1d4ed8",color:"#fff",border:"none",borderRadius:6,cursor:"pointer",fontSize:13,fontWeight:700}}>Sauvegarder</button>
                      <button onClick={e=>{e.stopPropagation();setEditComment(false);}} style={{padding:"5px 14px",background:"#f3f4f6",color:"#374151",border:"none",borderRadius:6,cursor:"pointer",fontSize:13}}>Annuler</button>
                    </div>
                  </div>
                ):(
                  <div onClick={e=>{e.stopPropagation();setEditComment(true);}}
                    style={{padding:"10px 12px",background:"#fff",border:"1px dashed #d1d5db",borderRadius:8,cursor:"text",fontSize:13,color:localComment?"#111827":"#9ca3af",minHeight:48}}>
                    {localComment||"Cliquer pour ajouter..."}
                  </div>
                )}
              </div>
              {/* Actions */}
              <div>
                <div style={{fontSize:11,color:"#9ca3af",fontWeight:700,marginBottom:8,letterSpacing:"0.08em"}}>ACTIONS</div>
                <RippleBtn onClick={e=>{e.stopPropagation();onCallClick(driver.id);}} style={{
                  width:"100%",padding:"10px",background:"#1d4ed8",color:"#fff",border:"none",borderRadius:8,fontSize:14,fontWeight:700,
                }}>📞 Passer un appel</RippleBtn>
                <RippleBtn onClick={e=>{e.stopPropagation();onWaClick(driver.id);}} style={{
                  marginTop:8,width:"100%",padding:"10px",background:"#25d366",color:"#fff",border:"none",borderRadius:8,fontSize:14,fontWeight:700,
                  display:"flex",alignItems:"center",justifyContent:"center",gap:6,
                }}>
                  <span style={{fontSize:18}}>💬</span> WhatsApp
                </RippleBtn>
                <a href={`sms:${driver.tel}`} onClick={e=>e.stopPropagation()} style={{
                  marginTop:8,display:"flex",alignItems:"center",justifyContent:"center",gap:6,
                  padding:"10px",background:"#f0fdf4",color:"#15803d",border:"1px solid #86efac",
                  borderRadius:8,textDecoration:"none",fontSize:14,fontWeight:700,
                }}>💬 SMS classique</a>
                <div style={{marginTop:8,padding:"8px 10px",background:"#fff",border:"1px solid #e5e7eb",borderRadius:8,fontSize:12,color:"#374151"}}>
                  {driver._callCount===0
                    ?<span style={{color:"#9ca3af"}}>Aucun appel aujourd'hui</span>
                    :<><strong style={{color:"#1d4ed8"}}>{driver._callCount}</strong> appel{driver._callCount>1?"s":""} · dernier par <strong>{driver._callLog[driver._callLog.length-1]?.agent||"—"}</strong></>
                  }
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/* ─── Toast ─── */
function Toast({events}){
  return(
    <div style={{position:"fixed",bottom:20,right:20,zIndex:9999,display:"flex",flexDirection:"column",gap:8,pointerEvents:"none"}}>
      {events.map(ev=>(
        <div key={ev.id} style={{background:"#1e3a5f",color:"#fff",borderRadius:12,padding:"12px 18px",fontSize:13,fontWeight:700,boxShadow:"0 4px 24px rgba(0,0,0,0.25)",animation:"slideIn 0.3s cubic-bezier(0.34,1.56,0.64,1)",display:"flex",alignItems:"center",gap:10}}>
          <span style={{fontSize:22}}>📞</span>
          <div>
            <div style={{fontWeight:800}}>{ev.driverNom}</div>
            <div style={{fontSize:11,opacity:0.75,marginTop:1}}>Appel #{ev.count} · <strong>{ev.agent}</strong> · {ev.time}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════ MAIN ══════════════════════════════════════════ */
export default function App(){
  const [drivers,setDrivers]=useState(()=>generateSampleDrivers());
  const [importHistory,setImportHistory]=useState([]); // [{date, filename, count, stats}]
  const [storageReady,setStorageReady]=useState(false);
  const [modal,setModal]=useState(null);
  const [waModal,setWaModal]=useState(null);
  const [currentAgent,setCurrentAgent]=useState("");
  const [search,setSearch]=useState("");
  const [zoneFilter,setZoneFilter]=useState("ALL");
  const [responsableFilter,setResponsableFilter]=useState("ALL");
  const [showBloques,setShowBloques]=useState(false);
  const [inactifMin,setInactifMin]=useState("");
  const [inactifMax,setInactifMax]=useState("");
  const [inactifPreset,setInactifPreset]=useState("");
  const [nonAppeles,setNonAppeles]=useState(false);
  const [sortBy,setSortBy]=useState("zone");
  const [page,setPage]=useState(1);
  const [activeTab,setActiveTab]=useState("pilotage");
  const [toasts,setToasts]=useState([]);
  const [totalCalls,setTotalCalls]=useState(0);
  const driversRef=useRef(drivers);
  driversRef.current=drivers;
  const PER_PAGE=30;

  // ── LOAD from storage on mount ──
  useEffect(()=>{
    (async()=>{
      try{
        const saved=JSON.parse(localStorage.getItem("flotte_drivers") || "null");
        if(saved&&saved){
          const data=JSON.parse(saved);
          if(data&&data.length>0)setDrivers(data);
        }
      }catch(e){}
      try{
        const hist=JSON.parse(localStorage.getItem("flotte_history") || "null");
        if(hist&&hist)setImportHistory(JSON.parse(hist));
      }catch(e){}
      try{
        const ag=JSON.parse(localStorage.getItem("flotte_agent") || "null");
        if(ag&&ag)setCurrentAgent(ag);
      }catch(e){}
      try{
        const tc=JSON.parse(localStorage.getItem("flotte_totalcalls") || "null");
        if(tc&&tc)setTotalCalls(parseInt(tc)||0);
      }catch(e){}
      setStorageReady(true);
    })();
  },[]);

  // ── SAVE drivers whenever they change (debounced) ──
  const saveTimer=useRef(null);
  useEffect(()=>{
    if(!storageReady)return;
    clearTimeout(saveTimer.current);
    saveTimer.current=setTimeout(async()=>{
      try{ localStorage.setItem("flotte_drivers", JSON.stringify(drivers)); }catch(e){}
    },800);
  },[drivers,storageReady]);

  // ── SAVE agent ──
  useEffect(()=>{
    if(!storageReady||!currentAgent)return;
    (async()=>{ try{ localStorage.setItem("flotte_agent", currentAgent); }catch(e){} })();
  },[currentAgent,storageReady]);

  // ── SAVE totalCalls ──
  useEffect(()=>{
    if(!storageReady)return;
    (async()=>{ try{ localStorage.setItem("flotte_totalcalls", String(totalCalls)); }catch(e){} })();
  },[totalCalls,storageReady]);

  const stats=useMemo(()=>({
    total:drivers.length,
    rouge:drivers.filter(d=>d.zone==="ROUGE").length,
    orange:drivers.filter(d=>d.zone==="ORANGE").length,
    nouveau:drivers.filter(d=>d.zone==="NOUVEAU").length,
    ok:drivers.filter(d=>d.zone==="OK").length,
    fin_bloque:drivers.filter(d=>d.fin_bloque).length,
    appeles:drivers.filter(d=>d._called).length,
    rougeApp:drivers.filter(d=>d.zone==="ROUGE"&&d._called).length,
    orangeApp:drivers.filter(d=>d.zone==="ORANGE"&&d._called).length,
    nouveauApp:drivers.filter(d=>d.zone==="NOUVEAU"&&d._called).length,
  }),[drivers]);

  const responsables=useMemo(()=>[...new Set(drivers.map(d=>d.responsable).filter(Boolean))].sort(),[drivers]);

  const filtered=useMemo(()=>{
    let d=drivers;
    if(search){const q=search.toLowerCase();d=d.filter(dr=>dr.nom.toLowerCase().includes(q)||dr.tel.includes(q)||(dr.plaque||"").toLowerCase().includes(q));}
    if(zoneFilter!=="ALL")d=d.filter(dr=>dr.zone===zoneFilter);
    if(responsableFilter!=="ALL")d=d.filter(dr=>dr.responsable===responsableFilter);
    if(showBloques)d=d.filter(dr=>dr.fin_bloque);
    if(nonAppeles)d=d.filter(dr=>!dr._called);
    const min=inactifMin!==""?parseInt(inactifMin):null;
    const max=inactifMax!==""?parseInt(inactifMax):null;
    if(min!==null)d=d.filter(dr=>dr.jours_inactif!=null&&dr.jours_inactif>=min);
    if(max!==null)d=d.filter(dr=>dr.jours_inactif!=null&&dr.jours_inactif<=max);
    return[...d].sort((a,b)=>{
      if(sortBy==="zone")return(ZONE_CONFIG[a.zone]?.priority||9)-(ZONE_CONFIG[b.zone]?.priority||9);
      if(sortBy==="jours")return(b.jours_inactif||0)-(a.jours_inactif||0);
      if(sortBy==="solde")return a.solde-b.solde;
      if(sortBy==="calls")return b._callCount-a._callCount;
      return a.nom.localeCompare(b.nom);
    });
  },[drivers,search,zoneFilter,responsableFilter,showBloques,nonAppeles,inactifMin,inactifMax,sortBy]);

  const paginated=useMemo(()=>filtered.slice((page-1)*PER_PAGE,page*PER_PAGE),[filtered,page]);
  const totalPages=Math.ceil(filtered.length/PER_PAGE);

  /* Open modal instead of directly logging call */
  const handleCallClick=useCallback((driverId)=>{
    setModal({driverId});
  },[]);

  /* Confirm call from modal */
  const handleConfirm=useCallback(({agent,comment,outcome})=>{
    if(!modal)return;
    const{driverId}=modal;
    const driver=driversRef.current.find(d=>d.id===driverId);
    if(!driver)return;
    const now=new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
    const newCount=driver._callCount+1;
    const entry={agent,time:now,comment,outcome};

    setCurrentAgent(agent); // remember for next call
    setTotalCalls(c=>c+1);
    setDrivers(ds=>ds.map(d=>d.id===driverId
      ?{...d,_called:true,_callCount:newCount,_callLog:[...d._callLog,entry],commentaire:comment||d.commentaire}
      :d
    ));

    const ev={id:Date.now()+Math.random(),driverNom:driver.nom,count:newCount,agent,time:now};
    setToasts(t=>[...t,ev]);
    setTimeout(()=>setToasts(t=>t.filter(e=>e.id!==ev.id)),4000);
    setModal(null);
  },[modal]);

  const handleWaClick=useCallback((driverId)=>{
    setWaModal({driverId});
  },[]);

  const onComment=useCallback((id,comment)=>{
    setDrivers(ds=>ds.map(d=>d.id===id?{...d,commentaire:comment}:d));
  },[]);

  const handleFileUpload=e=>{
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=async evt=>{
      const text=evt.target.result;
      const lines=text.split(/\r?\n/).filter(Boolean);
      const sep=lines[0].includes(";")?";":","
      const headers=lines[0].split(sep).map(h=>h.trim().replace(/^\uFEFF/,""));
      const today=new Date();
      const parsed=lines.slice(1).map((line,i)=>{
        const vals=line.split(sep);
        const row={};
        headers.forEach((h,idx)=>row[h]=(vals[idx]||"").replace(/^"|"$/g,"").trim());
        const solde=parseFloat((row["Solde"]||"0").replace(",","."))||0;
        const limite=parseFloat((row["Limite"]||"0").replace(",","."))||0;
        const lastOrderStr=row["Date de la dernière commande"]||"";
        let jours=null;
        if(lastOrderStr){const d=new Date(lastOrderStr);if(!isNaN(d))jours=Math.floor((today-d)/86400000);}
        const commandes=parseInt(row["Commandes terminées"])||0;
        const zone=commandes===0?"NOUVEAU":!jours?"INCONNU":jours>=7?"ROUGE":jours>=3?"ORANGE":"OK";
        return{
          id:row["Lead ID"]||`r${i}`,nom:row["Nom complet"]||"—",tel:row["Numéro de téléphone"]||"",
          solde,limite,derniere_commande:lastOrderStr,jours_inactif:jours,commandes,zone,
          responsable:row["Employé responsable"]||"",commentaire:row["Commentaire"]||"",
          vehicule:row["Véhicule"]||"",plaque:row["Numéro de la plaque d'immatriculation du véhicule"]||"",
          note:row["Note"]||"",date_ajout:row["Date d'ajout"]||"",
          fin_bloque:limite<0&&solde<=limite,ville:row["Ville"]||"",
          _called:false,_callCount:0,_callLog:[],
        };
      }).filter(r=>r.nom!=="—"||r.tel);

      // ── Merge: preserve existing call logs & comments by driver ID ──
      const prev=driversRef.current;
      const prevMap=Object.fromEntries(prev.map(d=>[d.id,d]));
      const merged=parsed.map(d=>{
        const old=prevMap[d.id];
        if(old){
          return{
            ...d,
            _called:old._called,
            _callCount:old._callCount,
            _callLog:old._callLog,
            commentaire:old.commentaire||d.commentaire, // keep agent's comment
          };
        }
        return d;
      });

      // ── Stats snapshot ──
      const snap={
        date:new Date().toLocaleString("fr-FR"),
        filename:file.name,
        count:merged.length,
        rouge:merged.filter(d=>d.zone==="ROUGE").length,
        orange:merged.filter(d=>d.zone==="ORANGE").length,
        nouveau:merged.filter(d=>d.zone==="NOUVEAU").length,
        ok:merged.filter(d=>d.zone==="OK").length,
        fin_bloque:merged.filter(d=>d.fin_bloque).length,
      };

      // ── Save history (keep last 20) ──
      const newHist=[snap,...importHistory].slice(0,20);
      setImportHistory(newHist);
      try{ localStorage.setItem("flotte_history", JSON.stringify(newHist)); }catch(e){}

      setDrivers(merged);
      setPage(1);
      // Reset daily call counter on new import
      setTotalCalls(0);
    };
    reader.readAsText(file,"utf-8");
  };

  const modalDriver = modal ? driversRef.current.find(d=>d.id===modal.driverId) : null;
  const waDriver = waModal ? driversRef.current.find(d=>d.id===waModal.driverId) : null;

  return(
    <div style={{fontFamily:"'DM Sans',system-ui,sans-serif",background:"#f8fafc",minHeight:"100vh"}}>

      {/* ── AGENT MODAL ── */}
      {modal&&modalDriver&&(
        <AgentModal
          driver={modalDriver}
          currentAgent={currentAgent}
          onConfirm={handleConfirm}
          onClose={()=>setModal(null)}
        />
      )}

      {/* ── WHATSAPP MODAL ── */}
      {waModal&&waDriver&&(
        <WhatsAppModal driver={waDriver} onClose={()=>setWaModal(null)}/>
      )}

      {/* HEADER */}
      <div style={{background:"linear-gradient(135deg,#1e3a5f 0%,#1d4ed8 100%)",color:"#fff",padding:"0 24px"}}>
        <div style={{maxWidth:1400,margin:"0 auto"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 0",flexWrap:"wrap",gap:10}}>
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:42,height:42,background:"rgba(255,255,255,0.18)",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22}}>🚖</div>
              <div>
                <div style={{fontWeight:800,fontSize:18}}>Cellule de Relance & Suivi Flotte</div>
                <div style={{fontSize:12,opacity:0.6}}>Yango · {new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}</div>
              </div>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
              {/* Current agent badge */}
              {currentAgent&&(
                <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 14px",background:"rgba(255,255,255,0.15)",borderRadius:10,border:"1px solid rgba(255,255,255,0.3)"}}>
                  <span style={{fontSize:16}}>👤</span>
                  <div>
                    <div style={{fontSize:11,opacity:0.65,lineHeight:1}}>Agent actif</div>
                    <div style={{fontWeight:800,fontSize:14}}>{currentAgent}</div>
                  </div>
                  <button onClick={()=>setCurrentAgent("")} style={{marginLeft:4,background:"none",border:"none",color:"rgba(255,255,255,0.5)",cursor:"pointer",fontSize:14}}>✕</button>
                </div>
              )}
              {/* Live call counter */}
              <div style={{
                display:"flex",alignItems:"center",gap:10,
                padding:"10px 16px",background:"rgba(255,255,255,0.12)",borderRadius:12,
                border:"1px solid rgba(255,255,255,0.22)",position:"relative",
                boxShadow:totalCalls>0?"0 0 0 3px rgba(34,197,94,0.35)":"none",
                transition:"box-shadow 0.3s",
              }}>
                <span style={{fontSize:22}}>📞</span>
                <div>
                  <div style={{display:"flex",alignItems:"baseline",gap:5}}>
                    <AnimatedNumber value={totalCalls} color="#fff" size={24}/>
                    <span style={{fontSize:12,color:"rgba(255,255,255,0.6)"}}>appels</span>
                  </div>
                  <div style={{fontSize:11,color:"rgba(255,255,255,0.5)",marginTop:1}}>
                    <AnimatedNumber value={stats.appeles} color="rgba(255,255,255,0.7)" size={11}/> contacté{stats.appeles>1?"s":""}
                  </div>
                </div>
                {totalCalls>0&&<span style={{position:"absolute",top:-5,right:-5,width:18,height:18,borderRadius:"50%",background:"#22c55e",color:"#fff",fontSize:10,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 0 0 3px rgba(34,197,94,0.3)",animation:"pop 0.3s ease-out"}}>{stats.appeles}</span>}
              </div>
              <label style={{display:"flex",alignItems:"center",gap:6,padding:"10px 14px",background:"rgba(255,255,255,0.12)",borderRadius:10,cursor:"pointer",fontSize:13,fontWeight:600,border:"1px solid rgba(255,255,255,0.28)"}}>
                📂 Importer CSV
                <input type="file" accept=".csv" onChange={handleFileUpload} style={{display:"none"}}/>
              </label>
            </div>
          </div>
          <div style={{display:"flex",gap:2}}>
            {[["pilotage","📊 Pilotage"],["liste","📋 Chauffeurs"],["kpi","📈 KPI du Soir"],["historique","🗂 Historique"]].map(([tab,label])=>(
              <button key={tab} onClick={()=>setActiveTab(tab)} style={{padding:"10px 18px",background:activeTab===tab?"rgba(255,255,255,0.18)":"transparent",border:"none",borderBottom:activeTab===tab?"3px solid #fff":"3px solid transparent",color:"#fff",cursor:"pointer",fontSize:14,fontWeight:activeTab===tab?700:400,borderRadius:"8px 8px 0 0"}}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{maxWidth:1400,margin:"0 auto",padding:"24px"}}>

        {/* ─── PILOTAGE ─── */}
        {activeTab==="pilotage"&&(
          <div style={{display:"flex",flexDirection:"column",gap:20}}>
            {totalCalls>0&&(
              <div style={{background:"linear-gradient(90deg,#1e3a5f,#1d4ed8)",borderRadius:12,padding:"14px 22px",display:"flex",alignItems:"center",gap:20,color:"#fff",flexWrap:"wrap"}}>
                <span style={{fontSize:26}}>📞</span>
                <div>
                  <div style={{fontWeight:800,fontSize:16}}>{totalCalls} appel{totalCalls>1?"s":""} passé{totalCalls>1?"s":""} aujourd'hui</div>
                  <div style={{fontSize:13,opacity:0.7}}>{stats.appeles} chauffeur{stats.appeles>1?"s":""} contacté{stats.appeles>1?"s":""}</div>
                </div>
                <div style={{marginLeft:"auto",display:"flex",gap:16}}>
                  {[["🔴",stats.rougeApp,stats.rouge],["🟠",stats.orangeApp,stats.orange],["🆕",stats.nouveauApp,stats.nouveau]].map(([em,called,total],i)=>(
                    <div key={i} style={{textAlign:"center"}}>
                      <div style={{fontSize:20,fontWeight:800}}>{called}/{total}</div>
                      <div style={{fontSize:11,opacity:0.6}}>{em}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:12}}>
              {[
                {label:"Total Flotte",v:stats.total,c:"#1d4ed8",icon:"🚖"},
                {label:"🔴 Zone Rouge",v:stats.rouge,c:"#ef4444",icon:"🚨"},
                {label:"🟠 Zone Orange",v:stats.orange,c:"#f97316",icon:"⚠️"},
                {label:"🆕 Nouveaux",v:stats.nouveau,c:"#8b5cf6",icon:"🎯"},
                {label:"✅ Actifs",v:stats.ok,c:"#22c55e",icon:"✅"},
                {label:"💳 Bloqués",v:stats.fin_bloque,c:"#dc2626",icon:"💳"},
                {label:"📞 Appels passés",v:totalCalls,c:"#1d4ed8",icon:"📞"},
                {label:"Contactés",v:stats.appeles,c:"#0891b2",icon:"☑️"},
              ].map(({label,v,c,icon})=>(
                <div key={label} style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,padding:"14px 16px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <span style={{fontSize:12,color:"#6b7280",fontWeight:500}}>{label}</span>
                    <span style={{fontSize:17}}>{icon}</span>
                  </div>
                  <AnimatedNumber value={v} color={c}/>
                </div>
              ))}
            </div>

            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:16}}>
              {[
                {zone:"ROUGE",called:stats.rougeApp,total:stats.rouge},
                {zone:"ORANGE",called:stats.orangeApp,total:stats.orange},
                {zone:"NOUVEAU",called:stats.nouveauApp,total:stats.nouveau},
                {zone:"OK",called:0,total:stats.ok},
              ].map(({zone,called,total})=>{
                const cfg=ZONE_CONFIG[zone];
                const pct=total>0?Math.round((called/total)*100):0;
                return(
                  <div key={zone} style={{background:cfg.bg,border:`2px solid ${cfg.border}`,borderRadius:14,padding:18,display:"flex",flexDirection:"column",gap:10}}>
                    {/* Header */}
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        <span style={{fontSize:26}}>{cfg.icon}</span>
                        <div>
                          <div style={{fontWeight:800,color:cfg.color,fontSize:16}}>{cfg.label}</div>
                          {cfg.joursMin!==null&&<div style={{fontSize:12,color:"#6b7280"}}>{cfg.joursMin}–{cfg.joursMax} jours d'inactivité</div>}
                        </div>
                      </div>
                      <div style={{textAlign:"right"}}>
                        <AnimatedNumber value={total} color={cfg.color} size={28}/>
                        {zone!=="OK"&&<div style={{fontSize:11,color:"#6b7280",marginTop:1}}><strong style={{color:cfg.color}}>{called}</strong> appelés</div>}
                      </div>
                    </div>

                    {/* Urgency badge */}
                    <span style={{alignSelf:"flex-start",fontSize:11,fontWeight:800,padding:"3px 10px",borderRadius:99,
                      background:cfg.urgence==="CRITIQUE"?"#fee2e2":cfg.urgence==="MODÉRÉE"?"#fff7ed":cfg.urgence==="IMPORTANT"?"#f5f3ff":cfg.urgence==="FAIBLE"?"#f0fdf4":"#f9fafb",
                      color:cfg.urgence==="CRITIQUE"?"#b91c1c":cfg.urgence==="MODÉRÉE"?"#c2410c":cfg.urgence==="IMPORTANT"?"#6d28d9":cfg.urgence==="FAIBLE"?"#15803d":"#6b7280",
                      border:`1px solid ${cfg.border}`,
                    }}>Urgence : {cfg.urgence}</span>

                    {/* Risque */}
                    <div style={{background:"rgba(0,0,0,0.04)",borderRadius:8,padding:"8px 10px"}}>
                      <div style={{fontSize:11,fontWeight:700,color:"#374151",marginBottom:2}}>⚡ RISQUE</div>
                      <div style={{fontSize:12,color:"#374151"}}>{cfg.risque}</div>
                    </div>

                    {/* Action */}
                    <div style={{background:cfg.color+"18",borderRadius:8,padding:"8px 10px",border:`1px solid ${cfg.border}`}}>
                      <div style={{fontSize:11,fontWeight:700,color:cfg.color,marginBottom:2}}>✅ ACTION REQUISE</div>
                      <div style={{fontSize:12,color:"#374151",fontWeight:600}}>{cfg.action}</div>
                    </div>

                    {/* Causes */}
                    {cfg.causes.length>0&&(
                      <div>
                        <div style={{fontSize:11,fontWeight:700,color:"#374151",marginBottom:4}}>🔍 CAUSES FRÉQUENTES</div>
                        <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                          {cfg.causes.map(c=>(
                            <span key={c} style={{fontSize:11,padding:"2px 8px",background:"#fff",border:`1px solid ${cfg.border}`,borderRadius:99,color:"#374151"}}>{c}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Conseil */}
                    <div style={{fontSize:12,color:"#059669",background:"#f0fdf4",borderRadius:8,padding:"8px 10px",fontStyle:"italic",borderLeft:"3px solid #22c55e"}}>
                      💡 {cfg.conseil}
                    </div>

                    {/* Progress + CTA */}
                    {zone!=="OK"?(
                      <>
                        <div style={{height:8,background:"rgba(0,0,0,0.08)",borderRadius:99,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${pct}%`,background:cfg.color,borderRadius:99,transition:"width 0.6s ease"}}/>
                        </div>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                          <span style={{fontSize:12,color:"#6b7280"}}>{pct}% traités aujourd'hui</span>
                          <RippleBtn onClick={()=>{setZoneFilter(zone);setActiveTab("liste");}} style={{padding:"7px 14px",background:cfg.color,color:"#fff",border:"none",borderRadius:8,fontSize:13,fontWeight:700}}>
                            Filtrer →
                          </RippleBtn>
                        </div>
                      </>
                    ):(
                      <RippleBtn onClick={()=>{setZoneFilter(zone);setActiveTab("liste");}} style={{padding:"9px 14px",background:cfg.color,color:"#fff",border:"none",borderRadius:8,fontSize:13,fontWeight:700,width:"100%"}}>
                        Voir les {total} chauffeurs actifs →
                      </RippleBtn>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,padding:20}}>
              <div style={{fontWeight:700,fontSize:15,marginBottom:12}}>📝 Codes commentaires</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:8}}>
                {[["[PANNE]","Véhicule au garage","#dc2626"],["[SOLDE]","Manque de crédit","#d97706"],["[DOCS]","Document expiré","#7c3aed"],["[MALADE]","Indisponible","#0891b2"],["[RAPPEL]","N'a pas décroché","#374151"],["[RÉSOLU]","Problème résolu","#15803d"]].map(([code,desc,color])=>(
                  <div key={code} style={{padding:"10px 12px",background:"#f9fafb",borderRadius:8,border:"1px solid #e5e7eb"}}>
                    <div style={{fontWeight:700,fontSize:13,color,fontFamily:"monospace"}}>{code}</div>
                    <div style={{fontSize:12,color:"#6b7280"}}>{desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ─── LISTE ─── */}
        {activeTab==="liste"&&(
          <div style={{display:"flex",flexDirection:"column",gap:14}}>

            {/* ── ZONE LEGEND EXPLAINER ── */}
            <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:14,overflow:"hidden"}}>
              <div style={{padding:"12px 18px",background:"#f9fafb",borderBottom:"1px solid #e5e7eb",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontWeight:700,fontSize:14,color:"#111827"}}>📖 Guide des Zones — Comprendre la Passivité</span>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))"}}>
                {Object.entries(ZONE_CONFIG).map(([key,cfg])=>(
                  <div key={key} style={{padding:"14px 16px",borderRight:"1px solid #f3f4f6",borderBottom:"1px solid #f3f4f6"}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                      <span style={{fontSize:20}}>{cfg.icon}</span>
                      <div>
                        <div style={{fontWeight:800,color:cfg.color,fontSize:14}}>{cfg.label}</div>
                        {cfg.joursMin!==null&&<div style={{fontSize:11,color:"#6b7280"}}>{cfg.joursMin}–{cfg.joursMax} jours d'arrêt</div>}
                      </div>
                      <span style={{marginLeft:"auto",fontSize:10,fontWeight:800,padding:"2px 8px",borderRadius:99,
                        background: cfg.urgence==="CRITIQUE"?"#fee2e2":cfg.urgence==="MODÉRÉE"?"#fff7ed":cfg.urgence==="IMPORTANT"?"#f5f3ff":cfg.urgence==="FAIBLE"?"#f0fdf4":"#f9fafb",
                        color: cfg.urgence==="CRITIQUE"?"#b91c1c":cfg.urgence==="MODÉRÉE"?"#c2410c":cfg.urgence==="IMPORTANT"?"#6d28d9":cfg.urgence==="FAIBLE"?"#15803d":"#6b7280",
                        border:`1px solid ${cfg.border}`,
                      }}>{cfg.urgence}</span>
                    </div>
                    <div style={{fontSize:12,color:"#dc2626",fontWeight:600,marginBottom:4}}>⚡ {cfg.risque}</div>
                    <div style={{fontSize:12,color:"#1d4ed8",marginBottom:6}}>✅ {cfg.action}</div>
                    {cfg.causes.length>0&&(
                      <div style={{marginBottom:6}}>
                        <div style={{fontSize:11,fontWeight:700,color:"#374151",marginBottom:3}}>Causes fréquentes :</div>
                        {cfg.causes.map(c=><div key={c} style={{fontSize:11,color:"#6b7280",paddingLeft:8}}>· {c}</div>)}
                      </div>
                    )}
                    <div style={{fontSize:11,color:"#059669",background:"#f0fdf4",borderRadius:6,padding:"4px 8px",marginTop:4,fontStyle:"italic"}}>💡 {cfg.conseil}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── MAIN FILTERS ── */}
            <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,padding:16,display:"flex",flexDirection:"column",gap:12}}>
              {/* Row 1: search + zone + agent */}
              <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"}}>
                <input value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="🔍 Nom, téléphone, plaque..."
                  style={{flex:1,minWidth:200,padding:"9px 12px",border:"1px solid #d1d5db",borderRadius:8,fontSize:14}}/>
                <select value={zoneFilter} onChange={e=>{setZoneFilter(e.target.value);setPage(1);}} style={{padding:"9px 12px",border:"1px solid #d1d5db",borderRadius:8,fontSize:14}}>
                  <option value="ALL">🗂 Toutes les zones</option>
                  {Object.entries(ZONE_CONFIG).map(([z,c])=><option key={z} value={z}>{c.icon} {c.label}</option>)}
                </select>
                <select value={responsableFilter} onChange={e=>{setResponsableFilter(e.target.value);setPage(1);}} style={{padding:"9px 12px",border:"1px solid #d1d5db",borderRadius:8,fontSize:14}}>
                  <option value="ALL">👤 Tous les agents</option>
                  {responsables.map(r=><option key={r} value={r}>{r}</option>)}
                </select>
                <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{padding:"9px 12px",border:"1px solid #d1d5db",borderRadius:8,fontSize:14}}>
                  <option value="zone">⬆ Trier : Priorité</option>
                  <option value="jours">⬆ Jours inactif (↓)</option>
                  <option value="calls">⬆ Nb appels</option>
                  <option value="solde">⬆ Solde</option>
                  <option value="nom">⬆ Nom A→Z</option>
                </select>
              </div>

              {/* Row 2: inactivity presets + range + toggles */}
              <div style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center"}}>
                <span style={{fontSize:12,fontWeight:700,color:"#374151",letterSpacing:"0.05em"}}>⏱ INACTIVITÉ :</span>

                {/* Quick presets */}
                {[
                  {label:"Aujourd'hui (0j)", min:"0", max:"0"},
                  {label:"1–2 jours", min:"1", max:"2"},
                  {label:"3–6j 🟠", min:"3", max:"6"},
                  {label:"7–12j 🔴", min:"7", max:"12"},
                  {label:"13+ jours ☠️", min:"13", max:""},
                  {label:"Tout effacer", min:"", max:""},
                ].map(p=>{
                  const active=inactifMin===p.min&&inactifMax===p.max;
                  return(
                    <button key={p.label} onClick={()=>{setInactifMin(p.min);setInactifMax(p.max);setInactifPreset(p.label);setPage(1);}} style={{
                      padding:"6px 12px",borderRadius:8,border:`2px solid ${active?"#1d4ed8":"#e5e7eb"}`,
                      background:active?"#eff6ff":"#f9fafb",color:active?"#1d4ed8":"#374151",
                      cursor:"pointer",fontSize:12,fontWeight:active?700:500,transition:"all 0.15s",
                    }}>{p.label}</button>
                  );
                })}

                {/* Manual range */}
                <div style={{display:"flex",alignItems:"center",gap:6,marginLeft:4}}>
                  <span style={{fontSize:12,color:"#6b7280"}}>De</span>
                  <input type="number" min="0" value={inactifMin} onChange={e=>{setInactifMin(e.target.value);setInactifPreset("");setPage(1);}}
                    placeholder="min" style={{width:60,padding:"6px 8px",border:"1px solid #d1d5db",borderRadius:8,fontSize:13,textAlign:"center"}}/>
                  <span style={{fontSize:12,color:"#6b7280"}}>à</span>
                  <input type="number" min="0" value={inactifMax} onChange={e=>{setInactifMax(e.target.value);setInactifPreset("");setPage(1);}}
                    placeholder="max" style={{width:60,padding:"6px 8px",border:"1px solid #d1d5db",borderRadius:8,fontSize:13,textAlign:"center"}}/>
                  <span style={{fontSize:12,color:"#6b7280"}}>jours</span>
                </div>
              </div>

              {/* Row 3: checkboxes */}
              <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"}}>
                <label style={{display:"flex",alignItems:"center",gap:6,fontSize:13,cursor:"pointer",padding:"7px 12px",background:showBloques?"#fee2e2":"#f9fafb",borderRadius:8,border:`1px solid ${showBloques?"#fca5a5":"#d1d5db"}`}}>
                  <input type="checkbox" checked={showBloques} onChange={e=>{setShowBloques(e.target.checked);setPage(1);}}/> 💳 Solde bloqué uniquement
                </label>
                <label style={{display:"flex",alignItems:"center",gap:6,fontSize:13,cursor:"pointer",padding:"7px 12px",background:nonAppeles?"#fff7ed":"#f9fafb",borderRadius:8,border:`1px solid ${nonAppeles?"#fed7aa":"#d1d5db"}`}}>
                  <input type="checkbox" checked={nonAppeles} onChange={e=>{setNonAppeles(e.target.checked);setPage(1);}}/> 📵 Non contactés uniquement
                </label>
                <div style={{marginLeft:"auto",fontSize:13,color:"#6b7280"}}>
                  <strong style={{color:"#111827",fontSize:15}}>{filtered.length}</strong> chauffeurs · Page {page}/{Math.max(1,totalPages)}
                </div>
              </div>
            </div>

            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {[["📞","Appels passés",totalCalls,"#1d4ed8"],["✅","Contactés",stats.appeles,"#22c55e"],["🔴","Rouge restants",stats.rouge-stats.rougeApp,"#ef4444"]].map(([em,label,v,c])=>(
                <div key={label} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 14px",background:"#fff",borderRadius:10,border:"1px solid #e5e7eb",fontSize:13}}>
                  <span>{em}</span><span style={{color:"#6b7280"}}>{label} :</span><AnimatedNumber value={v} color={c} size={15}/>
                </div>
              ))}
              {currentAgent&&(
                <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 14px",background:"#eff6ff",borderRadius:10,border:"1px solid #bfdbfe",fontSize:13,color:"#1d4ed8",fontWeight:700}}>
                  👤 Agent : {currentAgent}
                </div>
              )}
            </div>

            <div style={{background:"#fff",borderRadius:12,border:"1px solid #e5e7eb",overflow:"hidden"}}>
              <table style={{width:"100%",borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{background:"#f9fafb",borderBottom:"2px solid #e5e7eb"}}>
                    {["📞","Chauffeur","Zone","Inactif","Solde","Commentaire","Agent","Appel rapide","Statut"].map(h=>(
                      <th key={h} style={{padding:"10px 12px",textAlign:"left",fontSize:11,fontWeight:700,color:"#6b7280",textTransform:"uppercase",letterSpacing:"0.06em"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginated.map(driver=><DriverRow key={driver.id} driver={driver} onComment={onComment} onCallClick={handleCallClick} onWaClick={handleWaClick}/>)}
                  {paginated.length===0&&<tr><td colSpan={9} style={{padding:40,textAlign:"center",color:"#9ca3af"}}>Aucun chauffeur trouvé</td></tr>}
                </tbody>
              </table>
            </div>

            {totalPages>1&&(
              <div style={{display:"flex",justifyContent:"center",gap:6}}>
                <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1} style={{padding:"6px 14px",border:"1px solid #d1d5db",borderRadius:8,background:"#fff",cursor:"pointer",fontSize:13}}>← Préc</button>
                {Array.from({length:Math.min(8,totalPages)},(_,i)=>{const p=Math.max(1,Math.min(page-3,totalPages-7))+i;return(
                  <button key={p} onClick={()=>setPage(p)} style={{padding:"6px 12px",border:"1px solid #d1d5db",borderRadius:8,background:p===page?"#1d4ed8":"#fff",color:p===page?"#fff":"#374151",cursor:"pointer",fontSize:13}}>{p}</button>
                );})}
                <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages} style={{padding:"6px 14px",border:"1px solid #d1d5db",borderRadius:8,background:"#fff",cursor:"pointer",fontSize:13}}>Suiv →</button>
              </div>
            )}
          </div>
        )}

        {/* ─── KPI ─── */}
        {activeTab==="kpi"&&(
          <div style={{display:"flex",flexDirection:"column",gap:20,maxWidth:800}}>
            <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,padding:24}}>
              <div style={{fontWeight:800,fontSize:18,marginBottom:16}}>📈 Rapport KPI du Soir</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:20}}>
                {[{label:"Appels passés",v:totalCalls,icon:"📞",c:"#1d4ed8"},{label:"Chauffeurs contactés",v:stats.appeles,icon:"✅",c:"#22c55e"},{label:"Bloqués financièrement",v:stats.fin_bloque,icon:"💳",c:"#dc2626"}].map(({label,v,icon,c})=>(
                  <div key={label} style={{background:"#f9fafb",borderRadius:10,padding:16,textAlign:"center",border:"1px solid #e5e7eb"}}>
                    <div style={{fontSize:28,marginBottom:6}}>{icon}</div>
                    <AnimatedNumber value={v} color={c}/>
                    <div style={{fontSize:13,fontWeight:600,color:"#374151",marginTop:6}}>{label}</div>
                  </div>
                ))}
              </div>
              <div style={{background:"#f9fafb",borderRadius:10,padding:16,border:"1px solid #e5e7eb",fontFamily:"monospace",fontSize:13,lineHeight:1.9,whiteSpace:"pre-wrap"}}>
{`📊 RAPPORT FLOTTE — ${new Date().toLocaleDateString("fr-FR")}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📞 Appels passés       : ${totalCalls}
✅ Chauffeurs contactés: ${stats.appeles}
💳 Soldes bloqués      : ${stats.fin_bloque}

📍 ZONES :
🔴 Rouge (7-12j)       : ${stats.rouge}  → ${stats.rougeApp} appelés
🟠 Orange (3-6j)       : ${stats.orange}  → ${stats.orangeApp} appelés
🆕 Nouveaux (0 course) : ${stats.nouveau} → ${stats.nouveauApp} appelés
✅ Actifs              : ${stats.ok}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Cellule de Relance Yango`}
              </div>
              <RippleBtn onClick={()=>{
                const t=`📊 RAPPORT FLOTTE — ${new Date().toLocaleDateString("fr-FR")}\n\n📞 Appels: ${totalCalls}\n✅ Contactés: ${stats.appeles}\n💳 Bloqués: ${stats.fin_bloque}\n\n🔴 Rouge: ${stats.rouge} (${stats.rougeApp} appelés)\n🟠 Orange: ${stats.orange} (${stats.orangeApp} appelés)\n🆕 Nouveaux: ${stats.nouveau} (${stats.nouveauApp} appelés)\n✅ Actifs: ${stats.ok}`;
                navigator.clipboard?.writeText(t);
              }} style={{marginTop:12,padding:"10px 20px",background:"#1d4ed8",color:"#fff",border:"none",borderRadius:8,fontWeight:700,fontSize:14}}>
                📋 Copier le rapport
              </RippleBtn>
            </div>
          </div>
        )}

        {/* ─── HISTORIQUE ─── */}
        {activeTab==="historique"&&(
          <div style={{display:"flex",flexDirection:"column",gap:20,maxWidth:960}}>

            {/* Storage badge */}
            <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 18px",background:storageReady?"#f0fdf4":"#fff7ed",border:`1px solid ${storageReady?"#86efac":"#fed7aa"}`,borderRadius:12}}>
              <span style={{fontSize:24}}>{storageReady?"💾":"⏳"}</span>
              <div style={{flex:1}}>
                <div style={{fontWeight:700,fontSize:14,color:storageReady?"#15803d":"#92400e"}}>{storageReady?"Sauvegarde automatique active — données persistantes":"Chargement de la mémoire..."}</div>
                <div style={{fontSize:12,color:"#6b7280",marginTop:2}}>Appels, commentaires et historiques sauvegardés automatiquement. Disponibles à la prochaine ouverture.</div>
              </div>
              <button onClick={async()=>{
                if(!window.confirm("Effacer TOUTES les données sauvegardées ? Appels et historiques seront perdus."))return;
                try{localStorage.removeItem("flotte_drivers");}catch(e){}
                try{localStorage.removeItem("flotte_history");}catch(e){}
                try{localStorage.removeItem("flotte_agent");}catch(e){}
                try{localStorage.removeItem("flotte_totalcalls");}catch(e){}
                setDrivers(generateSampleDrivers());setImportHistory([]);setCurrentAgent("");setTotalCalls(0);
              }} style={{padding:"8px 14px",background:"#fee2e2",color:"#b91c1c",border:"1px solid #fca5a5",borderRadius:8,cursor:"pointer",fontSize:13,fontWeight:700,flexShrink:0}}>
                🗑 Tout effacer
              </button>
            </div>

            {/* Session stats */}
            <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,padding:20}}>
              <div style={{fontWeight:700,fontSize:15,marginBottom:14}}>📊 Données actuellement en mémoire</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10}}>
                {[
                  {label:"Chauffeurs",v:drivers.length,c:"#1d4ed8",icon:"🚖"},
                  {label:"Appels total",v:drivers.reduce((s,d)=>s+d._callCount,0),c:"#1d4ed8",icon:"📞"},
                  {label:"Contactés",v:drivers.filter(d=>d._called).length,c:"#22c55e",icon:"✅"},
                  {label:"Commentaires",v:drivers.filter(d=>d.commentaire&&d.commentaire.startsWith("[")).length,c:"#8b5cf6",icon:"💬"},
                  {label:"Bloqués",v:drivers.filter(d=>d.fin_bloque).length,c:"#dc2626",icon:"💳"},
                  {label:"Importations",v:importHistory.length,c:"#0891b2",icon:"📂"},
                ].map(({label,v,c,icon})=>(
                  <div key={label} style={{background:"#f9fafb",borderRadius:10,padding:"12px 14px",border:"1px solid #e5e7eb",textAlign:"center"}}>
                    <div style={{fontSize:22,marginBottom:4}}>{icon}</div>
                    <AnimatedNumber value={v} color={c} size={22}/>
                    <div style={{fontSize:11,color:"#6b7280",marginTop:3}}>{label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Call logs */}
            {drivers.filter(d=>d._callCount>0).length>0&&(
              <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,overflow:"hidden"}}>
                <div style={{padding:"14px 18px",background:"#f9fafb",borderBottom:"1px solid #e5e7eb",fontWeight:700,fontSize:15}}>
                  📞 Historique des appels — {drivers.filter(d=>d._callCount>0).length} chauffeurs contactés
                </div>
                <div style={{maxHeight:450,overflowY:"auto"}}>
                  {drivers.filter(d=>d._callCount>0).sort((a,b)=>b._callCount-a._callCount).map(d=>(
                    <div key={d.id} style={{padding:"12px 18px",borderBottom:"1px solid #f3f4f6",display:"flex",gap:14,alignItems:"flex-start"}}>
                      <div style={{width:32,height:32,borderRadius:"50%",background:"#1d4ed8",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,flexShrink:0}}>{d._callCount}</div>
                      <div style={{flex:1}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6,flexWrap:"wrap",gap:4}}>
                          <div style={{fontWeight:700,fontSize:14}}>{d.nom} <span style={{fontSize:12,color:"#6b7280",fontWeight:400}}>· {d.tel}</span></div>
                          <span style={{fontSize:11,padding:"2px 8px",borderRadius:99,background:(ZONE_CONFIG[d.zone]||ZONE_CONFIG.INCONNU).bg,color:(ZONE_CONFIG[d.zone]||ZONE_CONFIG.INCONNU).color,border:`1px solid ${(ZONE_CONFIG[d.zone]||ZONE_CONFIG.INCONNU).border}`,fontWeight:700}}>
                            {(ZONE_CONFIG[d.zone]||ZONE_CONFIG.INCONNU).icon} {(ZONE_CONFIG[d.zone]||ZONE_CONFIG.INCONNU).label}
                          </span>
                        </div>
                        <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                          {d._callLog.map((entry,i)=>(
                            <div key={i} style={{fontSize:11,background:"#f9fafb",border:"1px solid #e5e7eb",borderLeft:"3px solid #1d4ed8",borderRadius:6,padding:"5px 10px",display:"flex",gap:8,alignItems:"center"}}>
                              <span style={{fontWeight:800,color:"#1d4ed8"}}>#{i+1}</span>
                              <span style={{fontWeight:600,color:"#374151"}}>👤 {entry.agent}</span>
                              <span style={{color:"#9ca3af"}}>🕐 {entry.time}</span>
                              {entry.outcome&&<span style={{color:"#7c3aed",fontFamily:"monospace",fontWeight:700,fontSize:10}}>{entry.outcome}</span>}
                              {entry.comment&&entry.comment.trim()!==entry.outcome&&<span style={{color:"#6b7280",fontStyle:"italic",maxWidth:120,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>"{entry.comment}"</span>}
                            </div>
                          ))}
                        </div>
                        {d.commentaire&&<div style={{marginTop:5,fontSize:12,color:"#1d4ed8",fontWeight:600}}>💬 Dernier commentaire : {d.commentaire}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Import history */}
            <div style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,overflow:"hidden"}}>
              <div style={{padding:"14px 18px",background:"#f9fafb",borderBottom:"1px solid #e5e7eb",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontWeight:700,fontSize:15}}>📂 Historique des importations CSV</span>
                <span style={{fontSize:12,color:"#6b7280"}}>{importHistory.length} / 20 importations enregistrées</span>
              </div>
              {importHistory.length===0?(
                <div style={{padding:40,textAlign:"center",color:"#9ca3af",fontSize:14}}>
                  Aucune importation enregistrée.<br/>Importez un fichier CSV Yango pour commencer.
                </div>
              ):(
                importHistory.map((h,i)=>(
                  <div key={i} style={{padding:"14px 18px",borderBottom:"1px solid #f3f4f6",display:"flex",gap:14,alignItems:"center",flexWrap:"wrap",background:i===0?"#eff6ff":"#fff"}}>
                    <div style={{width:34,height:34,background:i===0?"#1d4ed8":"#f3f4f6",color:i===0?"#fff":"#6b7280",borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,flexShrink:0}}>
                      {i===0?"📌":i+1}
                    </div>
                    <div style={{flex:1,minWidth:180}}>
                      <div style={{fontWeight:700,fontSize:14,display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                        📄 {h.filename}
                        {i===0&&<span style={{fontSize:11,background:"#1d4ed8",color:"#fff",padding:"1px 8px",borderRadius:99,fontWeight:700}}>Dernière</span>}
                      </div>
                      <div style={{fontSize:12,color:"#6b7280",marginTop:2}}>📅 {h.date}</div>
                    </div>
                    <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                      {[{label:"Total",v:h.count,c:"#1d4ed8"},{label:"🔴 Rouge",v:h.rouge,c:"#ef4444"},{label:"🟠 Orange",v:h.orange,c:"#f97316"},{label:"🆕 Nouveau",v:h.nouveau,c:"#8b5cf6"},{label:"✅ Actifs",v:h.ok,c:"#22c55e"},{label:"💳 Bloqués",v:h.fin_bloque,c:"#dc2626"}].map(({label,v,c})=>(
                        <div key={label} style={{textAlign:"center",minWidth:44}}>
                          <div style={{fontSize:16,fontWeight:800,color:c}}>{v}</div>
                          <div style={{fontSize:10,color:"#9ca3af"}}>{label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        )}

      </div>

      <style>{`
        @keyframes ripple{from{transform:scale(0);opacity:1}to{transform:scale(3);opacity:0}}
        @keyframes slideIn{from{transform:translateX(80px);opacity:0}to{transform:translateX(0);opacity:1}}
        @keyframes pop{from{transform:scale(0)}to{transform:scale(1)}}
        @keyframes pulsate{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
        @keyframes modalIn{from{transform:scale(0.85) translateY(20px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}
      `}</style>
    </div>
  );
}
