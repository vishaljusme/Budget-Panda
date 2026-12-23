export const profile = import.meta.env?.VITE_BP_PUBLIC || {};
export const brand = profile.display || {};
export const currencies = brand.currencies || "INR USD EUR GBP AED SGD JPY AUD CAD THB LKR MYR IDR CHF SAR QAR NZD ZAR PHP BDT CNY BRL MXN".split(" ");
export const enabled = key => !brand.modules || brand.modules.includes(key);
export const allowedTab = name => name==="Money planner" ? ["accounts","calendar","goals"].every(enabled) : enabled(({Accounts:"accounts",Groups:"groups",Goals:"goals",Upcoming:"calendar","Reports & data":"reports"})[name]||"") || !["Accounts","Groups","Goals","Upcoming","Reports & data"].includes(name);
const translations = {
 en:"Overview|Tracker|Accounts|Budget plan|Goals|Upcoming|Subscriptions|Family|Groups|Insights|Month-end review|Reports & data|Settings|Financial overview|My financial overview|Family members|Spending tracker|Add entry|Income|Spending|Balance|Language|Region|Save preferences|Your preferences|Sign in|Create account|Sign out|Budget|Reporting currency|Time zone|Financial year starts|Workspace|Personal|Group|Date format|Number format|Regional|Additional currencies|Report preview|Entries stay in INR. Your reporting currency changes the overview only.|Discard changes|Report settings for this device.",
 ta:"கண்ணோட்டம்|செலவுகள்|கணக்குகள்|பட்ஜெட் திட்டம்|இலக்குகள்|வரவிருப்பவை|சந்தாக்கள்|குடும்பம்|குழுக்கள்|பகுப்பாய்வு|மாத மதிப்பாய்வு|அறிக்கைகளும் தரவும்|அமைப்புகள்|நிதிக் கண்ணோட்டம்|என் நிதிக் கண்ணோட்டம்|குடும்ப உறுப்பினர்கள்|செலவுக் கண்காணிப்பு|பதிவைச் சேர்|வருமானம்|செலவு|இருப்பு|மொழி|பிராந்தியம்|விருப்பங்களைச் சேமி|உங்கள் விருப்பங்கள்|உள்நுழை|கணக்கை உருவாக்கு|வெளியேறு|பட்ஜெட்|அறிக்கை நாணயம்|நேர மண்டலம்|நிதியாண்டு தொடக்கம்|பணியிடம்|தனிப்பட்டது|குழு|தேதி வடிவம்|எண் வடிவம்|பிராந்தியம்|கூடுதல் நாணயங்கள்|அறிக்கை முன்னோட்டம்|பதிவுகள் INR இல் இருக்கும். அறிக்கை நாணயம் கண்ணோட்டத்திற்கு மட்டும் பொருந்தும்.|மாற்றங்களை நீக்கு|இந்தச் சாதனத்திற்கான அறிக்கை அமைப்புகள்.",
 hi:"अवलोकन|लेखा|खाते|बजट योजना|लक्ष्य|आगामी|सदस्यताएँ|परिवार|समूह|विश्लेषण|मासिक समीक्षा|रिपोर्ट और डेटा|सेटिंग्स|वित्तीय अवलोकन|मेरा वित्तीय अवलोकन|परिवार के सदस्य|खर्च का हिसाब|प्रविष्टि जोड़ें|आय|खर्च|शेष|भाषा|क्षेत्र|पसंद सहेजें|आपकी पसंद|साइन इन करें|खाता बनाएँ|साइन आउट करें|बजट|रिपोर्ट मुद्रा|समय क्षेत्र|वित्त वर्ष की शुरुआत|कार्यक्षेत्र|व्यक्तिगत|समूह|दिनांक का प्रारूप|संख्या का प्रारूप|क्षेत्रीय|अतिरिक्त मुद्राएँ|रिपोर्ट का पूर्वावलोकन|प्रविष्टियाँ INR में रहती हैं। चुनी मुद्रा केवल अवलोकन पर लागू होती है।|परिवर्तन हटाएँ|इस डिवाइस की रिपोर्ट सेटिंग।",
 es:"Resumen|Registro|Cuentas|Presupuesto|Metas|Próximos pagos|Suscripciones|Familia|Grupos|Análisis|Cierre de mes|Informes y datos|Ajustes|Resumen financiero|Mis finanzas|Miembros|Registro de gastos|Añadir movimiento|Ingresos|Gastos|Saldo|Idioma|Región|Guardar preferencias|Tus preferencias|Iniciar sesión|Crear cuenta|Cerrar sesión|Presupuesto|Moneda del informe|Zona horaria|Inicio del año fiscal|Espacio de trabajo|Personal|Grupo|Formato de fecha|Formato de número|Regional|Otras monedas|Vista previa|Los registros se guardan en INR. La moneda elegida solo afecta al resumen.|Descartar cambios|Ajustes de informes de este dispositivo.",
 fr:"Aperçu|Suivi|Comptes|Budget|Objectifs|À venir|Abonnements|Famille|Groupes|Analyse|Bilan mensuel|Rapports et données|Réglages|Aperçu financier|Mes finances|Membres|Suivi des dépenses|Ajouter|Revenus|Dépenses|Solde|Langue|Région|Enregistrer|Vos préférences|Connexion|Créer un compte|Déconnexion|Budget|Devise du rapport|Fuseau horaire|Début de l’exercice|Espace de travail|Personnel|Groupe|Format de date|Format des nombres|Régional|Autres devises|Aperçu du rapport|Les écritures restent en INR. La devise choisie ne modifie que l’aperçu.|Annuler les modifications|Paramètres des rapports sur cet appareil."
};
const words=Object.fromEntries(Object.entries(translations).map(([k,v])=>[k,v.split("|")]));
export const languages=brand.languages||Object.keys(words);
export const zones=Array.from(new Set(["UTC",brand.timezone||"Asia/Kolkata","Asia/Kolkata",...(Intl.supportedValuesOf?.("timeZone")||[])]));
export function preferences(id,workspace){
 let saved={};
 try{saved=JSON.parse(localStorage.getItem("bp.locale.1."+id))||{}}catch{}
 const language=languages.includes(saved.language)?saved.language:brand.language||"en";
 const country=workspace?.region??saved.region, fiscal=Number(workspace?.fiscal_start??saved.fiscal);
 const kind=workspace?.workspace_kind??saved.kind, zone=workspace?.timezone??saved.zone;
 const unit=currencies.includes(saved.unit)?saved.unit:brand.currency||"INR";
 let validZone=typeof zone==="string"&&zone.length<=80;
 if(validZone&&!zones.includes(zone))try{new Intl.DateTimeFormat("en",{timeZone:zone})}catch{validZone=false}
 return {language,region:typeof country==="string"&&/^[A-Z]{2}$/.test(country)?country:brand.region||"IN",
 zone:validZone?zone:brand.timezone||"Asia/Kolkata",
 fiscal:Number.isInteger(fiscal)&&fiscal>=1&&fiscal<=12?fiscal:brand.fiscal||4,
 kind:["personal","family","group"].includes(kind)?kind:"family",
 unit,extra:currencies.filter(x=>x!==unit&&x!=="INR"&&Array.isArray(saved.extra)&&saved.extra.includes(x)),
 rate:unit!=="INR"&&typeof saved.rate==="string"&&saved.rate.length<=64&&Number.isFinite(Number(saved.rate))&&Number(saved.rate)>0?saved.rate:"",
 date:saved.date==="iso"?"iso":"local",numbers:["en-IN","en-US","fr-FR"].includes(saved.numbers)?saved.numbers:"auto"};
}
const plannerLabels={ta:"பணத் திட்டம்",hi:"धन योजना",es:"Planificador de dinero",fr:"Planificateur de budget"};
export function translate(value,lang=brand.language||"en"){if(value==="Money planner")return plannerLabels[lang]||value;return words[lang]?.[words.en.indexOf(value)] || value}
export function convertReport(n,p){
 const ratio=p.unit==="INR"?1:Number(p.rate);
 if(!currencies.includes(p.unit)||!Number.isFinite(ratio)||ratio<=0||!Number.isFinite(n/ratio))return null;
 return new Intl.NumberFormat(p.numbers==="auto"?p.language+"-"+p.region:p.numbers,{style:"currency",currency:p.unit}).format(n/ratio);
}
export async function exchange(unit){
 if(profile.rates!=="frankfurter"||!currencies.includes(unit))throw Error("Manual rate required");
 const r=await fetch("https://api.frankfurter.dev/v1/latest?base="+unit+"&symbols=INR",{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(5500)});
 const data=await r.json();
 if(!r.ok||data.base!==unit||!(data.rates?.INR>0)||!Number.isFinite(data.rates.INR))throw Error("Enter a statement rate");
 return {rate:String(data.rates.INR),date:data.date};
}
